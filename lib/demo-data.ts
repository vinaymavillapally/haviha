import type {
  AgentActivityItem,
  CriticalIssue,
  DocumentCheckRecord,
  PromptChipResponse,
  RescueScenario,
  ScholarshipApplication,
  ScholarshipOpportunity,
} from "@/lib/types";

/**
 * SYNTHETIC DEMONSTRATION DATASET
 * ---------------------------------------------------------------------------
 * All records below are clearly labelled synthetic demonstration data for the
 * frontend prototype. Official eligibility criteria, document validation rules,
 * and Gemini Vision / Gemini outputs will be supplied by the Python FastAPI
 * backend in the next phase.
 */

export const DEMO_STUDENT_CONTEXT = {
  firstName: "Ananya",
  regionLabel: "Telangana · Synthetic Demo Profile",
  academicContext: "Undergraduate (Engineering) · Demonstration Case",
};

export const DEMO_READINESS = {
  score: 74,
  label: "Partially Protected",
  summary:
    "2 critical document and application blockers need attention before portal submission.",
  pillars: [
    {
      label: "Document Integrity",
      percent: 67,
      detail: "4 of 6 core documents aligned (Demo check)",
      tone: "terracotta" as const,
    },
    {
      label: "Eligibility Fit",
      percent: 90,
      detail: "Sample profile matched to 4 schemes (Demo)",
      tone: "cobalt" as const,
    },
    {
      label: "Application Stage",
      percent: 65,
      detail: "1 rescue draft ready, 1 pending verification",
      tone: "ink" as const,
    },
  ],
  ruleSourceNote: "Presentation-only score from synthetic check outputs",
  aiNextStep:
    "Resolve the Aadhaar–SSC name discrepancy and upload the college fee receipt before locking your submission.",
};

export const DEMO_DOCUMENTS: DocumentCheckRecord[] = [
  {
    id: "aadhaar",
    name: "Aadhaar Card",
    shortName: "Aadhaar",
    status: "mismatch",
    fileName: "ananya_aadhaar_demo.pdf",
    deterministicCheck:
      "Name string differs from SSC Memo ('Kotha Ananya' vs. 'K. Ananya' in demo fields).",
    aiExplanation:
      "Demographic mismatches between Aadhaar and SSC records commonly trigger automated portal holds during eKYC verification.",
    recommendedAction:
      "Verify spelling against your SSC Memo and prepare supporting college bonafide / Aadhaar update receipt if required.",
    extractedFields: [
      {
        label: "Applicant Name",
        value: "Kotha Ananya",
        matchesReference: false,
        note: "Differs from SSC Memo ('K. Ananya')",
      },
      { label: "Date of Birth", value: "14 Aug 2006", matchesReference: true },
      { label: "Aadhaar Reference", value: "XXXX-XXXX-4829 (Masked Demo)", matchesReference: true },
      { label: "State", value: "Telangana", matchesReference: true },
    ],
  },
  {
    id: "ssc_memo",
    name: "SSC Marks Memo",
    shortName: "SSC Memo",
    status: "verified",
    fileName: "ssc_memo_demo.pdf",
    deterministicCheck:
      "All synthetic reference fields present and readable; used as baseline student identity record.",
    aiExplanation:
      "SSC Memo serves as the primary academic name and date-of-birth baseline across state scholarship verifications.",
    recommendedAction: "No action needed on this document.",
    extractedFields: [
      { label: "Candidate Name", value: "K. Ananya", matchesReference: true },
      { label: "Father's Name", value: "K. Srinivas Rao", matchesReference: true },
      { label: "Date of Birth", value: "14 Aug 2006", matchesReference: true },
      { label: "Board", value: "BSE Telangana (Demo)", matchesReference: true },
    ],
  },
  {
    id: "income_certificate",
    name: "Income Certificate",
    shortName: "Income Cert",
    status: "verified",
    fileName: "income_cert_meeseva_demo.pdf",
    deterministicCheck:
      "Required holder name and reference number fields detected in synthetic upload.",
    aiExplanation:
      "Confirm on the official MeeSeva / TS ePASS portal that your certificate satisfies the active academic year's official rules.",
    recommendedAction: "Keep original MeeSeva copy ready for college verification.",
    extractedFields: [
      { label: "Certificate ID", value: "INC-TS-DEMO-09241", matchesReference: true },
      { label: "Issued Authority", value: "Tahsildar Office (Demo)", matchesReference: true },
      { label: "Applicant / Parent", value: "K. Srinivas Rao", matchesReference: true },
      { label: "Declared Bracket", value: "Demo Placeholder", matchesReference: true },
    ],
  },
  {
    id: "caste_certificate",
    name: "Caste / Community Certificate",
    shortName: "Caste Cert",
    status: "verified",
    fileName: "caste_cert_meeseva_demo.pdf",
    deterministicCheck:
      "Category field and issuing reference number match synthetic student profile.",
    aiExplanation:
      "Document structure appears complete in this demonstration check; verify official acceptance on your target portal.",
    recommendedAction: "No immediate correction detected.",
    extractedFields: [
      { label: "Certificate ID", value: "CGC-TS-DEMO-77120", matchesReference: true },
      { label: "Holder Name", value: "K. Ananya", matchesReference: true },
      { label: "Parent Name", value: "K. Srinivas Rao", matchesReference: true },
      { label: "Issuing State", value: "Telangana", matchesReference: true },
    ],
  },
  {
    id: "bank_passbook",
    name: "Bank Passbook (Student Account)",
    shortName: "Bank Passbook",
    status: "verified",
    fileName: "sbi_passbook_front_demo.jpg",
    deterministicCheck:
      "IFSC format, account number, and holder name fields present in demo passbook.",
    aiExplanation:
      "Ensure the account is active and Aadhaar-linked as required by the scholarship portal you apply to.",
    recommendedAction: "Confirm account seeding status at your bank branch if unsure.",
    extractedFields: [
      { label: "Account Holder", value: "K. Ananya", matchesReference: true },
      { label: "Account Number", value: "XXXXXX7391 (Masked Demo)", matchesReference: true },
      { label: "IFSC Code", value: "SBIN000DEMO", matchesReference: true },
      { label: "Branch", value: "Hyderabad (Demo)", matchesReference: true },
    ],
  },
  {
    id: "fee_receipt",
    name: "College Fee Receipt / Bonafide",
    shortName: "Fee Receipt",
    status: "missing",
    fileName: null,
    deterministicCheck: "Document missing from student vault (0 files attached).",
    aiExplanation:
      "Tuition reimbursement and college-level verification steps typically depend on an institutional fee receipt or bonafide certificate.",
    recommendedAction:
      "Obtain the current academic year receipt from your college accounts office and upload it for verification.",
    extractedFields: [],
  },
];

export const DEMO_CRITICAL_ISSUES: CriticalIssue[] = [
  {
    id: "issue-name-mismatch",
    title: "Name discrepancy between Aadhaar & SSC Memo",
    severity: "critical",
    sourceLabel: "Cross-Document Check (Demo)",
    deterministicFinding:
      "Aadhaar ('Kotha Ananya') does not exactly match SSC Memo ('K. Ananya').",
    aiGuidance:
      "Automated eKYC checks often reject initialled vs. expanded surname formats. Review your portal instructions or attach a college bonafide / grievance note.",
    actionLabel: "Inspect in Documents",
    actionHref: "/documents?doc=aadhaar",
    slashTag: "/aadhaar-ssc-mismatch",
  },
  {
    id: "issue-fee-receipt",
    title: "College Fee Receipt not yet uploaded",
    severity: "critical",
    sourceLabel: "Document Completeness (Demo)",
    deterministicFinding:
      "Fee Receipt slot is empty (5 of 6 core documents present).",
    aiGuidance:
      "Uploading the current term fee receipt lets HAVIHA check institutional details before your College Nodal Officer reviews the file.",
    actionLabel: "Upload Fee Receipt",
    actionHref: "/documents?doc=fee_receipt",
    slashTag: "/missing-fee-receipt",
  },
  {
    id: "issue-rescue-hold",
    title: "Sample application flagged for grievance clarification",
    severity: "warning",
    sourceLabel: "Tracker Hold (Demo)",
    deterministicFinding:
      "Demo National Merit entry shows status: 'Verification Hold — Name Clarification'.",
    aiGuidance:
      "A bilingual (English / తెలుగు) clarification draft is ready in Rescue Assistant for submission to your College Nodal Officer.",
    actionLabel: "Open Rescue Assistant",
    actionHref: "/rescue",
    slashTag: "/rescue-clarification",
  },
];

export const DEMO_AGENT_ACTIVITY: AgentActivityItem[] = [
  {
    id: "act-1",
    verb: "Checked",
    timestampLabel: "Demo Run · Step 1",
    title: "Scanned 6 core scholarship document slots",
    detail:
      "Verified presence of Aadhaar, SSC Memo, Income Certificate, Caste Certificate, and Bank Passbook; flagged Fee Receipt as missing.",
    layerTag: "Validation Rule (Demo)",
    slashTag: "/missing-fee-receipt",
  },
  {
    id: "act-2",
    verb: "Detected",
    timestampLabel: "Demo Run · Step 2",
    title: "Aadhaar vs. SSC Memo surname format mismatch",
    detail:
      "Exact string comparison identified 'Kotha Ananya' vs. 'K. Ananya'. Highlighted as a potential eKYC blocker.",
    layerTag: "Validation Rule (Demo)",
    slashTag: "/aadhaar-ssc-mismatch",
  },
  {
    id: "act-3",
    verb: "Prepared",
    timestampLabel: "Demo Run · Step 3",
    title: "Drafted bilingual grievance letter template (English / తెలుగు)",
    detail:
      "Pre-populated an appeal letter referencing the name clarification issue for review in Rescue Assistant.",
    layerTag: "AI Guidance (Demo)",
    slashTag: "/rescue-clarification",
  },
  {
    id: "act-4",
    verb: "Recommended",
    timestampLabel: "Demo Run · Step 4",
    title: "Surfaced 2 alternative scholarship options alongside state scheme",
    detail:
      "Grouped non-conflicting foundation and central merit options in Eligibility & Alternatives for backup coverage.",
    layerTag: "AI Guidance (Demo)",
    slashTag: "/alternative-schemes",
  },
];

export const DEMO_APPLICATIONS: ScholarshipApplication[] = [
  {
    id: "app-epass",
    schemeName: "Telangana Post-Matric Scholarship (ePASS Demo)",
    portalContext: "State Portal · RTF / MTF Context",
    stage: "Verification Pending",
    stageIndex: 3,
    currentOwner: "College Nodal Verification (Demo)",
    statusNote: "Waiting on Fee Receipt upload & college verification step.",
    demoWindowLabel: "Demo Window · Check official ePASS circular",
    hasBlocker: true,
    href: "/documents?doc=fee_receipt",
  },
  {
    id: "app-nsp",
    schemeName: "Central Sector Merit Scheme (NSP Demo)",
    portalContext: "National Scholarship Portal Context",
    stage: "Rescue Needed",
    stageIndex: 4,
    currentOwner: "Clarification Requested (Demo)",
    statusNote: "Flagged for Aadhaar–SSC name format clarification.",
    demoWindowLabel: "Demo Window · Check official NSP timeline",
    hasBlocker: true,
    href: "/rescue",
  },
  {
    id: "app-aicte",
    schemeName: "AICTE Technical Student Support (Demo)",
    portalContext: "Central Technical Scheme Context",
    stage: "Submitted",
    stageIndex: 2,
    currentOwner: "Institute Verification Queue (Demo)",
    statusNote: "Initial demonstration submission recorded.",
    demoWindowLabel: "Demo Window · Verify official portal status",
    hasBlocker: false,
    href: "/tracker",
  },
];

export const DEMO_OPPORTUNITIES: ScholarshipOpportunity[] = [
  {
    id: "opp-epass-pm",
    name: "Telangana Post-Matric Scholarship (ePASS Context)",
    kind: "Primary Match",
    providerContext: "Telangana Welfare Departments (Demo Entry)",
    demoTags: {
      domicile: "Telangana",
      categories: ["BC", "SC", "ST", "EBC", "Minority"],
      courseLevels: ["Undergraduate", "Diploma", "Postgraduate"],
      incomeScope: "Subject to official state income ceiling",
    },
    ruleMatchSummary: [
      "Telangana domicile context matched (Demo)",
      "Core MeeSeva caste & income slots present (Demo)",
      "Pending: Fee Receipt & Aadhaar–SSC alignment",
    ],
    aiRecommendation:
      "Primary state coverage path. Resolve the Aadhaar initial mismatch and attach your Fee Receipt before college verification locks.",
    verifyPortalNote:
      "Synthetic demo entry — confirm exact income limits, eligible colleges, and dates on telanganaepass.cgg.gov.in.",
  },
  {
    id: "opp-nsp-csss",
    name: "Central Sector Scheme of Scholarships (NSP Context)",
    kind: "Primary Match",
    providerContext: "Ministry of Education / NSP (Demo Entry)",
    demoTags: {
      domicile: "All India",
      categories: ["All Categories"],
      courseLevels: ["Undergraduate", "Postgraduate"],
      incomeScope: "Subject to official central income criteria",
    },
    ruleMatchSummary: [
      "Undergraduate degree enrollment matched (Demo)",
      "SSC & Bank Passbook slots verified (Demo)",
    ],
    aiRecommendation:
      "Strong central merit track. Check stackability rules with state schemes on official guidelines before final locking.",
    verifyPortalNote:
      "Synthetic demo entry — confirm Class 12 percentile cutoffs and official timelines on scholarships.gov.in.",
  },
  {
    id: "opp-aicte-pragati",
    name: "AICTE Pragati / Technical Merit Track (Context)",
    kind: "Alternative Scheme",
    providerContext: "AICTE Approved Institutions (Demo Entry)",
    demoTags: {
      domicile: "All India",
      categories: ["All Categories"],
      courseLevels: ["Undergraduate", "Diploma"],
      incomeScope: "Subject to AICTE official scheme rules",
    },
    ruleMatchSummary: [
      "Technical degree / diploma course matched (Demo)",
      "Alternative track if state quota is delayed or capped",
    ],
    aiRecommendation:
      "Recommended by Alternative Finder as a technical-education pathway if you meet AICTE institutional & family-count norms.",
    verifyPortalNote:
      "Synthetic demo entry — verify institution AICTE approval and official guidelines on NSP / AICTE portal.",
  },
  {
    id: "opp-foundation-merit",
    name: "Corporate & Foundation Merit Grant (e.g., Vidyasaarathi / Foundation Demo)",
    kind: "Alternative Scheme",
    providerContext: "Non-Government Scholarship Trusts (Demo Entry)",
    demoTags: {
      domicile: "All India",
      categories: ["All Categories"],
      courseLevels: ["Undergraduate", "Diploma", "Postgraduate"],
      incomeScope: "Varies by sponsor trust",
    },
    ruleMatchSummary: [
      "Available as backup when government schemes are in review",
      "Uses same core SSC, Income & Fee Receipt documents",
    ],
    aiRecommendation:
      "Useful safety net when state/central disbursement is delayed or if a technical eligibility condition blocks a primary portal.",
    verifyPortalNote:
      "Synthetic demo entry — verify active sponsor cycles and official terms directly on the respective foundation portal.",
  },
];

export const DEMO_RESCUE_SCENARIOS: RescueScenario[] = [
  {
    id: "rescue-name-mismatch",
    applicationName: "Central Sector Merit Scheme (NSP Demo)",
    portalRemark: "Verification Hold: Name mismatch between Aadhaar & SSC Memo",
    plainLanguageCause:
      "Your SSC Memo lists 'K. Ananya' (initialled surname) while your Aadhaar lists 'Kotha Ananya' (expanded surname). Automated verification flags this as two different identity strings unless clarified.",
    requiredProof: [
      "SSC Marks Memo copy",
      "Aadhaar Card copy (or update acknowledgement receipt)",
      "College Bonafide Certificate confirming both names refer to the same student",
    ],
    submissionOffice: "College Nodal Officer / Scholarship Helpdesk (Demo Route)",
    englishLetter: `To,
The Principal / Scholarship Nodal Officer,
[College Name — Demo Placeholder],
Hyderabad, Telangana.

Subject: Request for verification support and clarification regarding Aadhaar–SSC name format mismatch (Application ID: DEMO-TS-2026-4812)

Respected Sir/Madam,

I am K. Ananya, a student of [Course & Year — Demo] bearing Roll Number [Roll No. — Demo]. My scholarship application (ID: DEMO-TS-2026-4812) has been placed on verification hold due to a name format difference between my SSC Marks Memo ("K. Ananya") and my Aadhaar record ("Kotha Ananya").

Both names belong to me, with "K." standing for my family surname "Kotha", as confirmed by my parent's name ("K. Srinivas Rao") and date of birth across both records.

I have enclosed copies of my SSC Memo, Aadhaar Card, and supporting college documents. I kindly request you to verify my identity at the institutional level and forward the clarification to the concerned scholarship authority so my application can proceed.

Thanking you,

Yours faithfully,
K. Ananya
Contact: [Student Phone — Demo]
Enclosures: SSC Memo, Aadhaar Card, Fee Receipt`,
    teluguLetter: `గౌరవనీయులైన ప్రిన్సిపాల్ / స్కాలర్‌షిప్ నోడల్ అధికారి గారికి,
[కళాశాల పేరు — డెమో నమూనా],
హైదరాబాద్, తెలంగాణ.

విషయం: ఆధార్ మరియు SSC మెమో మధ్య పేరు వ్యత్యాసంపై స్పష్టత మరియు ధృవీకరణ అభ్యర్థన (అప్లికేషన్ ID: DEMO-TS-2026-4812)

అయ్యా/అమ్మా,

నేను [కోర్సు మరియు సంవత్సరం — డెమో] విద్యార్థిని K. అనన్యను (రోల్ నం: [డెమో నంబర్]). నా స్కాలర్‌షిప్ దరఖాస్తు (ID: DEMO-TS-2026-4812) నా SSC మెమోలోని పేరు ("K. Ananya") మరియు ఆధార్ కార్డులోని పేరు ("Kotha Ananya") మధ్య ఉన్న స్వల్ప వ్యత్యాసం కారణంగా ధృవీకరణ పెండింగ్‌లో ఉంచబడింది.

ఈ రెండు పేర్లు నావేనని, "K." అనేది మా ఇంటిపేరు "Kotha" కు సంక్షిప్త రూపమని నా తండ్రి గారి పేరు ("K. Srinivas Rao") మరియు పుట్టిన తేదీ ఆధారంగా నిర్ధారించబడింది.

ఇందుకు సంబంధించిన SSC మెమో, ఆధార్ కార్డు మరియు కళాశాల ఫీజు రసీదు నకళ్లను జతపరుస్తున్నాను. దయచేసి కళాశాల స్థాయిలో నా వివరాలను ధృవీకరించి, సంబంధిత స్కాలర్‌షిప్ విభాగానికి సిఫార్సు చేయవలసిందిగా కోరుతున్నాను.

ధన్యవాదములతో,

మీ విధేయురాలు,
K. అనన్య
ఫోన్ నం: [విద్యార్థి ఫోన్ — డెమో]
జతపరిచినవి: SSC మెమో, ఆధార్ కార్డు, ఫీజు రసీదు`,
  },
  {
    id: "rescue-fee-receipt",
    applicationName: "Telangana Post-Matric Scholarship (ePASS Demo)",
    portalRemark: "Pending at College Verification: Missing Fee Receipt / Bonafide",
    plainLanguageCause:
      "The institutional fee receipt or current-year bonafide document is missing from the submitted dossier, preventing the college nodal officer from confirming active enrollment.",
    requiredProof: [
      "Current Academic Year Fee Receipt (with college seal)",
      "Bonafide / Study Certificate for the active term",
    ],
    submissionOffice: "College Accounts & Scholarship Cell (Demo Route)",
    englishLetter: `To,
The Scholarship Nodal Officer,
[College Name — Demo Placeholder],
Telangana.

Subject: Submission of missing Fee Receipt / Bonafide for scholarship verification (Application ID: DEMO-EPASS-2026-1190)

Respected Sir/Madam,

I am submitting this request regarding my scholarship application (ID: DEMO-EPASS-2026-1190), which is pending institutional verification due to a missing current-year Fee Receipt.

I have now obtained and attached the official Fee Receipt / Bonafide Certificate issued by the college office for the current academic year. Kindly update the verification record at your end and forward my application for further processing.

Thanking you,

Yours sincerely,
K. Ananya
Enclosures: College Fee Receipt, Bonafide Certificate`,
    teluguLetter: `గౌరవనీయులైన స్కాలర్‌షిప్ నోడల్ అధికారి గారికి,
[కళాశాల పేరు — డెమో నమూనా],
తెలంగాణ.

విషయం: స్కాలర్‌షిప్ ధృవీకరణ కోసం ఫీజు రసీదు / బోనఫైడ్ సమర్పణ (అప్లికేషన్ ID: DEMO-EPASS-2026-1190)

అయ్యా/అమ్మా,

నా స్కాలర్‌షిప్ దరఖాస్తు (ID: DEMO-EPASS-2026-1190) ప్రస్తుత విద్యా సంవత్సరం ఫీజు రసీదు లేకపోవడం వల్ల కళాశాల ధృవీకరణ దశలో పెండింగ్‌లో ఉంది.

నేను ఇప్పుడు కళాశాల కార్యాలయం నుండి పొందిన అధికారిక ఫీజు రసీదు మరియు బోనఫైడ్ సర్టిఫికేట్ నకళ్లను జతపరుస్తున్నాను. దయచేసి నా దరఖాస్తును ధృవీకరించి తదుపరి దశకు పంపవలసిందిగా కోరుతున్నాను.

ధన్యవాదములతో,

మీ విధేయురాలు,
K. అనన్య
జతపరిచినవి: కళాశాల ఫీజు రసీదు, బోనఫైడ్ సర్టిఫికేట్`,
  },
];

export const DEMO_PROMPT_RESPONSES: PromptChipResponse[] = [
  {
    chip: "/aadhaar-ssc-mismatch",
    label: "Explain Aadhaar vs. SSC mismatch",
    sourceType: "Deterministic Check + Demo AI Guidance",
    summary:
      "Validation detected 'Kotha Ananya' on Aadhaar vs. 'K. Ananya' on SSC Memo. Portals that run strict string matching often hold applications at verification until a college bonafide or Aadhaar alignment is provided.",
    nextStep:
      "Inspect the side-by-side extracted fields in Documents & Health, or open the pre-drafted clarification letter in Rescue Assistant.",
    href: "/documents?doc=aadhaar",
    hrefLabel: "Inspect Aadhaar Mismatch",
  },
  {
    chip: "/missing-fee-receipt",
    label: "What does missing Fee Receipt block?",
    sourceType: "Deterministic Check + Demo AI Guidance",
    summary:
      "No Fee Receipt is attached in the 6-document vault. Institutional fee receipts confirm current-year enrollment and tuition details during college nodal verification.",
    nextStep:
      "Upload your current-year receipt in Documents & Health to clear the completeness blocker.",
    href: "/documents?doc=fee_receipt",
    hrefLabel: "Go to Fee Receipt Slot",
  },
  {
    chip: "/rescue-clarification",
    label: "How does Rescue Assistant help?",
    sourceType: "Deterministic Check + Demo AI Guidance",
    summary:
      "Rescue Assistant translates portal hold remarks into plain language, lists exact supporting proofs from your 6 documents, and prepares a formal appeal letter in English or Telugu.",
    nextStep:
      "Review and copy the bilingual letter for your College Nodal Officer in Rescue Assistant.",
    href: "/rescue",
    hrefLabel: "Open Rescue Assistant",
  },
  {
    chip: "/alternative-schemes",
    label: "Show backup scholarship alternatives",
    sourceType: "Deterministic Check + Demo AI Guidance",
    summary:
      "Alongside state post-matric coverage, the Alternative Finder surfaces technical-education and non-government foundation grants that reuse your existing SSC, income, and fee documents.",
    nextStep:
      "Filter by your course level and category in Eligibility & Alternatives and verify official portal criteria.",
    href: "/eligibility?tab=alternatives",
    hrefLabel: "Open Alternative Finder",
  },
];
