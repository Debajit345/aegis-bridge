import { describe, expect, it } from "vitest";
import { DEMO_SCENARIOS } from "../demo-scenarios";
import { GroundingContext, TriageExtractionSchema } from "../schemas";
import { verifyTriageResult } from "../verify-engine";

const EMPTY_GROUNDING: GroundingContext = {
  coordinates: { latitude: 22.5726, longitude: 88.3639, source: "browser_gps" },
  resolvedLocationName: "Kolkata, India",
  weather: null,
  facilities: [],
  warnings: [],
};

describe("verifyTriageResult", () => {
  it("flags Penicillin-Amoxicillin allergy conflict, Warfarin+Aspirin bleeding risk, and duplicate Warfarin dosage", () => {
    const scenario = DEMO_SCENARIOS[0];
    const parsed = TriageExtractionSchema.parse(scenario.fallbackExtraction);
    const { verification, verifiedActions } = verifyTriageResult(parsed, EMPTY_GROUNDING);

    expect(verification.overallStatus).toBe("CONFLICT_FLAGGED");
    expect(verification.conflictsCount).toBeGreaterThanOrEqual(3);

    const codes = verification.alerts.map((a) => a.code);
    expect(codes).toContain("ALLERGY_PENICILLIN_BETALACTAM");
    expect(codes).toContain("INTERACTION_ANTICOAGULANT_NSAID");
    expect(codes).toContain("DUPLICATE_OR_CONFLICTING_DOSAGE");

    // Smudged Warfarin fact (confidence 0.62) should be flagged
    const conflictOrConfirm = verification.facts.filter(
      (f) => f.verificationStatus !== "VERIFIED_GROUNDED"
    );
    expect(conflictOrConfirm.length).toBeGreaterThan(0);

    // ER / EMS actions touching conflicting sources must require human confirm
    expect(verifiedActions.every((a) => a.requiresHumanConfirm)).toBe(true);
  });

  it("raises live weather grounding alert when Open-Meteo reports severe rain", () => {
    const scenario = DEMO_SCENARIOS[1];
    const groundingWithStorm: GroundingContext = {
      ...EMPTY_GROUNDING,
      weather: {
        temperatureC: 29,
        precipitationMm: 18.4,
        windKmh: 42,
        windGustKmh: 65,
        weatherCode: 95,
        conditionLabel: "Thunderstorm",
        severeWeatherFlags: [
          "Heavy active precipitation (18.4 mm/h) — flash flood risk",
          "Severe wind gusts (65 km/h) — downed wire/tree risk",
        ],
        observedAt: "2026-12-06T12:00:00Z",
        source: "Open-Meteo",
      },
    };

    const { verification } = verifyTriageResult(
      scenario.fallbackExtraction,
      groundingWithStorm
    );

    const weatherAlert = verification.alerts.find(
      (a) => a.code === "LIVE_WEATHER_HAZARD_GROUNDED"
    );
    expect(weatherAlert).toBeDefined();
    expect(weatherAlert?.severity).toBe("CRITICAL");
  });

  it("passes cleanly as VERIFIED_GROUNDED when no conflicts or low-confidence claims exist", () => {
    const cleanExtraction = TriageExtractionSchema.parse({
      domain: "civic_hazard",
      urgency: "LOW_ADVISORY",
      headline: "Fallen tree branch blocking residential lane",
      humanIntent: "Request municipal tree clearing crew",
      locationQuery: "Bengaluru",
      recommendedEmergencyNumber: "112",
      extractedFacts: [
        {
          id: "c1",
          claim: "Tree branch blocking 12th Main Road",
          category: "route",
          sourceRef: "text:user_input",
          confidence: 0.95,
          ambiguousReason: null,
        },
      ],
      medical: {
        patientSummary: null,
        symptoms: [],
        allergies: [],
        medications: [],
        conditions: [],
      },
      hazards: {
        hazardTypes: ["Road obstruction"],
        blockedRoutes: ["12th Main Road"],
        immediateDangers: [],
        shelterNeeds: [],
      },
      proposedActions: [
        {
          id: "ca1",
          priority: 1,
          title: "Notify Civic Public Works",
          instruction: "Submit cleared route coordinates to municipal team.",
          targetSystem: "CIVIC_DISPATCH",
          requiresHumanConfirm: false,
          rationale: "Single verified non-life-threatening obstruction.",
          sourceRefs: ["text:user_input"],
        },
      ],
    });

    const { verification } = verifyTriageResult(cleanExtraction, EMPTY_GROUNDING);
    expect(verification.overallStatus).toBe("VERIFIED_GROUNDED");
    expect(verification.conflictsCount).toBe(0);
    expect(verification.alerts.length).toBe(0);
  });

  it("propagates critical conflict alerts even when action sourceRef omits type prefix", () => {
    const scenario = structuredClone(DEMO_SCENARIOS[0].fallbackExtraction);
    scenario.proposedActions[2].sourceRefs = ["st_jude_rx_stack.png"];
    const { verifiedActions } = verifyTriageResult(scenario, EMPTY_GROUNDING);
    expect(verifiedActions[2].verificationStatus).toBe("CONFLICT_FLAGGED");
  });
});
