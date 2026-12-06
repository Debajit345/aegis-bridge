import {
  GroundingContext,
  TriageExtraction,
  VerificationAlert,
  VerificationStatus,
  VerificationSummary,
  VerifiedAction,
  VerifiedFact,
} from "./schemas";

interface AllergyCrossReactivityRule {
  id: string;
  allergyTerms: string[];
  conflictingDrugTerms: string[];
  title: string;
  description: string;
}

interface DrugInteractionRule {
  id: string;
  groupA: string[];
  groupB: string[];
  severity: "CRITICAL" | "WARNING";
  title: string;
  description: string;
}

const ALLERGY_CROSS_REACTIVITY_RULES: AllergyCrossReactivityRule[] = [
  {
    id: "ALLERGY_PENICILLIN_BETALACTAM",
    allergyTerms: ["penicillin", "pcn", "beta-lactam"],
    conflictingDrugTerms: [
      "amoxicillin",
      "ampicillin",
      "augmentin",
      "amoxicillin-clavulanate",
      "piperacillin",
      "oxacillin",
      "dicloxacillin",
    ],
    title: "CRITICAL ALLERGY CONFLICT: Penicillin Cross-Reactivity",
    description:
      "Patient history lists a Penicillin allergy, while extracted medications include a penicillin-class antibiotic. Immediate anaphylaxis risk — hold dose and alert clinician.",
  },
  {
    id: "ALLERGY_SULFA",
    allergyTerms: ["sulfa", "sulfonamide", "bactrim", "sulfamethoxazole"],
    conflictingDrugTerms: [
      "sulfamethoxazole",
      "trimethoprim-sulfamethoxazole",
      "bactrim",
      "septra",
      "sulfasalazine",
      "furosemide",
    ],
    title: "ALLERGY CONFLICT: Sulfonamide Sensitivity",
    description:
      "Documented sulfa allergy conflicts with a sulfonamide-containing medication in the active/proposed list.",
  },
  {
    id: "ALLERGY_NSAID_ASPIRIN",
    allergyTerms: ["aspirin", "nsaid", "salicylate"],
    conflictingDrugTerms: ["aspirin", "ibuprofen", "naproxen", "diclofenac", "ketorolac"],
    title: "CRITICAL ALLERGY CONFLICT: NSAID / Salicylate Sensitivity",
    description:
      "Patient record indicates aspirin/NSAID hypersensitivity while an NSAID or salicylate appears in extracted medications.",
  },
];

const DRUG_INTERACTION_RULES: DrugInteractionRule[] = [
  {
    id: "INTERACTION_ANTICOAGULANT_NSAID",
    groupA: ["warfarin", "coumadin", "apixaban", "rivaroxaban", "dabigatran", "clopidogrel"],
    groupB: ["aspirin", "ibuprofen", "naproxen", "diclofenac", "ketorolac"],
    severity: "CRITICAL",
    title: "CRITICAL BLEEDING RISK: Anticoagulant + Antiplatelet/NSAID",
    description:
      "Concurrent anticoagulant and aspirin/NSAID use sharply elevates life-threatening hemorrhage risk. Flagged for immediate ER/pharmacist review.",
  },
  {
    id: "INTERACTION_NITRATE_PDE5",
    groupA: ["nitroglycerin", "isosorbide", "nitrate"],
    groupB: ["sildenafil", "tadalafil", "vardenafil", "viagra", "cialis"],
    severity: "CRITICAL",
    title: "CRITICAL HYPOTENSION RISK: Nitrate + PDE5 Inhibitor",
    description:
      "Combined nitrate and PDE5 inhibitor therapy can cause fatal drop in blood pressure. Do NOT administer nitroglycerin without emergency physician review.",
  },
  {
    id: "INTERACTION_METFORMIN_RENAL_CONTRAST",
    groupA: ["metformin"],
    groupB: ["contrast", "furosemide", "ibuprofen", "naproxen"],
    severity: "WARNING",
    title: "METFORMIN CAUTION: Acute Illness / Nephrotoxic Co-factor",
    description:
      "Metformin combined with nephrotoxic agents or acute dehydration/contrast increases lactic acidosis risk.",
  },
];

const LOW_CONFIDENCE_THRESHOLD = 0.72;

function normalizeTerm(value: string): string {
  return value.trim().toLowerCase();
}

function matchesAnyTerm(haystack: string, terms: string[]): boolean {
  const normalized = normalizeTerm(haystack);
  return terms.some((term) => normalized.includes(term));
}

function sourceRefsMatch(a: string, b: string): boolean {
  const na = normalizeTerm(a);
  const nb = normalizeTerm(b);
  if (!na || !nb) return false;
  return na === nb || na.endsWith(`:${nb}`) || nb.endsWith(`:${na}`);
}

function findMatchingFactIds(extraction: TriageExtraction, terms: string[]): string[] {
  return extraction.extractedFacts
    .filter((fact) => matchesAnyTerm(fact.claim, terms))
    .map((fact) => fact.id);
}

function collectSourcesForTerms(extraction: TriageExtraction, terms: string[]): string[] {
  const sources = new Set<string>();
  for (const med of extraction.medical.medications) {
    if (matchesAnyTerm(med.name, terms)) sources.add(med.sourceRef);
  }
  for (const fact of extraction.extractedFacts) {
    if (matchesAnyTerm(fact.claim, terms)) sources.add(fact.sourceRef);
  }
  return Array.from(sources);
}

function detectAllergyConflicts(
  extraction: TriageExtraction,
  conflictFactIds: Set<string>
): VerificationAlert[] {
  const alerts: VerificationAlert[] = [];
  const allergyText = extraction.medical.allergies.join(" | ");
  const medNames = extraction.medical.medications.map((m) => m.name);

  for (const rule of ALLERGY_CROSS_REACTIVITY_RULES) {
    if (!matchesAnyTerm(allergyText, rule.allergyTerms)) continue;
    const matchingMeds = medNames.filter((name) =>
      matchesAnyTerm(name, rule.conflictingDrugTerms)
    );
    if (!matchingMeds.length) continue;

    const terms = [...rule.allergyTerms, ...rule.conflictingDrugTerms];
    const relatedFactIds = findMatchingFactIds(extraction, terms);
    relatedFactIds.forEach((id) => conflictFactIds.add(id));

    alerts.push({
      id: `alert-${rule.id.toLowerCase()}`,
      severity: "CRITICAL",
      code: rule.id,
      title: rule.title,
      description: `${rule.description} Matched entries: ${matchingMeds.join(", ")}.`,
      relatedFactIds,
      relatedSources: collectSourcesForTerms(extraction, terms),
      requiresHumanConfirm: true,
    });
  }

  return alerts;
}

function detectDrugInteractions(
  extraction: TriageExtraction,
  conflictFactIds: Set<string>
): VerificationAlert[] {
  const alerts: VerificationAlert[] = [];
  const medNames = extraction.medical.medications.map((m) => m.name);

  for (const rule of DRUG_INTERACTION_RULES) {
    const hitsA = medNames.filter((name) => matchesAnyTerm(name, rule.groupA));
    const hitsB = medNames.filter((name) => matchesAnyTerm(name, rule.groupB));
    if (!hitsA.length || !hitsB.length) continue;

    const terms = [...rule.groupA, ...rule.groupB];
    const relatedFactIds = findMatchingFactIds(extraction, terms);
    relatedFactIds.forEach((id) => conflictFactIds.add(id));

    alerts.push({
      id: `alert-${rule.id.toLowerCase()}`,
      severity: rule.severity,
      code: rule.id,
      title: rule.title,
      description: `${rule.description} Detected pair: ${hitsA.join(", ")} + ${hitsB.join(", ")}.`,
      relatedFactIds,
      relatedSources: collectSourcesForTerms(extraction, terms),
      requiresHumanConfirm: true,
    });
  }

  return alerts;
}

function detectDuplicateMedications(
  extraction: TriageExtraction,
  conflictFactIds: Set<string>
): VerificationAlert[] {
  const alerts: VerificationAlert[] = [];
  const medsByBaseName = new Map<string, typeof extraction.medical.medications>();

  for (const med of extraction.medical.medications) {
    const baseKey = normalizeTerm(med.name).split(/\s+/)[0] || normalizeTerm(med.name);
    const group = medsByBaseName.get(baseKey) ?? [];
    group.push(med);
    medsByBaseName.set(baseKey, group);
  }

  for (const [baseKey, entries] of medsByBaseName.entries()) {
    if (entries.length <= 1) continue;
    const distinctDosages = new Set(
      entries.map((e) => normalizeTerm(e.dosage ?? "unspecified"))
    );
    const relatedFactIds = findMatchingFactIds(extraction, [baseKey]);
    relatedFactIds.forEach((id) => conflictFactIds.add(id));

    alerts.push({
      id: `alert-duplicate-${baseKey}`,
      severity: distinctDosages.size > 1 ? "CRITICAL" : "WARNING",
      code: "DUPLICATE_OR_CONFLICTING_DOSAGE",
      title:
        distinctDosages.size > 1
          ? `DOSAGE MISMATCH: Multiple conflicting entries for "${baseKey}"`
          : `DUPLICATE THERAPY WARNING: "${baseKey}" appears across multiple sources`,
      description: entries
        .map(
          (e) =>
            `${e.name} (${e.dosage ?? "unspecified dosage"}, ${e.frequency ?? "unspecified freq"}) from ${e.sourceRef}`
        )
        .join(" vs. "),
      relatedFactIds,
      relatedSources: Array.from(new Set(entries.map((e) => e.sourceRef))),
      requiresHumanConfirm: true,
    });
  }

  return alerts;
}

function evaluateFacts(
  extraction: TriageExtraction,
  conflictFactIds: Set<string>
): VerifiedFact[] {
  return extraction.extractedFacts.map((fact) => {
    if (conflictFactIds.has(fact.id)) {
      return {
        ...fact,
        verificationStatus: "CONFLICT_FLAGGED",
        verificationNote: "Cross-check detected a conflict or duplicate entry.",
      };
    }
    if (fact.confidence < LOW_CONFIDENCE_THRESHOLD || fact.ambiguousReason) {
      return {
        ...fact,
        verificationStatus: "NEEDS_HUMAN_CONFIRM",
        verificationNote:
          fact.ambiguousReason ??
          `Confidence ${(fact.confidence * 100).toFixed(0)}% is below safety threshold (${LOW_CONFIDENCE_THRESHOLD * 100}%).`,
      };
    }
    return {
      ...fact,
      verificationStatus: "VERIFIED_GROUNDED",
      verificationNote: `Grounded directly in ${fact.sourceRef}.`,
    };
  });
}

function annotateActions(
  extraction: TriageExtraction,
  verifiedFacts: VerifiedFact[],
  alerts: VerificationAlert[]
): VerifiedAction[] {
  return [...extraction.proposedActions]
    .sort((a, b) => a.priority - b.priority)
    .map((action) => {
      const actionFacts = verifiedFacts.filter((f) =>
        action.sourceRefs.some((ref) => sourceRefsMatch(f.sourceRef, ref))
      );
      const actionAlerts = alerts.filter(
        (al) =>
          al.relatedSources.some((src) =>
            action.sourceRefs.some((ref) => sourceRefsMatch(src, ref))
          ) ||
          (al.severity === "CRITICAL" &&
            (action.targetSystem === "ER_HANDOFF" || action.targetSystem === "EMS_911_112"))
      );

      let status: VerificationStatus = "VERIFIED_GROUNDED";
      if (actionAlerts.some((a) => a.severity === "CRITICAL")) {
        status = "CONFLICT_FLAGGED";
      } else if (
        action.requiresHumanConfirm ||
        actionFacts.some((f) => f.verificationStatus === "NEEDS_HUMAN_CONFIRM")
      ) {
        status = "NEEDS_HUMAN_CONFIRM";
      }

      return {
        ...action,
        requiresHumanConfirm: action.requiresHumanConfirm || status !== "VERIFIED_GROUNDED",
        verificationStatus: status,
        conflictNotes: actionAlerts.map((a) => a.title),
      };
    });
}

function computeTrustScore(
  verifiedFactsCount: number,
  totalFactsCount: number,
  lowConfidenceCount: number,
  grounding: GroundingContext
): number {
  const safeTotal = Math.max(totalFactsCount, 1);
  const rawScore = Math.round(
    (verifiedFactsCount / safeTotal) * 70 +
      (grounding.coordinates ? 15 : 5) +
      (grounding.weather || grounding.facilities.length > 0 ? 15 : 5) -
      lowConfidenceCount * 6
  );
  return Math.max(25, Math.min(99, rawScore));
}

export function verifyTriageResult(
  extraction: TriageExtraction,
  grounding: GroundingContext
): {
  verification: VerificationSummary;
  verifiedActions: VerifiedAction[];
} {
  const conflictFactIds = new Set<string>();
  const alerts: VerificationAlert[] = [
    ...detectAllergyConflicts(extraction, conflictFactIds),
    ...detectDrugInteractions(extraction, conflictFactIds),
    ...detectDuplicateMedications(extraction, conflictFactIds),
  ];

  if (grounding.weather && grounding.weather.severeWeatherFlags.length > 0) {
    alerts.push({
      id: "alert-live-weather-grounding",
      severity:
        grounding.weather.precipitationMm >= 10 || (grounding.weather.windGustKmh ?? 0) >= 60
          ? "CRITICAL"
          : "WARNING",
      code: "LIVE_WEATHER_HAZARD_GROUNDED",
      title: `Live Weather Grounding Alert (${grounding.weather.conditionLabel})`,
      description: `Open-Meteo live telemetry confirms: ${grounding.weather.severeWeatherFlags.join("; ")}.`,
      relatedFactIds: findMatchingFactIds(extraction, ["flood", "rain", "storm", "water", "wind"]),
      relatedSources: ["api:open-meteo-live"],
      requiresHumanConfirm: false,
    });
  }

  const verifiedFacts = evaluateFacts(extraction, conflictFactIds);
  const lowConfidenceFacts = verifiedFacts.filter(
    (f) => f.verificationStatus === "NEEDS_HUMAN_CONFIRM"
  );

  if (lowConfidenceFacts.length > 0) {
    alerts.push({
      id: "alert-ambiguous-inputs",
      severity: "WARNING",
      code: "LOW_CONFIDENCE_REQUIRES_CONFIRM",
      title: `${lowConfidenceFacts.length} Ambiguous or Low-Confidence Item(s) Flagged`,
      description: lowConfidenceFacts
        .map((f) => `"${f.claim}" (${f.verificationNote ?? "needs check"})`)
        .join(" | "),
      relatedFactIds: lowConfidenceFacts.map((f) => f.id),
      relatedSources: Array.from(new Set(lowConfidenceFacts.map((f) => f.sourceRef))),
      requiresHumanConfirm: true,
    });
  }

  const verifiedActions = annotateActions(extraction, verifiedFacts, alerts);
  const verifiedFactsCount = verifiedFacts.filter(
    (f) => f.verificationStatus === "VERIFIED_GROUNDED"
  ).length;
  const conflictsCount = alerts.filter(
    (a) => a.code !== "LOW_CONFIDENCE_REQUIRES_CONFIRM" && a.code !== "LIVE_WEATHER_HAZARD_GROUNDED"
  ).length;
  const humanConfirmCount = verifiedActions.filter((a) => a.requiresHumanConfirm).length;
  const hasCriticalConflict = alerts.some((a) => a.severity === "CRITICAL");

  const overallStatus: VerificationStatus = hasCriticalConflict
    ? "CONFLICT_FLAGGED"
    : humanConfirmCount > 0 || lowConfidenceFacts.length > 0
      ? "NEEDS_HUMAN_CONFIRM"
      : "VERIFIED_GROUNDED";

  return {
    verification: {
      overallStatus,
      trustScore: computeTrustScore(
        verifiedFactsCount,
        verifiedFacts.length,
        lowConfidenceFacts.length,
        grounding
      ),
      verifiedFactsCount,
      conflictsCount,
      humanConfirmCount,
      alerts,
      facts: verifiedFacts,
    },
    verifiedActions,
  };
}
