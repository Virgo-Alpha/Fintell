import {
  isServiceError,
  type AuthorProfile,
  type AuthUser,
  type BlogServices,
  type ChangePasswordPayload,
  type CreatePostPayload,
  type LoginPayload,
  type MessageResponse,
  type MyPostsQuery,
  type PaginatedPostList,
  type PostDetail,
  type PostListQuery,
  type RegisterPayload,
  type TagListResponse,
  type UpdatePostPayload,
  type UpdateProfilePayload,
} from "@/services/contracts";
import { HttpClient } from "./httpClient";

export function createHttpServices(client = new HttpClient()): BlogServices {
  return {
    mode: "http",

    auth: {
      async ensureCsrf(): Promise<void> {
        await client.ensureCsrf();
      },

      async getCurrentUser(): Promise<AuthUser | null> {
        try {
          return await client.request<AuthUser>("/auth/me/", { method: "GET" });
        } catch (err) {
          // DRF SessionAuthentication may return 401 or 403 when unauthenticated
          if (
            isServiceError(err) &&
            (err.status === 401 || err.status === 403)
          ) {
            return null;
          }
          throw err;
        }
      },

      register(payload: RegisterPayload): Promise<AuthUser> {
        return client.request<AuthUser>("/auth/register/", {
          method: "POST",
          body: payload,
        });
      },

      login(payload: LoginPayload): Promise<AuthUser> {
        return client.request<AuthUser>("/auth/login/", {
          method: "POST",
          body: payload,
        });
      },

      logout(): Promise<void> {
        return client.request<void>("/auth/logout/", { method: "POST" });
      },

      updateProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
        return client.request<AuthUser>("/auth/me/", {
          method: "PATCH",
          body: payload,
        });
      },

      changePassword(payload: ChangePasswordPayload): Promise<MessageResponse> {
        return client.request<MessageResponse>("/auth/password/change/", {
          method: "POST",
          body: payload,
        });
      },
    },

    authors: {
      getProfile(username: string): Promise<AuthorProfile> {
        return client.request<AuthorProfile>(
          `/authors/${encodeURIComponent(username)}/`,
          { method: "GET" },
        );
      },
    },

    posts: {
      listPublished(query: PostListQuery = {}): Promise<PaginatedPostList> {
        return client.request<PaginatedPostList>("/posts/", {
          method: "GET",
          query: {
            q: query.q,
            tag: query.tag,
            author: query.author,
            sort: query.sort,
            page: query.page,
          },
        });
      },

      listMine(query: MyPostsQuery = {}): Promise<PaginatedPostList> {
        return client.request<PaginatedPostList>("/posts/mine/", {
          method: "GET",
          query: {
            status: query.status,
            q: query.q,
            tag: query.tag,
            sort: query.sort,
            page: query.page,
          },
        });
      },

      getBySlug(slug: string): Promise<PostDetail> {
        return client.request<PostDetail>(
          `/posts/${encodeURIComponent(slug)}/`,
          { method: "GET" },
        );
      },

      create(payload: CreatePostPayload): Promise<PostDetail> {
        return client.request<PostDetail>("/posts/", {
          method: "POST",
          body: payload,
        });
      },

      update(slug: string, payload: UpdatePostPayload): Promise<PostDetail> {
        return client.request<PostDetail>(
          `/posts/${encodeURIComponent(slug)}/`,
          { method: "PATCH", body: payload },
        );
      },

      delete(slug: string): Promise<void> {
        return client.request<void>(`/posts/${encodeURIComponent(slug)}/`, {
          method: "DELETE",
        });
      },

      publish(slug: string): Promise<PostDetail> {
        return client.request<PostDetail>(
          `/posts/${encodeURIComponent(slug)}/publish/`,
          { method: "POST" },
        );
      },

      unpublish(slug: string): Promise<PostDetail> {
        return client.request<PostDetail>(
          `/posts/${encodeURIComponent(slug)}/unpublish/`,
          { method: "POST" },
        );
      },
    },

    tags: {
      list(): Promise<TagListResponse> {
        return client.request<TagListResponse>("/tags/", { method: "GET" });
      },
    },
  };
}
