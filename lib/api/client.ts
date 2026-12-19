/** Centralized typed HTTP client for the HAVIHA FastAPI backend. */

import type {
  ApplicationCreate,
  ApplicationDetailRead,
  ApplicationHealthReportResponse,
  ApplicationListResponse,
  ApplicationStatusUpdate,
  AuthLoginRequest,
  AuthRegisterRequest,
  AuthSessionResponse,
  BackendApplicationStatus,
  BackendDocumentType,
  DocumentRead,
  EligibilityEvaluateRequest,
  EligibilityEvaluateResponse,
  LogoutResponse,
  RescueAskRequest,
  RescueAskResponse,
  RescueLetterRequest,
  RescueLetterResponse,
  ScholarshipDetailAssessmentResponse,
  ScholarshipDiscoveryResponse,
  ScholarshipListResponse,
  ScholarshipRead,
  ScholarshipSortBy,
  StudentProfile,
  StudentProfileCreate,
  StudentProfileUpdate,
} from "@/lib/api/types";

const RAW_SERVER_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://127.0.0.1:8000";

export const API_BASE_URL =
  typeof window !== "undefined"
    ? ""
    : RAW_SERVER_BASE_URL.replace(/\/+$/, "").replace(/\/api$/i, "");

const CSRF_COOKIE_NAME = "haviha_csrf_token";
const CSRF_HEADER_NAME = "X-CSRF-Token";
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const AUTH_SKIP_REFRESH_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/demo-login",
  "/api/auth/refresh",
  "/api/auth/logout",
  "/api/auth/me",
]);

let inMemoryCsrfToken: string | null = null;
let refreshPromise: Promise<AuthSessionResponse | null> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedSessionHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function hasCsrfSessionCookie(): boolean {
  return Boolean(readCookie(CSRF_COOKIE_NAME));
}

function getActiveCsrfToken(): string | null {
  return readCookie(CSRF_COOKIE_NAME) ?? inMemoryCsrfToken;
}

export class ApiClientError extends Error {
  status: number;
  detail: string;
  isNetworkError: boolean;

  constructor(
    message: string,
    options: { status?: number; isNetworkError?: boolean } = {}
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = options.status ?? 0;
    this.detail = message;
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

interface ValidationErrorItem {
  loc?: unknown[];
  msg?: string;
}

function extractErrorMessage(payload: unknown, fallbackStatus: number): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.errors) && record.errors.length > 0) {
      const first = record.errors[0] as ValidationErrorItem;
      const loc = Array.isArray(first.loc)
        ? first.loc.filter((part) => part !== "body").join(".")
        : "";
      if (first.msg) {
        return loc ? `${loc}: ${first.msg}` : first.msg;
      }
    }
    if (typeof record.detail === "string" && record.detail.trim()) {
      return record.detail;
    }
    if (Array.isArray(record.detail) && record.detail.length > 0) {
      const first = record.detail[0] as ValidationErrorItem;
      if (first?.msg) return first.msg;
    }
  }
  return `Request failed with status ${fallbackStatus}.`;
}

async function apiRequest<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number; skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { timeoutMs = 25_000, skipAuthRefresh = false, ...fetchInit } = init;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const isFormData =
    typeof FormData !== "undefined" && fetchInit.body instanceof FormData;
  const method = (fetchInit.method ?? "GET").toUpperCase();

  const headers = new Headers(fetchInit.headers);
  if (!isFormData && fetchInit.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (MUTATING_METHODS.has(method)) {
    const csrf = getActiveCsrfToken();
    if (csrf && !headers.has(CSRF_HEADER_NAME)) {
      headers.set(CSRF_HEADER_NAME, csrf);
    }
  }

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      ...fetchInit,
      method,
      headers,
      credentials: "include",
      cache: "no-store",
      signal: fetchInit.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s while waiting for HAVIHA backend.`,
        { status: 408, isNetworkError: true }
      );
    }
    throw new ApiClientError(
      "Unable to reach HAVIHA backend. Confirm the FastAPI server is running.",
      { status: 0, isNetworkError: true }
    );
  } finally {
    clearTimeout(timerId);
  }

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !AUTH_SKIP_REFRESH_PATHS.has(normalizedPath)
  ) {
    const refreshed = await tryRefreshSessionCoalesced();
    if (refreshed) {
      return apiRequest<T>(normalizedPath, {
        ...init,
        skipAuthRefresh: true,
      });
    }
    unauthorizedHandler?.();
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let parsed: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }
  } else {
    try {
      const text = await response.text();
      parsed = text ? { detail: text } : null;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    throw new ApiClientError(extractErrorMessage(parsed, response.status), {
      status: response.status,
    });
  }

  return parsed as T;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) return error.detail;
  if (error instanceof Error) return error.message;
  return "An unexpected error occurred.";
}

async function tryRefreshSessionCoalesced(): Promise<AuthSessionResponse | null> {
  if (refreshPromise) {
    return refreshPromise;
  }
  refreshPromise = (async () => {
    try {
      const res = await refreshAuthSession();
      inMemoryCsrfToken = res.csrf_token;
      return res;
    } catch {
      inMemoryCsrfToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

/* ── Authentication ── */
export async function registerAccount(
  payload: AuthRegisterRequest
): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuthRefresh: true,
  });
  inMemoryCsrfToken = res.csrf_token;
  return res;
}

export async function loginAccount(
  payload: AuthLoginRequest
): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuthRefresh: true,
  });
  inMemoryCsrfToken = res.csrf_token;
  return res;
}

export async function loginDemoAccount(): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>("/api/auth/demo-login", {
    method: "POST",
    skipAuthRefresh: true,
  });
  inMemoryCsrfToken = res.csrf_token;
  return res;
}

export async function refreshAuthSession(): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>("/api/auth/refresh", {
    method: "POST",
    skipAuthRefresh: true,
  });
  inMemoryCsrfToken = res.csrf_token;
  return res;
}

export async function logoutAccount(): Promise<LogoutResponse> {
  try {
    return await apiRequest<LogoutResponse>("/api/auth/logout", {
      method: "POST",
      skipAuthRefresh: true,
    });
  } finally {
    inMemoryCsrfToken = null;
  }
}

export async function fetchCurrentSession(): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>("/api/auth/me", {
    skipAuthRefresh: true,
  });
  inMemoryCsrfToken = res.csrf_token;
  return res;
}

/* ── Health ── */
export function checkBackendHealth(): Promise<{
  status: string;
  service: string;
  database?: string;
}> {
  return apiRequest("/api/health");
}

/* ── Student Profiles ── */
export function getMyStudentProfile(): Promise<StudentProfile> {
  return apiRequest<StudentProfile>("/api/students/me");
}

export function updateMyStudentProfile(
  payload: StudentProfileUpdate
): Promise<StudentProfile> {
  return apiRequest<StudentProfile>("/api/students/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function createStudentProfile(
  payload: StudentProfileCreate
): Promise<StudentProfile> {
  return apiRequest<StudentProfile>("/api/students", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getStudentProfile(studentId: number): Promise<StudentProfile> {
  return apiRequest<StudentProfile>(`/api/students/${studentId}`);
}

export function updateStudentProfile(
  studentId: number,
  payload: StudentProfileUpdate
): Promise<StudentProfile> {
  return apiRequest<StudentProfile>(`/api/students/${studentId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/* ── Scholarships ── */
export function listScholarships(params?: {
  state?: string;
  category?: string;
  course?: string;
  academic_year?: string;
  application_status?: string;
  is_active?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<ScholarshipListResponse> {
  const qs = new URLSearchParams();
  if (params) {
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== "") {
        qs.set(key, String(val));
      }
    });
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<ScholarshipListResponse>(`/api/scholarships${suffix}`);
}

export function getScholarship(scholarshipId: number): Promise<ScholarshipRead> {
  return apiRequest<ScholarshipRead>(`/api/scholarships/${scholarshipId}`);
}

export function discoverScholarships(params?: {
  search?: string;
  education_level?: string;
  category?: string;
  state?: string;
  scholarship_type?: string;
  application_status?: string;
  sort_by?: ScholarshipSortBy;
  location_type?: "Rural" | "Urban";
}): Promise<ScholarshipDiscoveryResponse> {
  const qs = new URLSearchParams();
  if (params) {
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== "") {
        qs.set(key, String(val));
      }
    });
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<ScholarshipDiscoveryResponse>(
    `/api/scholarships/discover${suffix}`
  );
}

export function getScholarshipDetailAssessment(
  scholarshipId: number,
  locationType?: "Rural" | "Urban"
): Promise<ScholarshipDetailAssessmentResponse> {
  const suffix = locationType ? `?location_type=${locationType}` : "";
  return apiRequest<ScholarshipDetailAssessmentResponse>(
    `/api/scholarships/${scholarshipId}/detail${suffix}`
  );
}

/* ── Eligibility ── */
export function evaluateEligibility(
  payload: EligibilityEvaluateRequest
): Promise<EligibilityEvaluateResponse> {
  return apiRequest<EligibilityEvaluateResponse>("/api/eligibility/evaluate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/* ── Documents & Health ── */
export function uploadDocument(params: {
  studentId: number;
  documentType: BackendDocumentType;
  file: File;
}): Promise<DocumentRead> {
  const formData = new FormData();
  formData.append("student_id", String(params.studentId));
  formData.append("document_type", params.documentType);
  formData.append("file", params.file);

  return apiRequest<DocumentRead>("/api/documents/upload", {
    method: "POST",
    body: formData,
    timeoutMs: 60_000,
  });
}

export function listStudentDocuments(
  studentId: number
): Promise<DocumentRead[]> {
  return apiRequest<DocumentRead[]>(`/api/students/${studentId}/documents`);
}

export function getDocument(documentId: number): Promise<DocumentRead> {
  return apiRequest<DocumentRead>(`/api/documents/${documentId}`);
}

export function verifyDocument(documentId: number): Promise<DocumentRead> {
  return apiRequest<DocumentRead>(`/api/documents/${documentId}/verify`, {
    method: "POST",
    timeoutMs: 60_000,
  });
}

export function deleteDocument(documentId: number): Promise<void> {
  return apiRequest<void>(`/api/documents/${documentId}`, {
    method: "DELETE",
  });
}

export function getStudentHealthReport(
  studentId: number,
  scholarshipId?: number | null
): Promise<ApplicationHealthReportResponse> {
  const suffix =
    scholarshipId !== undefined && scholarshipId !== null
      ? `?scholarship_id=${scholarshipId}`
      : "";
  return apiRequest<ApplicationHealthReportResponse>(
    `/api/students/${studentId}/health${suffix}`
  );
}

/* ── Rescue Assistant ── */
export function askRescueAssistant(
  payload: RescueAskRequest
): Promise<RescueAskResponse> {
  return apiRequest<RescueAskResponse>("/api/rescue/ask", {
    method: "POST",
    body: JSON.stringify(payload),
    timeoutMs: 45_000,
  });
}

export function generateRescueLetter(
  payload: RescueLetterRequest
): Promise<RescueLetterResponse> {
  return apiRequest<RescueLetterResponse>("/api/rescue/generate-letter", {
    method: "POST",
    body: JSON.stringify(payload),
    timeoutMs: 45_000,
  });
}

/* ── Application Tracker ── */
export function createApplication(
  payload: ApplicationCreate
): Promise<ApplicationDetailRead> {
  return apiRequest<ApplicationDetailRead>("/api/applications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listApplications(params: {
  student_id: number;
  scholarship_id?: number;
  status?: BackendApplicationStatus;
  limit?: number;
  offset?: number;
}): Promise<ApplicationListResponse> {
  const qs = new URLSearchParams();
  qs.set("student_id", String(params.student_id));
  if (params.scholarship_id !== undefined) {
    qs.set("scholarship_id", String(params.scholarship_id));
  }
  if (params.status) {
    qs.set("status", params.status);
  }
  if (params.limit !== undefined) {
    qs.set("limit", String(params.limit));
  }
  if (params.offset !== undefined) {
    qs.set("offset", String(params.offset));
  }
  return apiRequest<ApplicationListResponse>(
    `/api/applications?${qs.toString()}`
  );
}

export function getApplicationDetail(
  applicationId: number,
  studentId?: number
): Promise<ApplicationDetailRead> {
  const suffix =
    studentId !== undefined ? `?student_id=${studentId}` : "";
  return apiRequest<ApplicationDetailRead>(
    `/api/applications/${applicationId}${suffix}`
  );
}

export function updateApplicationStatus(
  applicationId: number,
  payload: ApplicationStatusUpdate,
  studentId?: number
): Promise<ApplicationDetailRead> {
  const suffix =
    studentId !== undefined ? `?student_id=${studentId}` : "";
  return apiRequest<ApplicationDetailRead>(
    `/api/applications/${applicationId}/status${suffix}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}
