from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVector
from django.db import transaction
from django.db.models import Q, Count
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework import permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiTypes,
    extend_schema,
    extend_schema_view,
    inline_serializer,
)
from rest_framework import serializers
from core.serializers import ApiErrorSerializer
from .models import Post, Tag
from .serializers import PostSerializer, PostSummarySerializer, PostWriteSerializer


def post_output(post, request=None):
    return PostSerializer(post, context={"request": request}).data


def tags_from_write(data):
    return data.pop("tags", None)


def set_tags(post, values):
    if values is None:
        return
    if len(values) > 10:
        raise ValidationError({"tags": "No more than ten tags are allowed."})
    tags = []
    for raw in values:
        name = " ".join(raw.strip().split())
        if not name or len(name) > 40:
            raise ValidationError({"tags": "Tags must contain 1–40 characters."})
        from django.utils.text import slugify

        slug = slugify(name)[:50]
        tag, _ = Tag.objects.get_or_create(slug=slug, defaults={"name": name})
        tags.append(tag)
    post.tags.set(tags)


class PostListView(APIView):
    serializer_class = PostSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        qs = (
            Post.objects.filter(status=Post.Status.PUBLISHED)
            .select_related("author")
            .prefetch_related("tags")
        )
        tag = self.request.query_params.get("tag")
        author = self.request.query_params.get("author")
        q = self.request.query_params.get("q", "")[:200]
        if tag:
            qs = qs.filter(tags__slug=tag.lower())
        if author:
            qs = qs.filter(author__username=author)
        if q:
            vector = SearchVector("title", weight="A", config="english") + SearchVector(
                "plain_text", weight="B", config="english"
            )
            query = SearchQuery(q, config="english", search_type="websearch")
            qs = (
                qs.annotate(rank=SearchRank(vector, query))
                .filter(search_vector=query)
                .order_by("-rank", "-published_at", "-id")
            )
        else:
            sort = self.request.query_params.get("sort", "newest")
            qs = (
                qs.order_by("published_at", "id")
                if sort == "oldest"
                else qs.order_by("-published_at", "-id")
            )
        if not q:
            qs = qs.defer("content", "plain_text", "search_vector")
        return qs.distinct()

    @extend_schema(
        operation_id="listPublishedPosts",
        parameters=[
            OpenApiParameter("q", OpenApiTypes.STR, OpenApiParameter.QUERY),
            OpenApiParameter("tag", OpenApiTypes.STR, OpenApiParameter.QUERY),
            OpenApiParameter("author", OpenApiTypes.STR, OpenApiParameter.QUERY),
            OpenApiParameter("sort", OpenApiTypes.STR, OpenApiParameter.QUERY),
            OpenApiParameter("page", OpenApiTypes.INT, OpenApiParameter.QUERY),
        ],
        responses={
            200: inline_serializer(
                name="PaginatedPublicPosts",
                fields={
                    "count": serializers.IntegerField(),
                    "next": serializers.URLField(allow_null=True),
                    "previous": serializers.URLField(allow_null=True),
                    "results": PostSummarySerializer(many=True),
                },
            ),
            400: ApiErrorSerializer,
        },
    )
    def get(self, request):
        from core.pagination import ContractPagination

        paginator = ContractPagination()
        page = paginator.paginate_queryset(self.get_queryset(), request, view=self)
        return paginator.get_paginated_response(
            PostSummarySerializer(page, many=True, context={"request": request}).data
        )

    @extend_schema(
        operation_id="createPost",
        request=PostWriteSerializer,
        responses={
            201: PostSerializer,
            400: ApiErrorSerializer,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
        },
    )
    @method_decorator(csrf_protect)
    def post(self, request):
        if not request.user.is_authenticated:
            raise PermissionDenied("Authentication is required.")
        data = request.data.copy()
        tags = tags_from_write(data)
        serializer = PostWriteSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            values = dict(serializer.validated_data)
            values.pop("tags", None)
            post = Post.objects.create(author=request.user, **values)
            set_tags(post, tags)
        return Response(post_output(post, request), status=201)


class MineView(APIView):
    serializer_class = PostSerializer
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        operation_id="listMyPosts",
        parameters=[
            OpenApiParameter("status", OpenApiTypes.STR, OpenApiParameter.QUERY),
            OpenApiParameter("q", OpenApiTypes.STR, OpenApiParameter.QUERY),
            OpenApiParameter("tag", OpenApiTypes.STR, OpenApiParameter.QUERY),
            OpenApiParameter("sort", OpenApiTypes.STR, OpenApiParameter.QUERY),
            OpenApiParameter("page", OpenApiTypes.INT, OpenApiParameter.QUERY),
        ],
        responses={
            200: inline_serializer(
                name="PaginatedMyPosts",
                fields={
                    "count": serializers.IntegerField(),
                    "next": serializers.URLField(allow_null=True),
                    "previous": serializers.URLField(allow_null=True),
                    "results": PostSummarySerializer(many=True),
                },
            ),
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
        },
    )
    def get(self, request):
        from core.pagination import ContractPagination

        qs = (
            Post.objects.filter(author=request.user)
            .select_related("author")
            .prefetch_related("tags")
        )
        status_filter = request.query_params.get("status")
        if status_filter in ("draft", "published"):
            qs = qs.filter(status=status_filter)
        q = request.query_params.get("q", "")[:200]
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(plain_text__icontains=q))
        tag = request.query_params.get("tag")
        if tag:
            qs = qs.filter(tags__slug=tag.lower())
        sort = request.query_params.get("sort", "newest")
        qs = (
            qs.order_by("created_at", "id")
            if sort == "oldest"
            else qs.order_by("-created_at", "-id")
        )
        if not q:
            qs = qs.defer("content", "plain_text", "search_vector")
        paginator = ContractPagination()
        page = paginator.paginate_queryset(qs.distinct(), request, view=self)
        return paginator.get_paginated_response(
            PostSummarySerializer(page, many=True, context={"request": request}).data
        )


class PostDetailView(APIView):
    serializer_class = PostSerializer
    permission_classes = [permissions.AllowAny]

    def get_object(self, request, slug, write=False):
        try:
            post = (
                Post.objects.select_related("author")
                .prefetch_related("tags")
                .get(slug=slug)
            )
        except Post.DoesNotExist:
            raise NotFound()
        if post.status == "draft" and (
            not request.user.is_authenticated or post.author_id != request.user.pk
        ):
            raise NotFound()
        if write and (
            not request.user.is_authenticated or post.author_id != request.user.pk
        ):
            raise NotFound()
        return post

    @extend_schema(
        operation_id="getPost",
        responses={
            200: PostSerializer,
            403: ApiErrorSerializer,
            404: ApiErrorSerializer,
        },
    )
    def get(self, request, slug):
        return Response(post_output(self.get_object(request, slug), request))

    @extend_schema(
        operation_id="updatePost",
        request=PostWriteSerializer,
        responses={
            200: PostSerializer,
            400: ApiErrorSerializer,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
            404: ApiErrorSerializer,
        },
    )
    @method_decorator(csrf_protect)
    def patch(self, request, slug):
        post = self.get_object(request, slug, True)
        data = request.data.copy()
        tags = tags_from_write(data)
        serializer = PostWriteSerializer(post, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            post = serializer.save()
            set_tags(post, tags)
        return Response(post_output(post, request))

    @extend_schema(
        operation_id="deletePost",
        request=None,
        responses={
            204: None,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
            404: ApiErrorSerializer,
        },
    )
    @method_decorator(csrf_protect)
    def delete(self, request, slug):
        self.get_object(request, slug, True).delete()
        return Response(status=204)


class TransitionView(APIView):
    serializer_class = PostSerializer
    permission_classes = [permissions.IsAuthenticated]
    target: str | None = None

    @extend_schema(
        operation_id="transitionPost",
        request=None,
        responses={
            200: PostSerializer,
            400: ApiErrorSerializer,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
            404: ApiErrorSerializer,
        },
    )
    @method_decorator(csrf_protect)
    def post(self, request, slug):
        try:
            post = Post.objects.get(slug=slug)
        except Post.DoesNotExist:
            raise NotFound()
        if post.author_id != request.user.pk:
            raise NotFound()
        post.status = self.target
        post.published_at = timezone.now() if self.target == "published" else None
        post.save(update_fields=["status", "published_at", "updated_at"])
        post = (
            Post.objects.select_related("author")
            .prefetch_related("tags")
            .get(pk=post.pk)
        )
        return Response(post_output(post, request))


@extend_schema_view(
    post=extend_schema(
        operation_id="publishPost",
        request=None,
        responses={
            200: PostSerializer,
            400: ApiErrorSerializer,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
            404: ApiErrorSerializer,
        },
    )
)
class PublishView(TransitionView):
    target = "published"


@extend_schema_view(
    post=extend_schema(
        operation_id="unpublishPost",
        request=None,
        responses={
            200: PostSerializer,
            401: ApiErrorSerializer,
            403: ApiErrorSerializer,
            404: ApiErrorSerializer,
        },
    )
)
class UnpublishView(TransitionView):
    target = "draft"


@extend_schema(
    operation_id="listTags",
    responses=inline_serializer(
        name="TagsResponse",
        fields={
            "results": inline_serializer(
                name="TagItemResponse",
                many=True,
                fields={
                    "name": serializers.CharField(),
                    "count": serializers.IntegerField(),
                },
            )
        },
    ),
)
@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def tags_list(request):
    data = (
        Tag.objects.filter(posts__status="published")
        .annotate(count=Count("posts", distinct=True))
        .order_by("name")
        .values("name", "count")
    )
    return Response({"results": list(data)})
