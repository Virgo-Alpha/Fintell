from django.conf import settings
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_protect
from django.utils.decorators import method_decorator
from rest_framework import permissions, status, throttling
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from posts.models import Post
from .models import User
from core.serializers import ApiErrorSerializer
from .serializers import (
    UserSerializer,
    RegisterSerializer,
    LoginSerializer,
    ProfileSerializer,
    PasswordSerializer,
)


@extend_schema(
    operation_id="getCsrf",
    responses=inline_serializer(
        name="CsrfResponse", fields={"csrfToken": serializers.CharField()}
    ),
)
@ensure_csrf_cookie
@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def csrf(request):
    return Response({"csrfToken": get_token(request)})


class LoginThrottle(throttling.AnonRateThrottle):
    scope = "login"

    def get_rate(self):
        return settings.LOGIN_THROTTLE_RATE


class RegisterThrottle(throttling.AnonRateThrottle):
    scope = "register"

    def get_rate(self):
        return settings.REGISTER_THROTTLE_RATE


class RegisterView(APIView):
    serializer_class = RegisterSerializer

    @method_decorator(csrf_protect)
    def dispatch(self, *args, **kwargs):
        return super().dispatch(*args, **kwargs)

    permission_classes = [permissions.AllowAny]
    throttle_classes = [RegisterThrottle]

    @extend_schema(
        operation_id="register",
        request=RegisterSerializer,
        responses={
            201: UserSerializer,
            400: ApiErrorSerializer,
            429: ApiErrorSerializer,
        },
    )
    def post(self, request):
        data = RegisterSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    username=data.validated_data["username"],
                    email=data.validated_data["email"],
                    display_name=data.validated_data.get("display_name", ""),
                    password=data.validated_data["password"],
                )
        except IntegrityError:
            raise ValidationError(
                {"username": "Username or email is already registered."}
            )
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    serializer_class = LoginSerializer

    @method_decorator(csrf_protect)
    def dispatch(self, *args, **kwargs):
        return super().dispatch(*args, **kwargs)

    permission_classes = [permissions.AllowAny]
    throttle_classes = [LoginThrottle]

    @extend_schema(
        operation_id="login",
        request=LoginSerializer,
        responses={
            200: UserSerializer,
            400: ApiErrorSerializer,
            401: ApiErrorSerializer,
            429: ApiErrorSerializer,
        },
    )
    def post(self, request):
        data = LoginSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=data.validated_data["username"],
            password=data.validated_data["password"],
        )
        if not user:
            return Response(
                {
                    "code": "not_authenticated",
                    "message": "Invalid username or password.",
                    "field_errors": {},
                    "request_id": getattr(request, "request_id", None),
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )
        login(request, user)
        return Response(UserSerializer(user).data)


class LogoutView(APIView):
    serializer_class = LoginSerializer
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        operation_id="logout",
        request=None,
        responses={204: None, 401: ApiErrorSerializer, 403: ApiErrorSerializer},
    )
    def post(self, request):
        logout(request)
        return Response(status=204)


class MeView(APIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        operation_id="getCurrentUser",
        responses={
            200: UserSerializer,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
        },
    )
    def get(self, request):
        return Response(UserSerializer(request.user).data)

    @extend_schema(
        operation_id="updateCurrentUser",
        request=ProfileSerializer,
        responses={
            200: UserSerializer,
            400: ApiErrorSerializer,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
        },
    )
    def patch(self, request):
        serializer = ProfileSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)


class PasswordView(APIView):
    serializer_class = PasswordSerializer
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        operation_id="changePassword",
        request=PasswordSerializer,
        responses={
            200: inline_serializer(
                name="MessageResponse", fields={"message": serializers.CharField()}
            ),
            400: ApiErrorSerializer,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
        },
    )
    def post(self, request):
        serializer = PasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        update_session_auth_hash(request, request.user)
        return Response({"message": "Password updated successfully."})


@extend_schema(
    operation_id="getAuthorProfile",
    responses={
        200: inline_serializer(
            name="AuthorProfileResponse",
            fields={
                "username": serializers.CharField(),
                "display_name": serializers.CharField(),
                "bio": serializers.CharField(),
                "published_count": serializers.IntegerField(),
                "created_at": serializers.DateTimeField(),
            },
        ),
        404: ApiErrorSerializer,
    },
)
@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def author_profile(request, username):
    try:
        user = User.objects.get(username=username)
    except User.DoesNotExist:
        raise NotFound()
    return Response(
        {
            "username": user.username,
            "display_name": user.display_name or user.username,
            "bio": user.bio,
            "published_count": Post.objects.filter(
                author=user, status="published"
            ).count(),
            "created_at": user.date_joined,
        }
    )
