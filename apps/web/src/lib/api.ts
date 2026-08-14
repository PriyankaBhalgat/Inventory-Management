const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("ims_token");
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem("ims_token", token);
  else window.localStorage.removeItem("ims_token");
}

export function buildUrl(path: string, params?: Record<string, unknown>): string {
  const url = new URL(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

export async function apiFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    params?: Record<string, unknown>;
  } = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(buildUrl(path, options.params), {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    let payload: { message?: string; code?: string; details?: unknown } = {};
    try {
      payload = await res.json();
    } catch {
      // ignore parse errors
    }
    if (res.status === 401 && typeof window !== "undefined") {
      setToken(null);
      if (!path.startsWith("/auth/login")) window.location.href = "/login";
    }
    throw new ApiError(
      res.status,
      payload.message ?? `Request failed with status ${res.status}`,
      payload.code ?? "API_ERROR",
      payload.details
    );
  }

  return res.json() as Promise<T>;
}

export interface Paginated<T> {
  success: boolean;
  data: T[];
  meta: { total: number; page: number; pageSize: number; totalPages: number };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export async function downloadCsv(path: string, filename: string) {
  const token = getToken();
  const res = await fetch(buildUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new ApiError(res.status, "Export failed", "EXPORT_ERROR");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}