import { Domain, Urgency, VerificationStatus } from "./schemas";

export const URGENCY_META: Record<
  Urgency,
  { label: string; toneClass: string; summaryHint: string }
> = {
  CRITICAL_IMMEDIATE: {
    label: "Immediate Attention",
    toneClass: "border-red-200 bg-red-50 text-red-700",
    summaryHint: "Act right away using the verified steps below.",
  },
  HIGH_URGENT: {
    label: "Urgent",
    toneClass: "border-amber-200 bg-amber-50 text-amber-800",
    summaryHint: "Address promptly and confirm flagged details.",
  },
  MODERATE: {
    label: "Moderate Priority",
    toneClass: "border-stone-300 bg-stone-100 text-stone-800",
    summaryHint: "Follow structured guidance and monitor changes.",
  },
  LOW_ADVISORY: {
    label: "Advisory",
    toneClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    summaryHint: "Informational guidance with no urgent conflicts.",
  },
};

export const DOMAIN_LABELS: Record<Domain, string> = {
  medical_triage: "Medical Care",
  disaster_evacuation: "Weather & Evacuation",
  civic_hazard: "Safety & Infrastructure",
  multi_domain_crisis: "Combined Medical & Safety",
};

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; shortLabel: string; toneClass: string }
> = {
  VERIFIED_GROUNDED: {
    label: "Verified",
    shortLabel: "Verified",
    toneClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  CONFLICT_FLAGGED: {
    label: "Danger Found",
    shortLabel: "Conflict Found",
    toneClass: "border-red-200 bg-red-50 text-red-700",
  },
  NEEDS_HUMAN_CONFIRM: {
    label: "Please Double-Check",
    shortLabel: "Confirm Needed",
    toneClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
};

export const TARGET_SYSTEM_LABELS: Record<string, string> = {
  EMS_911_112: "Emergency Services",
  ER_HANDOFF: "Hospital Handoff",
  PHARMACIST_CHECK: "Medication Check",
  EVACUATION_ROUTE: "Safe Route & Shelter",
  CIVIC_DISPATCH: "Local Authority",
  SELF_CARE: "Immediate Precaution",
};

export const FACILITY_KIND_LABELS: Record<string, string> = {
  hospital: "Hospital",
  clinic: "Clinic",
  pharmacy: "Pharmacy",
  shelter: "Shelter",
  fire_station: "Fire Station",
  police: "Police",
};

/**
 * Prevents URI scheme injection from model-generated phone strings.
 */
export function sanitizePhoneHref(rawPhone: string | null | undefined): string {
  const cleaned = (rawPhone ?? "").replace(/[^0-9+*#-]/g, "");
  return cleaned.length >= 2 ? `tel:${cleaned}` : "tel:112";
}

/**
 * Formats internal sourceRef tokens like "image:rx.png" into clear labels.
 */
export function formatSourceLabel(sourceRef: string): string {
  if (sourceRef.startsWith("image:")) return `Photo: ${sourceRef.slice(6)}`;
  if (sourceRef.startsWith("audio:")) return `Voice: ${sourceRef.slice(6)}`;
  if (sourceRef.startsWith("doc:")) return `Document: ${sourceRef.slice(4)}`;
  if (sourceRef === "text:user_input" || sourceRef === "text:caregiver_sos" || sourceRef === "text:sos" || sourceRef === "text:bystander_sos") {
    return "Your message";
  }
  if (sourceRef === "text:context_notes") return "Extra notes";
  if (sourceRef === "api:open-meteo-live") return "Live Weather (Open-Meteo)";
  return sourceRef;
}
