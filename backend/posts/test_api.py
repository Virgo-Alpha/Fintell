import pytest
from django.contrib.auth import get_user_model
from django.test import Client
from rest_framework.test import APIClient
from .models import Post

User = get_user_model()


@pytest.mark.django_db
def test_owner_lifecycle_and_public_visibility():
    owner = User.objects.create_user(
        username="writer", email="writer@test.invalid", password="StrongPass123!"
    )
    other = User.objects.create_user(
        username="reader", email="reader@test.invalid", password="StrongPass123!"
    )
    c = APIClient()
    c.force_authenticate(owner)
    created = c.post(
        "/api/v1/posts/",
        {
            "title": "Searchable title",
            "content": "## Search in the full body",
            "tags": ["Django"],
        },
        format="json",
    )
    assert created.status_code == 201
    slug = created.data["slug"]
    assert c.get("/api/v1/posts/").data["count"] == 0
    assert c.get(f"/api/v1/posts/{slug}/").status_code == 200
    assert c.post(f"/api/v1/posts/{slug}/publish/").status_code == 200
    assert c.get("/api/v1/posts/?q=full").data["count"] == 1
    assert c.get("/api/v1/tags/").data["results"][0]["name"] == "Django"
    other_client = APIClient()
    other_client.force_authenticate(other)
    assert other_client.get(f"/api/v1/posts/{slug}/").status_code == 200
    assert (
        other_client.patch(
            f"/api/v1/posts/{slug}/", {"title": "hijack"}, format="json"
        ).status_code
        == 404
    )
    assert c.post(f"/api/v1/posts/{slug}/unpublish/").status_code == 200
    assert other_client.get(f"/api/v1/posts/{slug}/").status_code == 404
    assert c.delete(f"/api/v1/posts/{slug}/").status_code == 204


@pytest.mark.django_db
def test_csrf_required_on_anonymous_registration():
    client = Client(enforce_csrf_checks=True)
    response = client.post(
        "/api/v1/auth/register/",
        {
            "username": "csrfuser",
            "email": "csrf@test.invalid",
            "password": "StrongPass123!",
            "password_confirm": "StrongPass123!",
        },
        content_type="application/json",
    )
    assert response.status_code == 403
    client.get("/api/v1/auth/csrf/")
    token = client.cookies["csrftoken"].value
    response = client.post(
        "/api/v1/auth/register/",
        {
            "username": "csrfuser",
            "email": "csrf@test.invalid",
            "password": "StrongPass123!",
            "password_confirm": "StrongPass123!",
        },
        content_type="application/json",
        HTTP_X_CSRFTOKEN=token,
    )
    assert response.status_code == 201


@pytest.mark.django_db
def test_public_author_never_returns_private_email():
    User.objects.create_user(
        username="profile",
        email="private@test.invalid",
        password="StrongPass123!",
        display_name="Author",
    )
    response = APIClient().get("/api/v1/authors/profile/")
    assert response.status_code == 200
    assert "email" not in response.data


@pytest.mark.django_db
def test_mine_filters_draft_visibility_and_stable_slug():
    owner = User.objects.create_user(
        username="owner", email="owner@test.invalid", password="StrongPass123!"
    )
    stranger = User.objects.create_user(
        username="stranger", email="stranger@test.invalid", password="StrongPass123!"
    )
    c = APIClient()
    c.force_authenticate(owner)
    first = c.post(
        "/api/v1/posts/",
        {"title": "Mine", "content": "draft-only text", "tags": ["one"]},
        format="json",
    )
    second = c.post(
        "/api/v1/posts/",
        {"title": "Mine", "content": "another draft", "tags": ["two"]},
        format="json",
    )
    assert first.data["slug"] == "post-mine"
    assert second.data["slug"] == "post-mine-2"
    assert c.get("/api/v1/posts/mine/?status=draft&q=only").data["count"] == 1
    assert APIClient().get("/api/v1/posts/").data["count"] == 0
    assert (
        c.patch(
            f"/api/v1/posts/{first.data['slug']}/",
            {"content": "updated search phrase"},
            format="json",
        ).status_code
        == 200
    )
    assert c.get("/api/v1/posts/mine/?q=updated").data["count"] == 1
    other = APIClient()
    other.force_authenticate(stranger)
    assert other.get("/api/v1/posts/mine/").data["count"] == 0


@pytest.mark.django_db
def test_opt_in_seed_import_has_synthetic_accounts_and_posts():
    from django.core.management import call_command

    call_command("seed_demo")
    assert (
        User.objects.filter(
            username__in=["elena_vance", "marcus_chen", "priya_nair"]
        ).count()
        == 3
    )
    assert Post.objects.count() == 19
    assert User.objects.get(username="elena_vance").check_password("DemoPass123!")


@pytest.mark.django_db
def test_search_returns_plain_snippet_ranges_without_html():
    user = User.objects.create_user(
        username="searcher", email="search@test.invalid", password="StrongPass123!"
    )
    post = Post.objects.create(
        author=user, title="Safe Search", content="A long **needle** article."
    )
    post.status = "published"
    from django.utils import timezone

    post.published_at = timezone.now()
    post.save()
    response = APIClient().get("/api/v1/posts/?q=needle")
    result = response.data["results"][0]
    assert "needle" in result["snippet"]
    assert "<" not in result["snippet"]
    assert result["snippet_matches"]


@pytest.mark.django_db
def test_published_list_does_not_include_full_content_and_has_bounded_queries():
    from django.test.utils import CaptureQueriesContext
    from django.db import connection

    user = User.objects.create_user(
        username="listwriter", email="list@test.invalid", password="StrongPass123!"
    )
    for n in range(3):
        post = Post.objects.create(
            author=user,
            title=f"Article {n}",
            content="long body not returned in a list",
        )
        post.status = "published"
        from django.utils import timezone

        post.published_at = timezone.now()
        post.save()
        post.tags.add(
            __import__("posts.models", fromlist=["Tag"]).Tag.objects.create(
                name=f"tag-{n}", slug=f"tag-{n}"
            )
        )
    with CaptureQueriesContext(connection) as queries:
        response = APIClient().get("/api/v1/posts/")
    assert response.data["count"] == 3
    assert "content" not in response.data["results"][0]
    assert len(queries) <= 4


@pytest.mark.django_db
def test_create_validation_returns_field_error_contract():
    owner = User.objects.create_user(
        username="validator", email="validator@test.invalid", password="StrongPass123!"
    )
    client = APIClient()
    client.force_authenticate(owner)
    response = client.post("/api/v1/posts/", {"title": ""}, format="json")
    assert response.status_code == 400
    assert response.data["code"] == "validation_error"
    assert "title" in response.data["field_errors"]


@pytest.mark.django_db
def test_database_trigger_keeps_search_vector_current_for_bulk_writes():
    from django.utils import timezone

    owner = User.objects.create_user(
        username="bulksearch",
        email="bulksearch@test.invalid",
        password="StrongPass123!",
    )
    post = Post(
        author=owner,
        slug="bulk-insert-searchable-token",
        title="Bulk insert searchable token",
        content="Oldbodyphrase belongs to the article body.",
        status=Post.Status.PUBLISHED,
        published_at=timezone.now(),
    )
    Post.objects.bulk_create([post])
    client = APIClient()
    assert client.get("/api/v1/posts/?q=searchable").data["count"] == 1

    Post.objects.filter(pk=post.pk).update(title="Bulk update refreshed token")
    assert client.get("/api/v1/posts/?q=searchable").data["count"] == 0
    assert client.get("/api/v1/posts/?q=refreshed").data["count"] == 1

    post = Post.objects.get(pk=post.pk)
    post.content = "Changed body phrase remains indexed after bulk update."
    Post.objects.bulk_update([post], ["content"])
    assert client.get("/api/v1/posts/?q=oldbodyphrase").data["count"] == 0
    assert client.get("/api/v1/posts/?q=changed").data["count"] == 1
    assert Post.objects.get(pk=post.pk).plain_text.startswith("Changed body phrase")


@pytest.mark.django_db(transaction=True)
def test_concurrent_generated_slugs_are_unique():
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier
    from django.db import close_old_connections, connections

    owner = User.objects.create_user(
        username="slugrace", email="slugrace@test.invalid", password="StrongPass123!"
    )
    ready = Barrier(2)

    def create_post(index):
        close_old_connections()
        try:
            ready.wait()
            return Post.objects.create(
                author=owner, title="Concurrent title", content=f"Body {index}"
            ).slug
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as executor:
        slugs = list(executor.map(create_post, range(2)))
    assert len(set(slugs)) == 2
    assert set(slugs) == {"concurrent-title", "concurrent-title-2"}
