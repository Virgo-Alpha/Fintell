import json
from pathlib import Path
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.dateparse import parse_datetime
from posts.models import Post, Tag


class Command(BaseCommand):
    help = "Explicitly seed the database from the synthetic frontend demo fixtures."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing demo users/posts before seeding.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        fixture = Path(__file__).resolve().parents[2] / "fixtures" / "demo_data.json"
        try:
            data = json.loads(fixture.read_text())
        except (OSError, json.JSONDecodeError) as exc:
            raise CommandError(
                "Demo fixture is missing or invalid; run npm run export:seed-data from frontend/."
            ) from exc
        User = get_user_model()
        usernames = [entry["username"] for entry in data["users"]]
        if options["reset"]:
            Post.objects.filter(author__username__in=usernames).delete()
            User.objects.filter(username__in=usernames).delete()
        creds = {entry["username"]: entry["password"] for entry in data["credentials"]}
        users = {}
        for item in data["users"]:
            user, created = User.objects.get_or_create(
                username=item["username"],
                defaults={
                    "email": item["email"],
                    "display_name": item["display_name"],
                    "bio": item["bio"],
                },
            )
            if created:
                user.set_password(creds[user.username])
                user.date_joined = parse_datetime(item["created_at"])
                user.save()
            users[user.username] = user
        created_count = 0
        for item in data["posts"]:
            if Post.objects.filter(slug=item["slug"]).exists():
                continue
            post = Post.objects.create(
                author=users[item["author_username"]],
                title=item["title"],
                content=item["content"],
                status="draft",
                slug=item["slug"],
            )
            post.tags.set(
                [
                    Tag.objects.get_or_create(
                        slug=__import__(
                            "django.utils.text", fromlist=["slugify"]
                        ).slugify(name)[:50],
                        defaults={"name": name},
                    )[0]
                    for name in item["tags"]
                ]
            )
            Post.objects.filter(pk=post.pk).update(
                created_at=parse_datetime(item["created_at"]),
                updated_at=parse_datetime(item["updated_at"]),
                published_at=parse_datetime(item["published_at"])
                if item["published_at"]
                else None,
                status=item["status"],
            )
            created_count += 1
        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {len(users)} synthetic accounts and {created_count} posts."
            )
        )
