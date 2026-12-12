from django.urls import path
from .views import (
    csrf,
    RegisterView,
    LoginView,
    LogoutView,
    MeView,
    PasswordView,
    author_profile,
)

urlpatterns = [
    path("auth/csrf/", csrf),
    path("auth/register/", RegisterView.as_view()),
    path("auth/login/", LoginView.as_view()),
    path("auth/logout/", LogoutView.as_view()),
    path("auth/me/", MeView.as_view()),
    path("auth/password/change/", PasswordView.as_view()),
    path("authors/<str:username>/", author_profile),
]
