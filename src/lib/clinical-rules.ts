export interface AllergyCrossReactivityRule {
  id: string;
  allergyTerms: readonly string[];
  conflictingDrugTerms: readonly string[];
  title: string;
  description: string;
}

export interface DrugInteractionRule {
  id: string;
  groupA: readonly string[];
  groupB: readonly string[];
  severity: "CRITICAL" | "WARNING";
  title: string;
  description: string;
}

export const ALLERGY_CROSS_REACTIVITY_RULES: readonly AllergyCrossReactivityRule[] = [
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

export const DRUG_INTERACTION_RULES: readonly DrugInteractionRule[] = [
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
