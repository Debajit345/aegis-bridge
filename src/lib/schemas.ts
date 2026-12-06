import { z } from "zod";

export const DomainEnum = z.enum([
  "medical_triage",
  "disaster_evacuation",
  "civic_hazard",
  "multi_domain_crisis",
]);

export const UrgencyEnum = z.enum([
  "CRITICAL_IMMEDIATE",
  "HIGH_URGENT",
  "MODERATE",
  "LOW_ADVISORY",
]);

export const VerificationStatusEnum = z.enum([
  "VERIFIED_GROUNDED",
  "CONFLICT_FLAGGED",
  "NEEDS_HUMAN_CONFIRM",
]);

export const TargetSystemEnum = z.enum([
  "EMS_911_112",
  "ER_HANDOFF",
  "PHARMACIST_CHECK",
  "EVACUATION_ROUTE",
  "CIVIC_DISPATCH",
  "SELF_CARE",
]);

export const EvidenceFactSchema = z.object({
  id: z.string(),
  claim: z.string(),
  category: z.enum([
    "symptom",
    "medication",
    "allergy",
    "condition",
    "hazard",
    "route",
    "weather",
    "identity",
    "other",
  ]),
  sourceRef: z.string(),
  confidence: z.number().min(0).max(1),
  ambiguousReason: z.string().nullable(),
});

export const MedicationEntrySchema = z.object({
  name: z.string(),
  dosage: z.string().nullable(),
  frequency: z.string().nullable(),
  sourceRef: z.string(),
});

export const ProposedActionSchema = z.object({
  id: z.string(),
  priority: z.number().int().min(1).max(10),
  title: z.string(),
  instruction: z.string(),
  targetSystem: TargetSystemEnum,
  requiresHumanConfirm: z.boolean(),
  rationale: z.string(),
  sourceRefs: z.array(z.string()),
});

export const TriageExtractionSchema = z.object({
  domain: DomainEnum,
  urgency: UrgencyEnum,
  headline: z.string(),
  humanIntent: z.string(),
  locationQuery: z.string().nullable(),
  recommendedEmergencyNumber: z.string(),
  extractedFacts: z.array(EvidenceFactSchema),
  medical: z.object({
    patientSummary: z.string().nullable(),
    symptoms: z.array(z.string()),
    allergies: z.array(z.string()),
    medications: z.array(MedicationEntrySchema),
    conditions: z.array(z.string()),
  }),
  hazards: z.object({
    hazardTypes: z.array(z.string()),
    blockedRoutes: z.array(z.string()),
    immediateDangers: z.array(z.string()),
    shelterNeeds: z.array(z.string()),
  }),
  proposedActions: z.array(ProposedActionSchema),
});

export const VerificationAlertSchema = z.object({
  id: z.string(),
  severity: z.enum(["CRITICAL", "WARNING", "INFO"]),
  code: z.string(),
  title: z.string(),
  description: z.string(),
  relatedFactIds: z.array(z.string()),
  relatedSources: z.array(z.string()),
  requiresHumanConfirm: z.boolean(),
});

export const VerifiedFactSchema = EvidenceFactSchema.extend({
  verificationStatus: VerificationStatusEnum,
  verificationNote: z.string().nullable(),
});

export const VerifiedActionSchema = ProposedActionSchema.extend({
  verificationStatus: VerificationStatusEnum,
  conflictNotes: z.array(z.string()),
});

export const WeatherTelemetrySchema = z.object({
  temperatureC: z.number(),
  precipitationMm: z.number(),
  windKmh: z.number(),
  windGustKmh: z.number().nullable(),
  weatherCode: z.number().int(),
  conditionLabel: z.string(),
  severeWeatherFlags: z.array(z.string()),
  observedAt: z.string(),
  source: z.literal("Open-Meteo"),
});

export const NearbyFacilitySchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["hospital", "clinic", "pharmacy", "shelter", "fire_station", "police"]),
  latitude: z.number(),
  longitude: z.number(),
  distanceKm: z.number(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  mapsUrl: z.string(),
});

export const GroundingContextSchema = z.object({
  coordinates: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
      source: z.enum(["browser_gps", "nominatim_geocode"]),
    })
    .nullable(),
  resolvedLocationName: z.string().nullable(),
  weather: WeatherTelemetrySchema.nullable(),
  facilities: z.array(NearbyFacilitySchema),
  warnings: z.array(z.string()),
});

export const VerificationSummarySchema = z.object({
  overallStatus: VerificationStatusEnum,
  trustScore: z.number().int().min(0).max(100),
  verifiedFactsCount: z.number().int().nonnegative(),
  conflictsCount: z.number().int().nonnegative(),
  humanConfirmCount: z.number().int().nonnegative(),
  alerts: z.array(VerificationAlertSchema),
  facts: z.array(VerifiedFactSchema),
});

export const VerifiedBridgeResponseSchema = z.object({
  requestId: z.string(),
  mode: z.enum(["gemini_live", "demo_fallback"]),
  modelUsed: z.string(),
  processedAt: z.string(),
  extraction: TriageExtractionSchema,
  verification: VerificationSummarySchema,
  verifiedActions: z.array(VerifiedActionSchema),
  grounding: GroundingContextSchema,
  fhirBundle: z.record(z.unknown()),
  qrPayload: z.string(),
  capDispatchPayload: z.record(z.unknown()),
});

export type Domain = z.infer<typeof DomainEnum>;
export type Urgency = z.infer<typeof UrgencyEnum>;
export type VerificationStatus = z.infer<typeof VerificationStatusEnum>;
export type EvidenceFact = z.infer<typeof EvidenceFactSchema>;
export type MedicationEntry = z.infer<typeof MedicationEntrySchema>;
export type ProposedAction = z.infer<typeof ProposedActionSchema>;
export type TriageExtraction = z.infer<typeof TriageExtractionSchema>;
export type VerificationAlert = z.infer<typeof VerificationAlertSchema>;
export type VerifiedFact = z.infer<typeof VerifiedFactSchema>;
export type VerifiedAction = z.infer<typeof VerifiedActionSchema>;
export type WeatherTelemetry = z.infer<typeof WeatherTelemetrySchema>;
export type NearbyFacility = z.infer<typeof NearbyFacilitySchema>;
export type GroundingContext = z.infer<typeof GroundingContextSchema>;
export type VerificationSummary = z.infer<typeof VerificationSummarySchema>;
export type VerifiedBridgeResponse = z.infer<typeof VerifiedBridgeResponseSchema>;
