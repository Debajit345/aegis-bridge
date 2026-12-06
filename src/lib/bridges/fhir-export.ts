import {
  GroundingContext,
  TriageExtraction,
  VerificationSummary,
} from "../schemas";

export type FhirBundleEntry = {
  resource: {
    resourceType: string;
    id: string;
    [key: string]: unknown;
  };
};

export type FhirBundle = {
  resourceType: "Bundle";
  id: string;
  type: "document";
  timestamp: string;
  meta: {
    profile: string[];
    aegisVerificationStatus: string;
    trustScore: number;
  };
  entry: FhirBundleEntry[];
};

export type CapDispatchPayload = {
  protocol: string;
  identifier: string;
  sent: string;
  status: string;
  msgType: string;
  scope: string;
  info: {
    category: string;
    urgency: string;
    severity: string;
    certainty: string;
    headline: string;
    description: string;
    hazards: string[];
    blockedRoutes: string[];
    criticalFlags: Array<{ severity: string; code: string; title: string }>;
    area: {
      areaDesc: string;
      coordinates: string | null;
    };
  };
};

export function buildFhirBundle(
  requestId: string,
  extraction: TriageExtraction,
  verification: VerificationSummary
): FhirBundle {
  const timestamp = new Date().toISOString();
  const entries: FhirBundleEntry[] = [
    {
      resource: {
        resourceType: "Patient",
        id: `patient-${requestId}`,
        text: {
          status: "generated",
          div: `<div>${extraction.medical.patientSummary ?? "Unidentified Emergency Patient"}</div>`,
        },
      },
    },
  ];

  extraction.medical.allergies.forEach((allergy, idx) => {
    entries.push({
      resource: {
        resourceType: "AllergyIntolerance",
        id: `allergy-${idx + 1}`,
        clinicalStatus: { text: "active" },
        criticality: "high",
        code: { text: allergy },
      },
    });
  });

  extraction.medical.medications.forEach((med, idx) => {
    entries.push({
      resource: {
        resourceType: "MedicationStatement",
        id: `med-${idx + 1}`,
        status: "active",
        medicationCodeableConcept: {
          text: `${med.name}${med.dosage ? ` ${med.dosage}` : ""}`,
        },
        dosage: med.frequency ? [{ text: med.frequency }] : undefined,
        note: [{ text: `Source: ${med.sourceRef}` }],
      },
    });
  });

  extraction.medical.conditions.forEach((cond, idx) => {
    entries.push({
      resource: {
        resourceType: "Condition",
        id: `condition-${idx + 1}`,
        clinicalStatus: { text: "active" },
        code: { text: cond },
      },
    });
  });

  verification.alerts
    .filter((a) => a.severity === "CRITICAL" || a.severity === "WARNING")
    .forEach((alert, idx) => {
      entries.push({
        resource: {
          resourceType: "Flag",
          id: `flag-${idx + 1}`,
          status: "active",
          category: [{ text: alert.severity }],
          code: { text: `${alert.title}: ${alert.description}` },
        },
      });
    });

  return {
    resourceType: "Bundle",
    id: `aegis-bundle-${requestId}`,
    type: "document",
    timestamp,
    meta: {
      profile: ["http://hl7.org/fhir/StructureDefinition/Bundle"],
      aegisVerificationStatus: verification.overallStatus,
      trustScore: verification.trustScore,
    },
    entry: entries,
  };
}

export function buildCompactQrPayload(
  extraction: TriageExtraction,
  verification: VerificationSummary,
  grounding: GroundingContext
): string {
  const payload = {
    v: "AEGIS-1",
    urg: extraction.urgency,
    dom: extraction.domain,
    pt: (extraction.medical.patientSummary ?? extraction.humanIntent).slice(0, 120),
    allg: extraction.medical.allergies.slice(0, 4),
    meds: extraction.medical.medications
      .slice(0, 5)
      .map((m) => `${m.name}${m.dosage ? ` ${m.dosage}` : ""}`),
    sx: extraction.medical.symptoms.slice(0, 5),
    hz: extraction.hazards.immediateDangers.slice(0, 3),
    flags: verification.alerts
      .filter((a) => a.severity === "CRITICAL")
      .map((a) => a.code)
      .slice(0, 3),
    gps: grounding.coordinates
      ? `${grounding.coordinates.latitude.toFixed(4)},${grounding.coordinates.longitude.toFixed(4)}`
      : null,
  };

  return JSON.stringify(payload);
}

export function buildCapDispatchPayload(
  requestId: string,
  extraction: TriageExtraction,
  verification: VerificationSummary,
  grounding: GroundingContext
): CapDispatchPayload {
  return {
    protocol: "CAP-1.2 / CAD-BRIDGE",
    identifier: `AEGIS-${requestId}`,
    sent: new Date().toISOString(),
    status: "Actual",
    msgType: "Alert",
    scope: "Restricted",
    info: {
      category: extraction.domain === "medical_triage" ? "Health" : "Rescue",
      urgency: extraction.urgency === "CRITICAL_IMMEDIATE" ? "Immediate" : "Expected",
      severity: extraction.urgency === "CRITICAL_IMMEDIATE" ? "Extreme" : "Severe",
      certainty:
        verification.overallStatus === "VERIFIED_GROUNDED" ? "Observed" : "Likely",
      headline: extraction.headline,
      description: extraction.humanIntent,
      hazards: extraction.hazards.immediateDangers,
      blockedRoutes: extraction.hazards.blockedRoutes,
      criticalFlags: verification.alerts.map((a) => ({
        severity: a.severity,
        code: a.code,
        title: a.title,
      })),
      area: {
        areaDesc: grounding.resolvedLocationName ?? extraction.locationQuery ?? "Unknown",
        coordinates: grounding.coordinates
          ? `${grounding.coordinates.latitude},${grounding.coordinates.longitude}`
          : null,
      },
    },
  };
}
