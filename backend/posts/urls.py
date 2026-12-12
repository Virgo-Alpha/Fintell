from django.urls import path
from .views import (
    PostListView,
    MineView,
    PostDetailView,
    PublishView,
    UnpublishView,
    tags_list,
)

urlpatterns = [
    path("posts/", PostListView.as_view()),
    path("posts/mine/", MineView.as_view()),
    path("posts/<slug:slug>/", PostDetailView.as_view()),
    path("posts/<slug:slug>/publish/", PublishView.as_view()),
    path("posts/<slug:slug>/unpublish/", UnpublishView.as_view()),
    path("tags/", tags_list),
]
