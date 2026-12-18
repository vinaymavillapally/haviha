"""Grounded rejection/delay knowledge base and PII masking for the Rescue Assistant."""

from __future__ import annotations

from dataclasses import dataclass
import re

_AADHAAR_PATTERN = re.compile(r"\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b")
_BANK_ACCT_PATTERN = re.compile(r"\b\d{5,14}(\d{4})\b")

EPASS_WHOAREELIGIBLE_URL = "https://telanganaepass.cgg.gov.in/WhoareEligible.do"
EPASS_COURSES_URL = "https://telanganaepass.cgg.gov.in/CoursesOffered.do"
EPASS_LINKS_URL = "https://telanganaepass.cgg.gov.in/epassonlinelinks.do"


@dataclass(frozen=True)
class RescueScenarioEntry:
    """Grounded guidance entry for a scholarship rejection or delay scenario."""

    scenario_key: str
    title: str
    is_documented_official_rule: bool
    source_reference: str | None
    summary_en: str
    summary_te: str
    steps_en: tuple[str, ...]
    steps_te: tuple[str, ...]


RESCUE_KNOWLEDGE_BASE: dict[str, RescueScenarioEntry] = {
    "income_certificate_mismatch": RescueScenarioEntry(
        scenario_key="income_certificate_mismatch",
        title="Income certificate mismatch",
        is_documented_official_rule=True,
        source_reference=EPASS_WHOAREELIGIBLE_URL,
        summary_en=(
            "Telangana ePASS Post-Matric schemes enforce verified annual family income ceilings "
            "(SC <= Rs. 2,50,000; ST <= Rs. 2,00,000; BC/EBC/Minority Rural <= Rs. 1,50,000 and "
            "Urban <= Rs. 2,00,000; Disabled Welfare <= Rs. 1,00,000). A mismatch between declared "
            "income and your Income Certificate, or exceeding the scheme limit, can block approval."
        ),
        summary_te=(
            "తెలంగాణ ePASS పోస్ట్-మెట్రిక్ పథకాలకు వార్షిక కుటుంబ ఆదాయ పరిమితులు వర్తిస్తాయి "
            "(SC <= రూ. 2,50,000; ST <= రూ. 2,00,000; BC/EBC/మైనారిటీ గ్రామీణ <= రూ. 1,50,000, "
            "పట్టణ <= రూ. 2,00,000; దివ్యాంగుల సంక్షేమం <= రూ. 1,00,000). మీ ఆదాయ ధృవీకరణ పత్రంలోని "
            "వివరాలు నమోదు చేసిన ఆదాయంతో సరిపోలకపోతే దరఖాస్తు ఆలస్యం లేదా తిరస్కరణకు గురికావచ్చు."
        ),
        steps_en=(
            "Check your uploaded Income Certificate amount against your declared student profile income.",
            "If the certificate is outdated or incorrect, obtain an updated MeeSeva Income Certificate and re-upload it.",
            "If your family income exceeds a scheme ceiling, check alternative schemes in Eligibility Evaluation.",
        ),
        steps_te=(
            "మీ ఆదాయ ధృవీకరణ పత్రంలోని మొత్తాన్ని మీ ప్రొఫైల్‌లో నమోదు చేసిన ఆదాయంతో పోల్చి చూడండి.",
            "పత్రం పాతదైనా లేదా తప్పు ఉన్నా మీసేవ ద్వారా కొత్త ఆదాయ ధృవీకరణ పత్రం పొంది మళ్లీ అప్‌లోడ్ చేయండి.",
            "కుటుంబ ఆదాయం పథక పరిమితికి మించి ఉంటే ప్రత్యామ్నాయ పథకాలను అర్హత తనిఖీలో చూడండి.",
        ),
    ),
    "caste_category_mismatch": RescueScenarioEntry(
        scenario_key="caste_category_mismatch",
        title="Caste / category mismatch",
        is_documented_official_rule=True,
        source_reference=EPASS_WHOAREELIGIBLE_URL,
        summary_en=(
            "Welfare scholarship schemes are scoped by social category (SC, ST, BC, EBC, Minority, "
            "or Disabled Welfare). A mismatch between the Caste/Community Certificate and the selected "
            "scheme or profile category prevents eligibility confirmation."
        ),
        summary_te=(
            "సంక్షేమ స్కాలర్‌షిప్ పథకాలు సంబంధిత వర్గం (SC, ST, BC, EBC, మైనారిటీ, దివ్యాంగులు) ఆధారంగా వర్తిస్తాయి. "
            "కుల ధృవీకరణ పత్రం మరియు దరఖాస్తు చేసిన పథకం/ప్రొఫైల్ వర్గం సరిపోలకపోతే ఆమోదం లభించదు."
        ),
        steps_en=(
            "Verify that your Caste Certificate category matches your student profile and target scholarship.",
            "If you applied under the wrong category scheme, check matching schemes using Eligibility Evaluation.",
            "If the certificate itself has an error, request correction through MeeSeva and re-upload it.",
        ),
        steps_te=(
            "మీ కుల ధృవీకరణ పత్రంలోని వర్గం మీ ప్రొఫైల్ మరియు స్కాలర్‌షిప్ పథకంతో సరిపోలుతుందో లేదో తనిఖీ చేయండి.",
            "తప్పు వర్గపు పథకానికి దరఖాస్తు చేసినట్లయితే అర్హత తనిఖీలో సరైన పథకాన్ని పరిశీలించండి.",
            "పత్రంలో పొరపాటు ఉంటే మీసేవలో సవరించుకుని మళ్లీ అప్‌లోడ్ చేయండి.",
        ),
    ),
    "invalid_bank_details": RescueScenarioEntry(
        scenario_key="invalid_bank_details",
        title="Invalid bank details",
        is_documented_official_rule=False,
        source_reference=None,
        summary_en=(
            "An invalid 11-character IFSC format, unclear passbook scan, or bank account holder name "
            "discrepancy can prevent bank verification and delay scholarship disbursement."
        ),
        summary_te=(
            "చెల్లని 11-అక్షరాల IFSC కోడ్, అస్పష్టమైన బ్యాంక్ పాస్‌బుక్ స్కాన్, లేదా ఖాతాదారుని పేరులో తేడా "
            "ఉంటే బ్యాంక్ ధృవీకరణ మరియు నిధుల జమ ఆలస్యమవుతుంది."
        ),
        steps_en=(
            "Check your Bank Passbook front page to confirm the 11-character IFSC code (4 letters, '0', 6 alphanumeric).",
            "Confirm the bank account is in the student's name and active for DBT transfers.",
            "Re-upload a sharp scan or PDF of the Bank Passbook and run verification again.",
        ),
        steps_te=(
            "మీ బ్యాంక్ పాస్‌బుక్ మొదటి పేజీలో 11-అక్షరాల IFSC కోడ్ సరిగ్గా ఉందో లేదో పరిశీలించండి.",
            "బ్యాంక్ ఖాతా విద్యార్థి పేరుపైనే ఉండి యాక్టివ్‌గా ఉందని నిర్ధారించుకోండి.",
            "బ్యాంక్ పాస్‌బుక్ స్పష్టమైన కాపీని మళ్లీ అప్‌లోడ్ చేసి వెరిఫికేషన్ చేయండి.",
        ),
    ),
    "name_mismatch": RescueScenarioEntry(
        scenario_key="name_mismatch",
        title="Student name mismatch across documents",
        is_documented_official_rule=True,
        source_reference=EPASS_WHOAREELIGIBLE_URL,
        summary_en=(
            "Telangana ePASS notes Aadhaar-SSC name matching requirements for fresh registration. "
            "Spelling, initial, or surname differences across Aadhaar, SSC Memo, Caste Certificate, "
            "or Bank Passbook commonly trigger verification holds or rejections."
        ),
        summary_te=(
            "తెలంగాణ ePASS మార్గదర్శకాల ప్రకారం తాజా రిజిస్ట్రేషన్‌కు ఆధార్ మరియు SSC మెమోలోని పేరు సరిపోలాలి. "
            "ఆధార్, SSC మెమో, కుల ధృవీకరణ పత్రం లేదా బ్యాంక్ పాస్‌బుక్‌లో పేరు తేడాలు ఉంటే వెరిఫికేషన్ నిలిచిపోవచ్చు."
        ),
        steps_en=(
            "Compare your full name spelling letter-by-letter across SSC Memo, Aadhaar, Bank Passbook, and certificates.",
            "Update the mismatched document (typically Aadhaar demographic update or bank record) to match your SSC Memo.",
            "Upload the corrected document and run verification again; submit a correction letter if portal data is already locked.",
        ),
        steps_te=(
            "SSC మెమో, ఆధార్, బ్యాంక్ పాస్‌బుక్ మరియు ఇతర పత్రాలలో మీ పేరు అక్షర క్రమాన్ని సరిపోల్చండి.",
            "SSC మెమో ప్రకారం తప్పు ఉన్న పత్రంలో (ఉదాహరణకు ఆధార్ లేదా బ్యాంక్ ఖాతాలో) పేరును సవరించండి.",
            "సవరించిన పత్రాన్ని మళ్లీ అప్‌లోడ్ చేయండి; పోర్టల్ వివరాలు లాక్ అయి ఉంటే సవరణ లేఖ సమర్పించండి.",
        ),
    ),
    "missing_documents": RescueScenarioEntry(
        scenario_key="missing_documents",
        title="Missing or unreadable required documents",
        is_documented_official_rule=False,
        source_reference=None,
        summary_en=(
            "One or more supporting documents are either not uploaded yet or missing legible required fields "
            "(such as institution, amount, or issue date). Specific mandatory lists vary by scholarship and "
            "fresh/renewal status."
        ),
        summary_te=(
            "అవసరమైన సహాయక పత్రాలలో ఒకటి లేదా అంతకంటే ఎక్కువ అప్‌లోడ్ చేయబడలేదు లేదా వాటిలోని వివరాలు స్పష్టంగా లేవు. "
            "ఖచ్చితమైన పత్రాల జాబితా పథకం మరియు ఫ్రెష్/రెన్యూవల్ ఆధారంగా మారవచ్చు."
        ),
        steps_en=(
            "Review your Application Health checklist to see which documents are missing or marked unreadable.",
            "Upload clear JPEG, PNG, or PDF copies for applicable documents.",
            "Confirm on your official scholarship portal whether any scheme-specific document is required.",
        ),
        steps_te=(
            "ఏ పత్రాలు లోపించాయో లేదా అస్పష్టంగా ఉన్నాయో Application Health చెక్‌లిస్ట్‌లో చూడండి.",
            "అవసరమైన పత్రాల స్పష్టమైన JPEG, PNG లేదా PDF కాపీలను అప్‌లోడ్ చేయండి.",
            "మీ పథకానికి అదనపు పత్రాలు అవసరమో లేదో అధికారిక పోర్టల్‌లో నిర్ధారించుకోండి.",
        ),
    ),
    "institution_verification_pending": RescueScenarioEntry(
        scenario_key="institution_verification_pending",
        title="Institution verification pending",
        is_documented_official_rule=False,
        source_reference=EPASS_LINKS_URL,
        summary_en=(
            "Your application is currently awaiting verification or forwarding by your college/institution "
            "nodal officer before it reaches the welfare department. Official SLA timelines for college "
            "forwarding are not published in the HAVIHA database."
        ),
        summary_te=(
            "మీ దరఖాస్తు ప్రస్తుతం మీ కళాశాల నోడల్ అధికారి ధృవీకరణ మరియు తదుపరి విభాగానికి ఫార్వర్డ్ చేయడం కోసం "
            "వేచి ఉంది. కళాశాల స్థాయి ధృవీకరణకు నిర్దిష్ట కాలపరిమితి HAVIHA డేటాబేస్‌లో నమోదు చేయబడలేదు."
        ),
        steps_en=(
            "Contact your college scholarship cell with your application reference number to confirm pending verification.",
            "Ensure hard copies or portal uploads (fee receipt, bonafide, attendance records) have been submitted to your institution.",
            "Generate a polite Institute Verification Follow-Up letter if verification remains pending.",
        ),
        steps_te=(
            "మీ అప్లికేషన్ రిఫరెన్స్ నంబర్‌తో మీ కళాశాల స్కాలర్‌షిప్ విభాగాన్ని సంప్రదించి పెండింగ్ స్థితిని కనుక్కోండి.",
            "ఫీజు రసీదు, బోనఫైడ్ మరియు హాజరు వివరాలు కళాశాలలో సమర్పించబడ్డాయో లేదో నిర్ధారించుకోండి.",
            "ఇంకా పెండింగ్‌లో ఉంటే సంస్థ ధృవీకరణ ఫాలో-అప్ లేఖను రూపొందించి సమర్పించండి.",
        ),
    ),
    "department_verification_pending": RescueScenarioEntry(
        scenario_key="department_verification_pending",
        title="Department verification pending",
        is_documented_official_rule=False,
        source_reference=EPASS_LINKS_URL,
        summary_en=(
            "Your application has reached departmental verification with the concerned Telangana Welfare "
            "Department. Processing queues and internal scrutiny schedules are managed by the department and "
            "are not published with exact turnaround dates in HAVIHA."
        ),
        summary_te=(
            "మీ దరఖాస్తు సంబంధిత తెలంగాణ సంక్షేమ శాఖ వద్ద విభాగీయ పరిశీలన దశలో ఉంది. విభాగ స్థాయి పరిశీలన సమయం "
            "ప్రభుత్వ విభాగం నిర్వహణపై ఆధారపడి ఉంటుంది మరియు ఖచ్చితమైన తేదీలు HAVIHA లో అందుబాటులో లేవు."
        ),
        steps_en=(
            "Confirm through your Application Health report that your uploaded documents contain no mismatches or pending fixes.",
            "Keep your application reference ready and monitor the official Telangana ePASS status portal.",
            "Use the Department Verification Follow-Up letter template to submit a formal inquiry through proper channels.",
        ),
        steps_te=(
            "మీ అప్‌లోడ్ చేసిన పత్రాలలో ఎటువంటి తేడాలు లేవని Application Health రిపోర్ట్ ద్వారా నిర్ధారించుకోండి.",
            "మీ అప్లికేషన్ రిఫరెన్స్ నంబర్‌ను సిద్ధంగా ఉంచుకుని అధికారిక తెలంగాణ ePASS పోర్టల్‌లో స్థితిని గమనించండి.",
            "అవసరమైతే విభాగీయ ధృవీకరణ ఫాలో-అప్ లేఖను రూపొందించి తగిన అధికారుల ద్వారా విచారించండి.",
        ),
    ),
    "attendance_related_rejection": RescueScenarioEntry(
        scenario_key="attendance_related_rejection",
        title="Attendance-related rejection",
        is_documented_official_rule=True,
        source_reference=EPASS_WHOAREELIGIBLE_URL,
        summary_en=(
            "Telangana ePASS guidelines (WhoareEligible.do) document a minimum 75% quarterly attendance "
            "requirement for scholarship continuation/renewal. HAVIHA does not store your live college "
            "attendance percentage, so attendance records must be verified with your institution."
        ),
        summary_te=(
            "తెలంగాణ ePASS మార్గదర్శకాల (WhoareEligible.do) ప్రకారం రెన్యూవల్ అర్హతకు త్రైమాసికంలో కనీసం 75% హాజరు "
            "అవసరం. HAVIHA వద్ద మీ కళాశాల హాజరు శాతం నిల్వ ఉండదు కాబట్టి, హాజరు వివరాలను మీ కళాశాలలో నిర్ధారించుకోవాలి."
        ),
        steps_en=(
            "Request your semester/quarterly attendance report uploaded by your college to the ePASS portal.",
            "Confirm whether any medical exemption or clerical attendance upload error occurred at the institution.",
            "Submit a Rejection Clarification Request to your college/department if attendance was misreported.",
        ),
        steps_te=(
            "మీ కళాశాల ద్వారా ePASS పోర్టల్‌లో నమోదైన త్రైమాసిక హాజరు నివేదికను అడిగి తెలుసుకోండి.",
            "హాజరు నమోదులో పొరపాటు జరిగిందా లేదా వైద్య కారణ మినహాయింపు వర్తిస్తుందా అని కళాశాలలో విచారించండి.",
            "హాజరు వివరాలు తప్పుగా నమోదైనట్లయితే తిరస్కరణ వివరణ లేఖను సమర్పించండి.",
        ),
    ),
    "eligibility_related_rejection": RescueScenarioEntry(
        scenario_key="eligibility_related_rejection",
        title="Eligibility-related rejection",
        is_documented_official_rule=True,
        source_reference=EPASS_WHOAREELIGIBLE_URL,
        summary_en=(
            "Under documented Telangana ePASS rules (WhoareEligible.do & CoursesOffered.do), rejections can "
            "arise from exceeding category income ceilings, admission under management/sponsored/spot quotas, "
            "distance/part-time/online courses, repeating a same-level course, or receiving another scholarship."
        ),
        summary_te=(
            "తెలంగాణ ePASS నియమాల ప్రకారం (WhoareEligible.do & CoursesOffered.do) ఆదాయ పరిమితి మించడం, "
            "మేనేజ్‌మెంట్/స్పాన్సర్డ్/స్పాట్ కోటా ప్రవేశం, దూరవిద్య/పార్ట్-టైమ్/ఆన్‌లైన్ కోర్సులు, అదే స్థాయి కోర్సును "
            "మళ్లీ చదవడం లేదా ఇతర స్కాలర్‌షిప్ పొందడం వల్ల అనర్హత కలగవచ్చు."
        ),
        steps_en=(
            "Review your deterministic eligibility evaluation for failed criteria or category mismatches.",
            "Verify your admission quota (Convener vs Management) and course group against official ePASS norms.",
            "Explore eligible alternative schemes if a primary scheme criterion failed.",
        ),
        steps_te=(
            "మీ అర్హత తనిఖీ ఫలితాలలో విఫలమైన నియమాలు లేదా వర్గపు తేడాలు ఉన్నాయో లేదో చూడండి.",
            "మీ ప్రవేశ కోటా (కన్వీనర్ లేదా మేనేజ్‌మెంట్) మరియు కోర్సు వివరాలను అధికారిక నియమాలతో పోల్చి చూడండి.",
            "ఒక పథకానికి అనర్హత ఉంటే ప్రత్యామ్నాయ పథకాలను పరిశీలించండి.",
        ),
    ),
    "application_rejected": RescueScenarioEntry(
        scenario_key="application_rejected",
        title="Application rejected (reason requires confirmation if unrecorded)",
        is_documented_official_rule=False,
        source_reference=EPASS_LINKS_URL,
        summary_en=(
            "Your application record is marked Rejected, or you are inquiring about a rejection. Unless "
            "specific officer rejection remarks or concrete document/eligibility failures are recorded in "
            "HAVIHA, the exact official rejection ground must be confirmed from the ePASS portal or nodal officer."
        ),
        summary_te=(
            "మీ దరఖాస్తు తిరస్కరించబడినట్లు నమోదు అయింది లేదా మీరు తిరస్కరణ గురించి విచారిస్తున్నారు. HAVIHA లో "
            "అధికారి రిమార్కులు లేదా స్పష్టమైన పత్ర/అర్హత లోపం నమోదు కాకపోతే, ఖచ్చితమైన కారణాన్ని ePASS పోర్టల్ లేదా "
            "నోడల్ అధికారి ద్వారా నిర్ధారించుకోవాలి."
        ),
        steps_en=(
            "Check your official portal rejection remarks alongside HAVIHA document health findings.",
            "Resolve any confirmed document mismatches or missing records first.",
            "Submit a formal Rejection Clarification Request if the rejection reason is missing or appears inaccurate.",
        ),
        steps_te=(
            "HAVIHA పత్రాల ఆరోగ్య ఫలితాలతో పాటు అధికారిక పోర్టల్‌లో ఉన్న తిరస్కరణ రిమార్కులను చూడండి.",
            "నిర్ధారించబడిన పత్రాల తేడాలు లేదా లోపాలను ముందుగా సరిదిద్దండి.",
            "తిరస్కరణ కారణం స్పష్టంగా లేకపోతే లేదా పొరపాటుగా అనిపిస్తే తిరస్కరణ వివరణ అభ్యర్థన లేఖను సమర్పించండి.",
        ),
    ),
}


def mask_sensitive_numbers(text: str) -> str:
    """Mask complete Aadhaar-like (12-digit) and bank account numbers cleanly."""
    if not text:
        return text
    masked = _AADHAAR_PATTERN.sub(r"XXXX-XXXX-\3", text)
    masked = _BANK_ACCT_PATTERN.sub(r"XXXX-\1", masked)
    return masked
