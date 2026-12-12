import type { components } from "@/types/openapi.generated";

export type ApiMode = "mock" | "http";

export type PostStatus = components["schemas"]["PostStatus"];
export type PostSort = components["schemas"]["PostSort"];
export type AuthUser = components["schemas"]["AuthUser"];
export type AuthorSummary = components["schemas"]["AuthorSummary"];
export type AuthorProfile = components["schemas"]["AuthorProfile"];
export type MatchRange = components["schemas"]["MatchRange"];
export type PostSummary = components["schemas"]["PostSummary"];
export type PostDetail = components["schemas"]["PostDetail"];
export type PaginatedPostList = components["schemas"]["PaginatedPostList"];
export type TagItem = components["schemas"]["TagItem"];
export type TagListResponse = components["schemas"]["TagListResponse"];

export type RegisterPayload = components["schemas"]["RegisterRequest"];
export type LoginPayload = components["schemas"]["LoginRequest"];
export type UpdateProfilePayload =
  components["schemas"]["UpdateProfileRequest"];
export type ChangePasswordPayload =
  components["schemas"]["ChangePasswordRequest"];
export type CreatePostPayload = components["schemas"]["CreatePostRequest"];
export type UpdatePostPayload = components["schemas"]["UpdatePostRequest"];
export type ApiErrorPayload = components["schemas"]["ApiErrorResponse"];
export type MessageResponse = components["schemas"]["MessageResponse"];

export type FieldErrors = Record<string, string[]>;

export interface PostListQuery {
  q?: string;
  tag?: string;
  author?: string;
  sort?: PostSort;
  page?: number;
}

export interface MyPostsQuery {
  status?: PostStatus;
  q?: string;
  tag?: string;
  sort?: PostSort;
  page?: number;
}

export class ServiceError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: FieldErrors;
  readonly requestId?: string | null;

  constructor(options: {
    status: number;
    code: string;
    message: string;
    fieldErrors?: FieldErrors;
    requestId?: string | null;
  }) {
    super(options.message);
    this.name = "ServiceError";
    this.status = options.status;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors;
    this.requestId = options.requestId ?? null;
  }

  get isUnauthorized(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

export function isServiceError(error: unknown): error is ServiceError {
  return error instanceof ServiceError;
}

export interface AuthService {
  ensureCsrf(): Promise<void>;
  getCurrentUser(): Promise<AuthUser | null>;
  register(payload: RegisterPayload): Promise<AuthUser>;
  login(payload: LoginPayload): Promise<AuthUser>;
  logout(): Promise<void>;
  updateProfile(payload: UpdateProfilePayload): Promise<AuthUser>;
  changePassword(payload: ChangePasswordPayload): Promise<MessageResponse>;
}

export interface AuthorsService {
  getProfile(username: string): Promise<AuthorProfile>;
}

export interface PostsService {
  listPublished(query?: PostListQuery): Promise<PaginatedPostList>;
  listMine(query?: MyPostsQuery): Promise<PaginatedPostList>;
  getBySlug(slug: string): Promise<PostDetail>;
  create(payload: CreatePostPayload): Promise<PostDetail>;
  update(slug: string, payload: UpdatePostPayload): Promise<PostDetail>;
  delete(slug: string): Promise<void>;
  publish(slug: string): Promise<PostDetail>;
  unpublish(slug: string): Promise<PostDetail>;
}

export interface TagsService {
  list(): Promise<TagListResponse>;
}

export interface DemoAccountInfo {
  readonly username: string;
  readonly displayName: string;
  readonly password: string;
  readonly roleNote: string;
}

export interface BlogServices {
  readonly mode: ApiMode;
  readonly auth: AuthService;
  readonly authors: AuthorsService;
  readonly posts: PostsService;
  readonly tags: TagsService;
  /** Clearly labelled synthetic demo credentials, enabled for mock and demo builds */
  readonly demoAccounts?: ReadonlyArray<DemoAccountInfo>;
  /** Available only in development/test mock mode to restore seeded demo state */
  resetDemoData?: () => void;
}
