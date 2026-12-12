import re
from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field, inline_serializer
from drf_spectacular.types import OpenApiTypes
from .models import Post, Tag


class PostSerializer(serializers.ModelSerializer):
    id = serializers.CharField(read_only=True)
    tags = serializers.SerializerMethodField()
    author = serializers.SerializerMethodField()
    published_at = serializers.DateTimeField(read_only=True)
    title_matches = serializers.SerializerMethodField()
    snippet_matches = serializers.SerializerMethodField()
    snippet = serializers.SerializerMethodField()

    @extend_schema_field(
        inline_serializer(
            name="MatchRangeResponse",
            fields={
                "start": serializers.IntegerField(),
                "end": serializers.IntegerField(),
            },
            many=True,
        )
    )
    def get_title_matches(self, obj):
        return [{"start": a, "end": b} for a, b in self._ranges(obj.title)]

    def _ranges(self, value):
        query = (
            self.context.get("request").query_params.get("q", "")
            if self.context.get("request")
            else ""
        )
        spans = []
        for term in re.findall(r"[\w-]+", query[:200]):
            for match in re.finditer(re.escape(term), value, re.IGNORECASE):
                if not any(
                    match.start() < end and match.end() > start for start, end in spans
                ):
                    spans.append((match.start(), match.end()))
        return sorted(spans)

    @extend_schema_field(OpenApiTypes.STR)
    def get_snippet(self, obj):
        if not (
            self.context.get("request")
            and self.context["request"].query_params.get("q")
        ):
            return None
        matches = self._ranges(obj.plain_text)
        if not matches:
            return obj.excerpt[:180]
        first = matches[0][0]
        start = max(0, first - 70)
        end = min(len(obj.plain_text), start + 180)
        return (
            ("…" if start else "")
            + obj.plain_text[start:end]
            + ("…" if end < len(obj.plain_text) else "")
        )

    @extend_schema_field(
        inline_serializer(
            name="SnippetMatchRangeResponse",
            fields={
                "start": serializers.IntegerField(),
                "end": serializers.IntegerField(),
            },
            many=True,
        )
    )
    def get_snippet_matches(self, obj):
        snippet = self.get_snippet(obj)
        if not snippet:
            return []
        prefix = 1 if snippet.startswith("…") else 0
        start = (
            max(0, self._ranges(obj.plain_text)[0][0] - 70)
            if self._ranges(obj.plain_text)
            else 0
        )
        return [
            {"start": max(0, a - start) + prefix, "end": max(0, b - start) + prefix}
            for a, b in self._ranges(obj.plain_text)
            if a >= start and a - start < 180
        ]

    class Meta:
        model = Post
        fields = [
            "id",
            "slug",
            "title",
            "excerpt",
            "status",
            "tags",
            "author",
            "reading_time_minutes",
            "created_at",
            "updated_at",
            "published_at",
            "content",
            "snippet",
            "title_matches",
            "snippet_matches",
        ]
        read_only_fields = [
            "slug",
            "status",
            "author",
            "excerpt",
            "reading_time_minutes",
            "created_at",
            "updated_at",
            "published_at",
        ]
        extra_kwargs = {"content": {"max_length": 100000}}

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_tags(self, obj):
        return [
            tag.name
            for tag in sorted(obj.tags.all(), key=lambda tag: tag.name.casefold())
        ]

    @extend_schema_field(
        inline_serializer(
            name="AuthorSummaryResponse",
            fields={
                "username": serializers.CharField(),
                "display_name": serializers.CharField(),
            },
        )
    )
    def get_author(self, obj):
        return {
            "username": obj.author.username,
            "display_name": obj.author.display_name or obj.author.username,
        }

    def create(self, validated_data):
        tags = validated_data.pop("tags", [])
        post = Post.objects.create(
            author=self.context["request"].user, **validated_data
        )
        self._set_tags(post, tags)
        return post

    def update(self, instance, validated_data):
        tags = validated_data.pop("tags", None)
        for key, value in validated_data.items():
            setattr(instance, key, value)
        instance.save()
        if tags is not None:
            self._set_tags(instance, tags)
        return instance

    def _set_tags(self, post, names):
        if len(names) > 10:
            raise serializers.ValidationError(
                {"tags": "No more than ten tags are allowed."}
            )
        tags = []
        for value in names:
            name = " ".join(value.strip().split())
            if not name or len(name) > 40:
                raise serializers.ValidationError(
                    {"tags": "Tags must contain 1–40 characters."}
                )
            slug = __import__("django.utils.text", fromlist=["slugify"]).slugify(name)[
                :50
            ]
            tag, _ = Tag.objects.get_or_create(slug=slug, defaults={"name": name})
            tags.append(tag)
        post.tags.set(tags)


class PostWriteSerializer(serializers.ModelSerializer):
    tags = serializers.ListField(
        child=serializers.CharField(min_length=1, max_length=40), required=False
    )

    class Meta:
        model = Post
        fields = ["title", "content", "tags"]
        extra_kwargs = {
            "title": {"max_length": 200},
            "content": {"max_length": 100000, "required": False},
        }


class PostSummarySerializer(PostSerializer):
    class Meta(PostSerializer.Meta):
        fields = [field for field in PostSerializer.Meta.fields if field != "content"]
