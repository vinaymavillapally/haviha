export type VerificationStatus = "verified" | "mismatch" | "missing" | "pending";

export type IssueSeverity = "critical" | "warning";

export type ApplicationStage =
  | "Draft"
  | "Docs Verified"
  | "Submitted"
  | "Verification Pending"
  | "Rescue Needed";

export type CoreDocumentId =
  | "aadhaar"
  | "income_certificate"
  | "caste_certificate"
  | "ssc_memo"
  | "bank_passbook"
  | "fee_receipt";

export interface ExtractedField {
  label: string;
  value: string;
  matchesReference: boolean;
  note?: string;
}

export interface DocumentCheckRecord {
  id: CoreDocumentId;
  name: string;
  shortName: string;
  status: VerificationStatus;
  fileName: string | null;
  /** Deterministic summary shaped for the future Python validation engine */
  deterministicCheck: string;
  /** Separate AI explanation shaped for future Gemini Vision + Gemini summary */
  aiExplanation: string;
  recommendedAction: string;
  extractedFields: ExtractedField[];
}

export interface CriticalIssue {
  id: string;
  title: string;
  severity: IssueSeverity;
  sourceLabel: string;
  /** Rule/validation finding kept strictly separate from AI prose */
  deterministicFinding: string;
  /** Pre-generated synthetic AI guidance (pending FastAPI + Gemini integration) */
  aiGuidance: string;
  actionLabel: string;
  actionHref: string;
  slashTag: string;
}

export type ActivityVerb = "Checked" | "Detected" | "Recommended" | "Prepared";

export interface AgentActivityItem {
  id: string;
  verb: ActivityVerb;
  timestampLabel: string;
  title: string;
  detail: string;
  layerTag: "Validation Rule (Demo)" | "AI Guidance (Demo)";
  slashTag?: string;
}

export interface ScholarshipApplication {
  id: string;
  schemeName: string;
  portalContext: string;
  stage: ApplicationStage;
  stageIndex: number; // 0..4 for presentation-only stepper
  currentOwner: string;
  statusNote: string;
  demoWindowLabel: string;
  hasBlocker: boolean;
  href: string;
}

export interface ScholarshipOpportunity {
  id: string;
  name: string;
  kind: "Primary Match" | "Alternative Scheme";
  providerContext: string;
  /** Profile tags used solely for client-side presentation filtering */
  demoTags: {
    domicile: "Telangana" | "All India";
    categories: string[];
    courseLevels: string[];
    incomeScope: string;
  };
  /** Structured rule match summary (mirrors future Python rule engine output) */
  ruleMatchSummary: string[];
  /** Separate AI note explaining fit or alternative strategy */
  aiRecommendation: string;
  verifyPortalNote: string;
}

export interface RescueScenario {
  id: string;
  applicationName: string;
  portalRemark: string;
  plainLanguageCause: string;
  requiredProof: string[];
  submissionOffice: string;
  englishLetter: string;
  teluguLetter: string;
}

export interface PromptChipResponse {
  chip: string;
  label: string;
  sourceType: "Deterministic Check + Demo AI Guidance";
  summary: string;
  nextStep: string;
  href: string;
  hrefLabel: string;
}
