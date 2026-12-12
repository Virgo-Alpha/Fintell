import {
  ServiceError,
  type ApiErrorPayload,
  type FieldErrors,
} from "@/services/contracts";

const API_BASE = "/api/v1";
const UNSAFE_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export function readCookie(name: string): string | null {
  if (typeof document === "undefined" || !document.cookie) return null;
  const pairs = document.cookie.split(";");
  for (const pair of pairs) {
    const [rawKey, ...rest] = pair.trim().split("=");
    if (rawKey === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return "Please check your input and try again.";
    case 401:
      return "Please sign in to continue.";
    case 403:
      return "You do not have permission to perform this action.";
    case 404:
      return "The requested resource was not found.";
    case 429:
      return "Too many requests. Please wait a moment and try again.";
    default:
      return status >= 500
        ? "The server encountered an error. Please try again shortly."
        : "Request failed. Please try again.";
  }
}

function defaultCodeForStatus(status: number): string {
  switch (status) {
    case 400:
      return "validation_error";
    case 401:
      return "not_authenticated";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 429:
      return "rate_limited";
    default:
      return status >= 500 ? "server_error" : "http_error";
  }
}

export class HttpClient {
  private csrfTokenCache: string | null = null;

  async ensureCsrf(): Promise<string | null> {
    const cookieToken = readCookie("csrftoken");
    if (cookieToken) {
      this.csrfTokenCache = cookieToken;
      return cookieToken;
    }

    const res = await this.rawFetch(`${API_BASE}/auth/csrf/`, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      throw await this.normalizeErrorResponse(res);
    }

    let bodyToken: string | null;
    try {
      const data = (await res.json()) as { csrfToken?: string };
      bodyToken = data.csrfToken ?? null;
    } catch {
      bodyToken = null;
    }

    const token = readCookie("csrftoken") ?? bodyToken;
    this.csrfTokenCache = token;
    return token;
  }

  async request<T>(
    path: string,
    options: {
      method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
      body?: unknown;
      query?: Record<string, string | number | undefined>;
    } = {},
  ): Promise<T> {
    const method = options.method ?? "GET";
    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (UNSAFE_METHODS.has(method)) {
      const csrfToken =
        readCookie("csrftoken") ??
        this.csrfTokenCache ??
        (await this.ensureCsrf());
      if (csrfToken) {
        headers["X-CSRFToken"] = csrfToken;
      }
    }

    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const url = this.buildUrl(path, options.query);
    const response = await this.rawFetch(url, {
      method,
      credentials: "include",
      headers,
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      throw await this.normalizeErrorResponse(response);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    if (!text) return undefined as T;

    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ServiceError({
        status: response.status,
        code: "invalid_json",
        message: "Received an unexpected response from the server.",
      });
    }
  }

  private buildUrl(
    path: string,
    query?: Record<string, string | number | undefined>,
  ): string {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const base = `${API_BASE}${cleanPath}`;
    if (!query) return base;

    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        params.set(key, String(value));
      }
    }
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }

  private async rawFetch(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, init);
    } catch {
      throw new ServiceError({
        status: 0,
        code: "network_error",
        message:
          "Unable to reach the server. Please check your connection and try again.",
      });
    }
  }

  private async normalizeErrorResponse(
    response: Response,
  ): Promise<ServiceError> {
    let payload: Partial<ApiErrorPayload> | null;
    try {
      payload = (await response.json()) as Partial<ApiErrorPayload>;
    } catch {
      payload = null;
    }

    const fieldErrors: FieldErrors | undefined =
      payload?.field_errors && typeof payload.field_errors === "object"
        ? payload.field_errors
        : undefined;

    return new ServiceError({
      status: response.status,
      code: payload?.code || defaultCodeForStatus(response.status),
      message: payload?.message || defaultMessageForStatus(response.status),
      fieldErrors,
      requestId:
        payload?.request_id ?? response.headers.get("X-Request-ID") ?? null,
    });
  }
}
