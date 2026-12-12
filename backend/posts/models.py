import math
import re
from django.conf import settings
from django.contrib.postgres.search import SearchVectorField
from django.db import connection, models, transaction
from django.db.models.functions import Lower
from django.contrib.postgres.indexes import GinIndex
from django.utils.text import slugify
from django.db.models import QuerySet
from django.db.models.expressions import BaseExpression
from markdown_it import MarkdownIt
import bleach


class Tag(models.Model):
    name = models.CharField(max_length=40)
    slug = models.SlugField(max_length=50, unique=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(Lower("name"), name="tag_name_ci_unique")
        ]

    def __str__(self):
        return self.name


class PostQuerySet(QuerySet):
    def bulk_create(self, objs, *args, **kwargs):
        objs = list(objs)
        for post in objs:
            post.refresh_derived_content()
        return super().bulk_create(objs, *args, **kwargs)

    def bulk_update(self, objs, fields, batch_size=None):
        objs = list(objs)
        fields = tuple(fields)
        if "content" in fields:
            for post in objs:
                post.refresh_derived_content()
            fields = tuple(
                dict.fromkeys(
                    (*fields, "plain_text", "excerpt", "reading_time_minutes")
                )
            )
        return super().bulk_update(objs, fields, batch_size=batch_size)

    def update(self, **kwargs):
        if "content" in kwargs and not isinstance(kwargs["content"], BaseExpression):
            raise ValueError("Use bulk_update() to update post content in bulk.")
        return super().update(**kwargs)


class Post(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, related_name="posts", on_delete=models.CASCADE
    )
    slug = models.SlugField(max_length=220, unique=True)
    title = models.CharField(max_length=200)
    content = models.TextField(blank=True)
    plain_text = models.TextField(blank=True)
    excerpt = models.CharField(max_length=320, blank=True)
    reading_time_minutes = models.PositiveIntegerField(default=1)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    tags = models.ManyToManyField(Tag, related_name="posts", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    published_at = models.DateTimeField(null=True, blank=True, db_index=True)
    search_vector = SearchVectorField(null=True, editable=False)

    objects = PostQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["author", "status", "-updated_at"]),
            models.Index(fields=["status", "-published_at"]),
            GinIndex(fields=["search_vector"], name="post_search_vector_gin"),
        ]

    def refresh_derived_content(self):
        self.plain_text = re.sub(
            r"\s+",
            " ",
            bleach.clean(MarkdownIt().render(self.content), tags=[], strip=True),
        ).strip()
        self.excerpt = self.plain_text[:280]
        self.reading_time_minutes = max(
            1, math.ceil(len(self.plain_text.split()) / 200)
        )

    def save(self, *args, **kwargs):
        self.refresh_derived_content()
        generated_slug = not self.slug
        if not generated_slug:
            return super().save(*args, **kwargs)

        base = slugify(self.title)[:200] or "post"
        if base == "mine":
            base = "post-mine"
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", [base])
            suffix = 1
            while True:
                candidate = base if suffix == 1 else f"{base[:190]}-{suffix}"
                if not Post.objects.filter(slug=candidate).exclude(pk=self.pk).exists():
                    break
                suffix += 1
            self.slug = candidate
            return super().save(*args, **kwargs)
