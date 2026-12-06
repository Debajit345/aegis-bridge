import { describe, expect, it } from "vitest";
import {
  buildCapDispatchPayload,
  buildCompactQrPayload,
  buildFhirBundle,
} from "../bridges/fhir-export";
import { DEMO_SCENARIOS } from "../demo-scenarios";
import { GroundingContext } from "../schemas";
import { verifyTriageResult } from "../verify-engine";

const GROUNDING: GroundingContext = {
  coordinates: { latitude: 22.5726, longitude: 88.3639, source: "browser_gps" },
  resolvedLocationName: "Kolkata, India",
  weather: null,
  facilities: [],
  warnings: [],
};

describe("FHIR, QR, and CAP bridges", () => {
  it("builds a valid HL7 FHIR R4 Bundle with AllergyIntolerance and Flag resources", () => {
    const extraction = DEMO_SCENARIOS[0].fallbackExtraction;
    const { verification } = verifyTriageResult(extraction, GROUNDING);
    const bundle = buildFhirBundle("TEST1234", extraction, verification) as {
      resourceType: string;
      type: string;
      entry: Array<{ resource: { resourceType: string } }>;
    };

    expect(bundle.resourceType).toBe("Bundle");
    expect(bundle.type).toBe("document");
    const resourceTypes = bundle.entry.map((e) => e.resource.resourceType);
    expect(resourceTypes).toContain("Patient");
    expect(resourceTypes).toContain("AllergyIntolerance");
    expect(resourceTypes).toContain("MedicationStatement");
    expect(resourceTypes).toContain("Flag");
  });

  it("builds a compact offline QR payload under 1 KB and valid CAP dispatch packet", () => {
    const extraction = DEMO_SCENARIOS[0].fallbackExtraction;
    const { verification } = verifyTriageResult(extraction, GROUNDING);

    const qr = buildCompactQrPayload(extraction, verification, GROUNDING);
    expect(qr.length).toBeLessThan(1024);
    const decoded = JSON.parse(qr) as { v: string; allg: string[]; flags: string[] };
    expect(decoded.v).toBe("AEGIS-1");
    expect(decoded.allg[0]).toContain("Penicillin");
    expect(decoded.flags).toContain("ALLERGY_PENICILLIN_BETALACTAM");

    const cap = buildCapDispatchPayload("TEST1234", extraction, verification, GROUNDING) as {
      protocol: string;
      info: { area: { coordinates: string } };
    };
    expect(cap.protocol).toContain("CAP-1.2");
    expect(cap.info.area.coordinates).toBe("22.5726,88.3639");
  });
});
