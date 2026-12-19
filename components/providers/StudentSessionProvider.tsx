"use client";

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
  createStudentProfile,
  evaluateEligibility,
  getErrorMessage,
  getStudentHealthReport,
  getStudentProfile,
  listApplications,
  listStudentDocuments,
  updateStudentProfile,
} from "@/lib/api/client";
import type {
  ApplicationHealthReportResponse,
  ApplicationRead,
  DocumentRead,
  EligibilityEvaluateResponse,
  LocationType,
  StudentProfile,
  StudentProfileCreate,
  StudentProfileUpdate,
} from "@/lib/api/types";

const STUDENT_STORAGE_KEY = "haviha_student_id";
const LOCATION_STORAGE_KEY = "haviha_student_location_type";

export const DEFAULT_SYNTHETIC_STUDENT: StudentProfileCreate = {
  full_name: "Ananya Kotha",
  state: "Telangana",
  district: "Hyderabad",
  category: "BC-B",
  annual_family_income: 140000,
  course: "B.Tech CSE",
  current_year: 2,
  institution_name: "JNTUH College of Engineering",
};

interface StudentSessionContextValue {
  student: StudentProfile | null;
  studentId: number | null;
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
  retrySession: () => Promise<void>;
  refreshWorkspaceData: (targetStudent?: StudentProfile) => Promise<void>;
  saveStudentProfile: (patch: StudentProfileUpdate) => Promise<StudentProfile>;
  createNewDemoStudent: (
    override?: Partial<StudentProfileCreate>
  ) => Promise<StudentProfile>;
}

const StudentSessionContext = createContext<StudentSessionContextValue | null>(
  null
);

let activeBootstrapPromise: Promise<StudentProfile> | null = null;

async function resolveOrBootstrapStudent(): Promise<StudentProfile> {
  if (activeBootstrapPromise) {
    return activeBootstrapPromise;
  }

  activeBootstrapPromise = (async () => {
    const rawSaved =
      typeof window !== "undefined"
        ? window.localStorage.getItem(STUDENT_STORAGE_KEY)
        : null;
    const parsedId = rawSaved ? Number.parseInt(rawSaved, 10) : NaN;

    if (Number.isInteger(parsedId) && parsedId > 0) {
      try {
        return await getStudentProfile(parsedId);
      } catch (error) {
        if (!(error instanceof ApiClientError && error.status === 404)) {
          throw error;
        }
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(STUDENT_STORAGE_KEY);
        }
      }
    }

    const created = await createStudentProfile(DEFAULT_SYNTHETIC_STUDENT);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STUDENT_STORAGE_KEY, String(created.id));
    }
    return created;
  })();

  try {
    return await activeBootstrapPromise;
  } finally {
    activeBootstrapPromise = null;
  }
}

export function StudentSessionProvider({ children }: { children: ReactNode }) {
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

  const setLocationType = useCallback((loc: LocationType) => {
    setLocationTypeState(loc);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LOCATION_STORAGE_KEY, loc);
    }
  }, []);

  const refreshWorkspaceData = useCallback(
    async (
      targetStudent?: StudentProfile,
      locOverride?: LocationType
    ): Promise<void> => {
      const profile = targetStudent ?? student;
      if (!profile) return;

      const effectiveLocation = locOverride ?? locationType;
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
    [student, locationType]
  );

  const bootstrap = useCallback(async () => {
    setInitializing(true);
    setSessionError(null);
    let savedLoc: LocationType = "Urban";
    if (typeof window !== "undefined") {
      const rawLoc = window.localStorage.getItem(LOCATION_STORAGE_KEY);
      if (rawLoc === "Rural" || rawLoc === "Urban") {
        savedLoc = rawLoc;
        setLocationTypeState(rawLoc);
      }
    }

    try {
      const resolved = await resolveOrBootstrapStudent();
      setStudent(resolved);
      await refreshWorkspaceData(resolved, savedLoc);
    } catch (error) {
      setSessionError(getErrorMessage(error));
    } finally {
      setInitializing(false);
    }
  }, [refreshWorkspaceData]);

  useEffect(() => {
    let active = true;
    async function initOnMount() {
      let savedLoc: LocationType = "Urban";
      if (typeof window !== "undefined") {
        const rawLoc = window.localStorage.getItem(LOCATION_STORAGE_KEY);
        if (rawLoc === "Rural" || rawLoc === "Urban") {
          savedLoc = rawLoc;
        }
      }
      try {
        const resolved = await resolveOrBootstrapStudent();
        if (!active) return;
        setLocationTypeState(savedLoc);
        setStudent(resolved);
        const [healthRes, docsRes, appsRes, eligRes] = await Promise.all([
          getStudentHealthReport(resolved.id),
          listStudentDocuments(resolved.id),
          listApplications({ student_id: resolved.id, limit: 50, offset: 0 }),
          evaluateEligibility({
            student_profile: {
              state: resolved.state,
              category: resolved.category,
              annual_family_income: resolved.annual_family_income,
              location_type: savedLoc,
              course: resolved.course,
              education_level: "Post-Matric",
              current_year: resolved.current_year,
              admission_type: "Convener",
            },
          }),
        ]);
        if (!active) return;
        setHealthReport(healthRes);
        setDocuments(docsRes);
        setApplications(appsRes.items);
        setEligibility(eligRes);
      } catch (error) {
        if (active) {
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
  }, []);

  const saveStudentProfile = useCallback(
    async (patch: StudentProfileUpdate): Promise<StudentProfile> => {
      if (!student) {
        throw new ApiClientError("No active student session initialized.");
      }
      const updated = await updateStudentProfile(student.id, patch);
      setStudent(updated);
      await refreshWorkspaceData(updated);
      return updated;
    },
    [student, refreshWorkspaceData]
  );

  const createNewDemoStudent = useCallback(
    async (
      override?: Partial<StudentProfileCreate>
    ): Promise<StudentProfile> => {
      setSessionError(null);
      const created = await createStudentProfile({
        ...DEFAULT_SYNTHETIC_STUDENT,
        ...override,
      });
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STUDENT_STORAGE_KEY, String(created.id));
      }
      setStudent(created);
      await refreshWorkspaceData(created);
      return created;
    },
    [refreshWorkspaceData]
  );

  return (
    <StudentSessionContext.Provider
      value={{
        student,
        studentId: student?.id ?? null,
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
        retrySession: bootstrap,
        refreshWorkspaceData: (target) => refreshWorkspaceData(target),
        saveStudentProfile,
        createNewDemoStudent,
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
