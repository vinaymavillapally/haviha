/** Exact TypeScript contracts mirroring HAVIHA FastAPI Pydantic v2 schemas. */

export type BackendDocumentType =
  | "Aadhaar"
  | "Income certificate"
  | "Caste certificate"
  | "SSC memo"
  | "Bank passbook"
  | "Fee receipt";

export const BACKEND_DOCUMENT_TYPES: readonly BackendDocumentType[] = [
  "Aadhaar",
  "Income certificate",
  "Caste certificate",
  "SSC memo",
  "Bank passbook",
  "Fee receipt",
] as const;

export type BackendDocumentStatus =
  | "Pending"
  | "Verified"
  | "Mismatch"
  | "Missing"
  | "Missing information"
  | "Needs action"
  | "Needs review";

export type BackendApplicationStatus =
  | "Submitted"
  | "Institute verification"
  | "Department verification"
  | "Approved"
  | "Disbursed"
  | "Rejected";

export interface StudentProfile {
  id: number;
  user_id?: number | null;
  full_name: string;
  state: string | null;
  district: string | null;
  category: string | null;
  annual_family_income: number | null;
  course: string | null;
  current_year: number | null;
  institution_name: string | null;
  profile_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  user: AuthUser;
  student: StudentProfile;
  csrf_token: string;
}

export interface LogoutResponse {
  authenticated: boolean;
  message: string;
}

export interface AuthRegisterRequest {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
}

export interface AuthLoginRequest {
  email: string;
  password: string;
}

export interface StudentProfileCreate {
  full_name: string;
  state: string;
  district: string;
  category: string;
  annual_family_income: number;
  course: string;
  current_year: number;
  institution_name: string;
}

export type StudentProfileUpdate = Partial<StudentProfileCreate>;

export interface ScholarshipCriterionRead {
  id: number;
  scholarship_id: number;
  category: string;
  region_type: string;
  education_level: string;
  course_scope: string;
  income_limit: number | null;
  income_limit_operator: string;
  is_verified: boolean;
  notes: string | null;
}

export interface ScholarshipRead {
  id: number;
  name: string;
  provider: string;
  description: string;
  state: string;
  category: string;
  course: string;
  income_limit: number | null;
  academic_year: string | null;
  application_open_date: string | null;
  application_deadline: string | null;
  application_status: "open" | "closed" | "requires_confirmation";
  official_url: string | null;
  source_url: string | null;
  source_title: string | null;
  verified_at: string | null;
  verification_status:
    | "verified"
    | "partially_verified"
    | "needs_confirmation"
    | "unverified";
  eligibility_notes: string | null;
  exclusion_notes: string | null;
  eligible_regions: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  criteria: ScholarshipCriterionRead[];
}

export interface ScholarshipListResponse {
  items: ScholarshipRead[];
  total: number;
  limit: number;
  offset: number;
}

export type DiscoveryStatus =
  | "Eligible"
  | "Potentially Eligible"
  | "Not Eligible"
  | "Information Missing"
  | "Deadline Passed";

export type ScholarshipSortBy = "relevance" | "deadline";

export interface ScholarshipDiscoverySummary {
  total_available: number;
  eligible_count: number;
  potential_matches_count: number;
  closing_soon_count: number;
  information_missing_count: number;
  profile_completed: boolean;
}

export interface ScholarshipDiscoveryAvailableFilters {
  education_levels: string[];
  categories: string[];
  states: string[];
  scholarship_types: string[];
  application_statuses: string[];
}

export interface ScholarshipDiscoveryItem {
  scholarship: ScholarshipRead;
  scholarship_type: string;
  education_levels: string[];
  benefits_summary: string;
  verified_amount: string | null;
  days_until_deadline: number | null;
  closing_soon: boolean;
  discovery_status: DiscoveryStatus;
  relevance_rank: number;
  eligibility: SchemeEligibilityResult;
}

export interface ScholarshipDiscoveryResponse {
  summary: ScholarshipDiscoverySummary;
  available_filters: ScholarshipDiscoveryAvailableFilters;
  items: ScholarshipDiscoveryItem[];
}

export interface ScholarshipDocumentRequirement {
  name: string;
  requirement_status: "documented" | "requires_confirmation";
  note: string;
}

export interface ScholarshipDetailAssessmentResponse {
  scholarship: ScholarshipRead;
  scholarship_type: string;
  education_levels: string[];
  benefits_summary: string;
  verified_amount: string | null;
  required_documents: ScholarshipDocumentRequirement[];
  application_instructions: string[];
  days_until_deadline: number | null;
  closing_soon: boolean;
  discovery_status: DiscoveryStatus;
  eligibility: SchemeEligibilityResult;
}

export type LocationType = "Rural" | "Urban";
export type EligibilityDecision = "eligible" | "not_eligible" | "needs_review";

export interface EligibilityStudentInput {
  state?: string | null;
  category?: string | null;
  annual_family_income?: number | null;
  location_type?: LocationType | null;
  course?: string | null;
  education_level?: string | null;
  current_year?: number | null;
  institution_type?: string | null;
  admission_type?: string | null;
  has_disability?: boolean | null;
  disability_percentage?: number | null;
  scholarship_academic_year?: string | null;
  has_foreign_admission?: boolean | null;
  qualifying_exam_percentage?: number | null;
  has_language_or_aptitude_score?: boolean | null;
}

export interface EligibilityEvaluateRequest {
  student_profile: EligibilityStudentInput;
  selected_scholarship_id?: number | null;
}

export interface SchemeEligibilityResult {
  scholarship_id: number;
  scholarship_name: string;
  provider: string;
  overall_status: EligibilityDecision;
  matched_criteria: string[];
  failed_criteria: string[];
  missing_information: string[];
  unverified_criteria: string[];
  explanation: string;
  official_url: string | null;
  source_url: string | null;
  source_title: string | null;
  verification_status: string;
  verified_at: string | null;
  academic_year: string | null;
  application_deadline: string | null;
  application_status: string;
}

export interface EligibilityEvaluateResponse {
  evaluation_date: string;
  selected_scholarship: SchemeEligibilityResult | null;
  eligible_alternatives: SchemeEligibilityResult[];
  review_alternatives: SchemeEligibilityResult[];
  not_eligible_schemes: SchemeEligibilityResult[];
  all_evaluations: SchemeEligibilityResult[];
}

export interface ExtractedFieldValue {
  value: string | number | null;
  confidence: number;
  readable: boolean;
}

export type FindingClassification =
  | "verified"
  | "mismatch"
  | "missing_information"
  | "needs_review";

export interface ValidationCheckItem {
  code: string;
  status: FindingClassification;
  message: string;
}

export interface ValidationFindings {
  classification: FindingClassification;
  summary: string;
  disclaimer: string;
  matched_checks: string[];
  mismatches: string[];
  missing_fields: string[];
  review_flags: string[];
  checks: ValidationCheckItem[];
}

export interface DocumentRead {
  id: number;
  student_id: number;
  document_type: BackendDocumentType;
  file_name: string;
  mime_type: string | null;
  file_size_bytes: number | null;
  verification_status: BackendDocumentStatus;
  verification_notes: string | null;
  extracted_data: Record<string, unknown> | null;
  validation_findings: ValidationFindings | null;
  verified_at: string | null;
  analysis_error: string | null;
  uploaded_at: string;
  updated_at: string;
}

export type HealthStatus = "Healthy" | "Needs Attention" | "Critical";
export type IssueSeverity = "critical" | "high" | "medium" | "low";
export type RequirementStatus = "documented" | "not_applicable" | "unknown";

export interface DocumentSlotHealth {
  document_type: BackendDocumentType;
  requirement_status: RequirementStatus;
  uploaded: boolean;
  document_id: number | null;
  file_name: string | null;
  verification_status: BackendDocumentStatus;
  summary: string | null;
  uploaded_at: string | null;
  verified_at: string | null;
}

export interface DocumentCompletenessSummary {
  total_supported_types: number;
  applicable_core_types: number;
  total_uploaded_records: number;
  uploaded_documents: BackendDocumentType[];
  missing_documents: BackendDocumentType[];
  pending_documents: BackendDocumentType[];
  verified_documents: BackendDocumentType[];
  review_required_documents: BackendDocumentType[];
  mismatch_documents: BackendDocumentType[];
  not_applicable_documents: BackendDocumentType[];
  documents: DocumentSlotHealth[];
}

export interface DocumentRequirementAssessment {
  evaluation_scope: "scheme_scoped" | "general_core_baseline";
  mandatory_requirements_known: boolean;
  documented_mandatory_documents: BackendDocumentType[];
  not_applicable_documents: BackendDocumentType[];
  unknown_requirement_documents: BackendDocumentType[];
  limitations: string[];
}

export interface HealthScoreBreakdown {
  applicable_slots: number;
  base_completeness_score: number;
  mismatch_penalty: number;
  final_score: number;
}

export interface HealthIssue {
  code: string;
  severity: IssueSeverity;
  affected_document: BackendDocumentType | null;
  message: string;
  is_blocking: boolean;
}

export interface CorrectionChecklistItem {
  issue: string;
  severity: IssueSeverity;
  affected_document: BackendDocumentType | null;
  recommended_action: string;
  is_blocking: boolean;
}

export interface ApplicationHealthReportResponse {
  student_id: number;
  student_name: string;
  scholarship_id: number | null;
  scholarship_name: string | null;
  application_id: number | null;
  application_ids: number[];
  document_summary: DocumentCompletenessSummary;
  requirement_assessment: DocumentRequirementAssessment;
  health_score: number;
  health_status: HealthStatus;
  score_explanation: string;
  score_breakdown: HealthScoreBreakdown;
  issues: HealthIssue[];
  correction_checklist: CorrectionChecklistItem[];
  last_evaluated_at: string;
}

export type PreferredLanguage = "English" | "Telugu";
export type GenerationMode = "gemini_grounded" | "deterministic_fallback";
export type LetterType =
  | "institute_verification_follow_up"
  | "department_verification_follow_up"
  | "missing_document_clarification"
  | "incorrect_application_details_correction"
  | "rejection_clarification_request";

export interface RescueAskRequest {
  student_id: number;
  application_id?: number | null;
  question: string;
  preferred_language: PreferredLanguage;
}

export interface RescueAskResponse {
  student_id: number;
  application_id: number | null;
  application_reference: string | null;
  application_status: BackendApplicationStatus | null;
  scholarship_name: string | null;
  preferred_language: PreferredLanguage;
  detected_scenarios: string[];
  reason_verified: boolean;
  explanation: string;
  likely_reason: string;
  recommended_next_steps: string[];
  supporting_evidence: string[];
  possible_explanations: string[];
  uncertainty_disclaimer: string;
  source_references: string[];
  ai_used: boolean;
  generation_mode: GenerationMode;
  fallback_reason: string | null;
}

export interface RescueLetterRequest {
  student_id: number;
  application_id?: number | null;
  letter_type: LetterType;
  preferred_language: PreferredLanguage;
  additional_context?: string | null;
}

export interface RescueLetterResponse {
  student_id: number;
  application_id: number | null;
  application_reference: string | null;
  scholarship_name: string | null;
  letter_type: LetterType;
  preferred_language: PreferredLanguage;
  subject: string;
  salutation: string;
  letter_body: string;
  issue_summary: string;
  requested_action: string;
  supporting_evidence: string[];
  placeholders_notice: string;
  ai_used: boolean;
  generation_mode: GenerationMode;
  fallback_reason: string | null;
}

export interface ApplicationEventRead {
  id: number;
  application_id: number;
  previous_status: BackendApplicationStatus | null;
  new_status: BackendApplicationStatus;
  description: string;
  created_at: string;
}

export interface ApplicationScholarshipSummary {
  id: number;
  name: string;
  provider: string;
  category: string;
  academic_year: string | null;
  application_deadline: string | null;
  application_status: string;
  official_url: string | null;
  verification_status: string;
}

export interface ApplicationDelayIndicator {
  status: "sla_unavailable" | "completed" | "approved" | "rejected";
  is_sla_available: boolean;
  is_delayed: boolean | null;
  elapsed_days_since_submission: number;
  elapsed_days_in_current_stage: number;
  message: string;
}

export interface ApplicationProgressSummary {
  current_stage: BackendApplicationStatus;
  completed_stages: BackendApplicationStatus[];
  remaining_stages: BackendApplicationStatus[];
  pipeline_stages: BackendApplicationStatus[];
  is_terminal: boolean;
  last_updated_at: string;
  delay_indicator: ApplicationDelayIndicator;
  tracking_scope_note: string;
}

export interface ApplicationRead {
  id: number;
  student_id: number;
  scholarship_id: number;
  application_reference: string;
  status: BackendApplicationStatus;
  submitted_at: string;
  updated_at: string;
  latest_update: string;
  scholarship: ApplicationScholarshipSummary;
  progress: ApplicationProgressSummary;
}

export interface ApplicationDetailRead extends ApplicationRead {
  events: ApplicationEventRead[];
}

export interface ApplicationListResponse {
  items: ApplicationRead[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApplicationCreate {
  student_id: number;
  scholarship_id: number;
  application_reference: string;
  status?: BackendApplicationStatus;
  description?: string | null;
}

export interface ApplicationStatusUpdate {
  status: BackendApplicationStatus;
  description?: string | null;
}
