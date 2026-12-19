"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  ApiClientError,
  evaluateEligibility,
  fetchCurrentSession,
  getErrorMessage,
  getStudentHealthReport,
  hasCsrfSessionCookie,
  listApplications,
  listStudentDocuments,
  loginAccount,
  loginDemoAccount,
  logoutAccount,
  refreshAuthSession,
  registerAccount,
  setUnauthorizedSessionHandler,
  updateMyStudentProfile,
} from "@/lib/api/client";
import type {
  ApplicationHealthReportResponse,
  ApplicationRead,
  AuthLoginRequest,
  AuthRegisterRequest,
  AuthSessionResponse,
  AuthUser,
  DocumentRead,
  EligibilityEvaluateResponse,
  LocationType,
  StudentProfile,
  StudentProfileUpdate,
} from "@/lib/api/types";

const LOCATION_STORAGE_PREFIX = "haviha_location_type_";
const AUTH_ROUTES = new Set(["/login", "/register"]);

interface StudentSessionContextValue {
  user: AuthUser | null;
  student: StudentProfile | null;
  studentId: number | null;
  authenticated: boolean;
  isDemoAccount: boolean;
  locationType: LocationType;
  setLocationType: (loc: LocationType) => void;
  initializing: boolean;
  sessionError: string | null;
  healthReport: ApplicationHealthReportResponse | null;
  documents: DocumentRead[];
  applications: ApplicationRead[];
  eligibility: EligibilityEvaluateResponse | null;
  dataLoading: boolean;
  dataError: string | null;
  login: (payload: AuthLoginRequest) => Promise<AuthSessionResponse>;
  register: (payload: AuthRegisterRequest) => Promise<AuthSessionResponse>;
  loginDemo: () => Promise<AuthSessionResponse>;
  logout: () => Promise<void>;
  retrySession: () => Promise<void>;
  refreshWorkspaceData: (targetStudent?: StudentProfile) => Promise<void>;
  saveStudentProfile: (patch: StudentProfileUpdate) => Promise<StudentProfile>;
}

const StudentSessionContext = createContext<StudentSessionContextValue | null>(
  null
);

function readSavedLocation(studentId: number | null): LocationType {
  if (typeof window === "undefined" || !studentId) return "Urban";
  const raw = window.localStorage.getItem(`${LOCATION_STORAGE_PREFIX}${studentId}`);
  return raw === "Rural" || raw === "Urban" ? raw : "Urban";
}

export function StudentSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [locationType, setLocationTypeState] = useState<LocationType>("Urban");
  const [initializing, setInitializing] = useState<boolean>(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [healthReport, setHealthReport] =
    useState<ApplicationHealthReportResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentRead[]>([]);
  const [applications, setApplications] = useState<ApplicationRead[]>([]);
  const [eligibility, setEligibility] =
    useState<EligibilityEvaluateResponse | null>(null);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const authenticated = Boolean(user && student);
  const isDemoAccount = Boolean(user?.is_demo);
  const currentStudentId = student?.id ?? null;

  const clearClientSessionState = useCallback(() => {
    setUser(null);
    setStudent(null);
    setHealthReport(null);
    setDocuments([]);
    setApplications([]);
    setEligibility(null);
    setDataError(null);
  }, []);

  const setLocationType = useCallback(
    (loc: LocationType) => {
      setLocationTypeState(loc);
      if (typeof window !== "undefined" && currentStudentId) {
        window.localStorage.setItem(
          `${LOCATION_STORAGE_PREFIX}${currentStudentId}`,
          loc
        );
      }
    },
    [currentStudentId]
  );

  const loadWorkspaceDataForStudent = useCallback(
    async (profile: StudentProfile, effectiveLocation: LocationType) => {
      setDataLoading(true);
      setDataError(null);
      try {
        const [healthRes, docsRes, appsRes, eligRes] = await Promise.all([
          getStudentHealthReport(profile.id),
          listStudentDocuments(profile.id),
          listApplications({ student_id: profile.id, limit: 50, offset: 0 }),
          evaluateEligibility({
            student_profile: {
              state: profile.state,
              category: profile.category,
              annual_family_income: profile.annual_family_income,
              location_type: effectiveLocation,
              course: profile.course,
              education_level: "Post-Matric",
              current_year: profile.current_year,
              admission_type: "Convener",
            },
          }),
        ]);
        setHealthReport(healthRes);
        setDocuments(docsRes);
        setApplications(appsRes.items);
        setEligibility(eligRes);
      } catch (error) {
        setDataError(getErrorMessage(error));
      } finally {
        setDataLoading(false);
      }
    },
    []
  );

  const refreshWorkspaceData = useCallback(
    async (targetStudent?: StudentProfile): Promise<void> => {
      const profile = targetStudent ?? student;
      if (!profile) return;
      await loadWorkspaceDataForStudent(profile, locationType);
    },
    [student, locationType, loadWorkspaceDataForStudent]
  );

  const applyAuthenticatedSession = useCallback(
    async (session: AuthSessionResponse) => {
      setUser(session.user);
      setStudent(session.student);
      setSessionError(null);
      const savedLoc = readSavedLocation(session.student.id);
      setLocationTypeState(savedLoc);
      await loadWorkspaceDataForStudent(session.student, savedLoc);
    },
    [loadWorkspaceDataForStudent]
  );

  const hydrateSession = useCallback(async () => {
    setInitializing(true);
    setSessionError(null);

    // Clean up legacy shared demo key so real users never inherit it
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("haviha_student_id");
    }

    try {
      let session: AuthSessionResponse | null = null;
      try {
        session = await fetchCurrentSession();
      } catch (err) {
        if (
          err instanceof ApiClientError &&
          err.status === 401 &&
          hasCsrfSessionCookie()
        ) {
          try {
            session = await refreshAuthSession();
          } catch (refreshErr) {
            if (
              !(refreshErr instanceof ApiClientError && refreshErr.status === 401)
            ) {
              throw refreshErr;
            }
            session = null;
          }
        } else if (err instanceof ApiClientError && err.status === 401) {
          session = null;
        } else {
          throw err;
        }
      }

      if (session) {
        await applyAuthenticatedSession(session);
      } else {
        clearClientSessionState();
      }
    } catch (error) {
      clearClientSessionState();
      setSessionError(getErrorMessage(error));
    } finally {
      setInitializing(false);
    }
  }, [applyAuthenticatedSession, clearClientSessionState]);

  useEffect(() => {
    let active = true;
    async function initOnMount() {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("haviha_student_id");
      }
      try {
        let session: AuthSessionResponse | null = null;
        try {
          session = await fetchCurrentSession();
        } catch (err) {
          if (
            err instanceof ApiClientError &&
            err.status === 401 &&
            hasCsrfSessionCookie()
          ) {
            try {
              session = await refreshAuthSession();
            } catch (refreshErr) {
              if (
                !(
                  refreshErr instanceof ApiClientError &&
                  refreshErr.status === 401
                )
              ) {
                throw refreshErr;
              }
              session = null;
            }
          } else if (err instanceof ApiClientError && err.status === 401) {
            session = null;
          } else {
            throw err;
          }
        }
        if (!active) return;
        if (session) {
          await applyAuthenticatedSession(session);
        } else {
          clearClientSessionState();
        }
      } catch (error) {
        if (active) {
          clearClientSessionState();
          setSessionError(getErrorMessage(error));
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    }
    void initOnMount();
    return () => {
      active = false;
    };
  }, [applyAuthenticatedSession, clearClientSessionState]);

  useEffect(() => {
    setUnauthorizedSessionHandler(() => {
      clearClientSessionState();
      if (!AUTH_ROUTES.has(pathname)) {
        router.replace("/login");
      }
    });
    return () => setUnauthorizedSessionHandler(null);
  }, [clearClientSessionState, pathname, router]);

  useEffect(() => {
    if (initializing || sessionError) return;
    const isAuthRoute = AUTH_ROUTES.has(pathname);

    if (!authenticated && !isAuthRoute) {
      router.replace("/login");
      return;
    }

    if (authenticated && isAuthRoute) {
      if (!student?.profile_completed) {
        router.replace("/eligibility?onboarding=1");
      } else {
        router.replace("/");
      }
    }
  }, [authenticated, initializing, pathname, router, sessionError, student?.profile_completed]);

  const login = useCallback(
    async (payload: AuthLoginRequest): Promise<AuthSessionResponse> => {
      const session = await loginAccount(payload);
      await applyAuthenticatedSession(session);
      return session;
    },
    [applyAuthenticatedSession]
  );

  const register = useCallback(
    async (payload: AuthRegisterRequest): Promise<AuthSessionResponse> => {
      const session = await registerAccount(payload);
      await applyAuthenticatedSession(session);
      return session;
    },
    [applyAuthenticatedSession]
  );

  const loginDemo = useCallback(async (): Promise<AuthSessionResponse> => {
    const session = await loginDemoAccount();
    await applyAuthenticatedSession(session);
    return session;
  }, [applyAuthenticatedSession]);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutAccount();
    } finally {
      clearClientSessionState();
      router.replace("/login");
    }
  }, [clearClientSessionState, router]);

  const saveStudentProfile = useCallback(
    async (patch: StudentProfileUpdate): Promise<StudentProfile> => {
      if (!student) {
        throw new ApiClientError("Authentication required before saving profile.");
      }
      const updated = await updateMyStudentProfile(patch);
      setStudent(updated);
      await loadWorkspaceDataForStudent(updated, locationType);
      return updated;
    },
    [student, locationType, loadWorkspaceDataForStudent]
  );

  return (
    <StudentSessionContext.Provider
      value={{
        user,
        student,
        studentId: student?.id ?? null,
        authenticated,
        isDemoAccount,
        locationType,
        setLocationType,
        initializing,
        sessionError,
        healthReport,
        documents,
        applications,
        eligibility,
        dataLoading,
        dataError,
        login,
        register,
        loginDemo,
        logout,
        retrySession: hydrateSession,
        refreshWorkspaceData,
        saveStudentProfile,
      }}
    >
      {children}
    </StudentSessionContext.Provider>
  );
}

export function useStudentSession(): StudentSessionContextValue {
  const ctx = useContext(StudentSessionContext);
  if (!ctx) {
    throw new Error(
      "useStudentSession must be used inside StudentSessionProvider"
    );
  }
  return ctx;
}
