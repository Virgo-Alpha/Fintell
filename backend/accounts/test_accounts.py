import pytest
from django.contrib.auth import get_user_model
from django.test import Client
from rest_framework.test import APIClient

User = get_user_model()


@pytest.mark.django_db
def test_register_login_session_profile_password_and_logout():
    client = Client()
    client.get("/api/v1/auth/csrf/")
    token = client.cookies["csrftoken"].value
    payload = {
        "username": "writer",
        "email": "writer@test.invalid",
        "password": "StrongPass123!",
        "password_confirm": "StrongPass123!",
        "display_name": "Writer",
    }
    response = client.post(
        "/api/v1/auth/register/",
        payload,
        content_type="application/json",
        HTTP_X_CSRFTOKEN=token,
    )
    assert response.status_code == 201
    assert isinstance(response.json()["id"], str)
    assert client.get("/api/v1/auth/me/").json()["username"] == "writer"
    client.get("/api/v1/auth/csrf/")
    token = client.cookies["csrftoken"].value
    response = client.patch(
        "/api/v1/auth/me/",
        {"bio": "A short public biography"},
        content_type="application/json",
        HTTP_X_CSRFTOKEN=token,
    )
    assert response.status_code == 200
    assert response.json()["bio"] == "A short public biography"
    response = client.post(
        "/api/v1/auth/password/change/",
        {
            "current_password": "StrongPass123!",
            "new_password": "AnotherStrong123!",
            "new_password_confirm": "AnotherStrong123!",
        },
        content_type="application/json",
        HTTP_X_CSRFTOKEN=token,
    )
    assert response.status_code == 200
    client.post(
        "/api/v1/auth/logout/",
        {},
        content_type="application/json",
        HTTP_X_CSRFTOKEN=token,
    )
    client.get("/api/v1/auth/csrf/")
    token = client.cookies["csrftoken"].value
    assert (
        client.post(
            "/api/v1/auth/login/",
            {"username": "writer", "password": "AnotherStrong123!"},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        ).status_code
        == 200
    )


@pytest.mark.django_db
def test_invalid_duplicate_registration_and_public_author_projection():
    User.objects.create_user(
        username="profile",
        email="private@test.invalid",
        password="StrongPass123!",
        display_name="Author",
    )
    client = APIClient()
    response = client.get("/api/v1/authors/profile/")
    assert response.status_code == 200
    assert response.data["published_count"] == 0
    assert "email" not in response.data
    response = client.post(
        "/api/v1/auth/register/",
        {
            "username": "profile",
            "email": "another@test.invalid",
            "password": "StrongPass123!",
            "password_confirm": "StrongPass123!",
        },
        format="json",
    )
    assert response.status_code == 400
    assert response.data["code"] == "validation_error"


@pytest.mark.django_db
def test_csrf_is_required_for_anonymous_registration():
    client = Client(enforce_csrf_checks=True)
    payload = {
        "username": "csrfuser",
        "email": "csrf@test.invalid",
        "password": "StrongPass123!",
        "password_confirm": "StrongPass123!",
    }
    assert (
        client.post(
            "/api/v1/auth/register/", payload, content_type="application/json"
        ).status_code
        == 403
    )
    client.get("/api/v1/auth/csrf/")
    token = client.cookies["csrftoken"].value
    assert (
        client.post(
            "/api/v1/auth/register/",
            payload,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        ).status_code
        == 201
    )


@pytest.mark.django_db
def test_auth_error_envelope_and_protected_mine_route():
    client = APIClient()
    response = client.get("/api/v1/posts/mine/")
    assert response.status_code in (401, 403)
    assert set(response.data) == {"code", "message", "field_errors", "request_id"}
    assert response["Cache-Control"] == "private, no-store"
    assert response["X-Content-Type-Options"] == "nosniff"
    assert "Content-Security-Policy" in response


@pytest.mark.django_db
def test_password_change_rejects_anonymous_users():
    response = APIClient().post(
        "/api/v1/auth/password/change/",
        {
            "current_password": "irrelevant",
            "new_password": "StrongPassword456!",
            "new_password_confirm": "StrongPassword456!",
        },
        format="json",
    )
    assert response.status_code in (401, 403)
    assert response.data["code"] in ("not_authenticated", "forbidden")


@pytest.mark.django_db
def test_health_requires_live_database():
    response = Client().get("/health/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


@pytest.mark.django_db
def test_login_throttle_returns_contract_rate_limit():
    from django.core.cache import cache
    from django.test import override_settings

    cache.clear()
    with override_settings(LOGIN_THROTTLE_RATE="1/minute"):
        client = APIClient()
        first = client.post(
            "/api/v1/auth/login/",
            {"username": "missing", "password": "wrong"},
            format="json",
        )
        second = client.post(
            "/api/v1/auth/login/",
            {"username": "missing", "password": "wrong"},
            format="json",
        )
        assert first.status_code == 401
        assert second.status_code == 429
        assert second.data["code"] == "rate_limited"


@pytest.mark.django_db
def test_current_user_requires_authentication():
    response = APIClient().get("/api/v1/auth/me/")
    assert response.status_code in (401, 403)
    assert response.data["code"] in ("not_authenticated", "forbidden")


@pytest.mark.django_db
def test_request_logs_include_trace_metadata_without_request_secrets(caplog):
    response = Client().get("/health/", HTTP_X_REQUEST_ID="trace-test-id")
    assert response["X-Request-ID"] == "trace-test-id"
    record = next(
        record for record in caplog.records if record.name == "fintell.request"
    )
    assert record.request_id == "trace-test-id"
    assert record.method == "GET"
    assert record.status == 200
    assert not hasattr(record, "password")
    assert not hasattr(record, "cookie")
