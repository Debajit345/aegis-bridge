import { describe, expect, it } from "vitest";
import {
  DOMAIN_LABELS,
  formatSourceLabel,
  sanitizePhoneHref,
  URGENCY_META,
  VERIFICATION_STATUS_META,
} from "../presentation";

describe("presentation and security helpers", () => {
  it("sanitizes telephone URIs to prevent scheme injection", () => {
    expect(sanitizePhoneHref("112")).toBe("tel:112");
    expect(sanitizePhoneHref("+91 98300-01122")).toBe("tel:+9198300-01122");
    expect(sanitizePhoneHref("javascript:alert(1)")).toBe("tel:112");
    expect(sanitizePhoneHref(null)).toBe("tel:112");
  });

  it("formats internal source references into readable user labels", () => {
    expect(formatSourceLabel("image:rx_1.png")).toBe("Photo: rx_1.png");
    expect(formatSourceLabel("audio:voice_note.webm")).toBe("Voice: voice_note.webm");
    expect(formatSourceLabel("text:user_input")).toBe("Your message");
    expect(formatSourceLabel("api:open-meteo-live")).toBe("Live Weather (Open-Meteo)");
  });

  it("provides plain-English labels for all urgency, domain, and verification enums", () => {
    expect(URGENCY_META.CRITICAL_IMMEDIATE.label).toBe("Immediate Attention");
    expect(DOMAIN_LABELS.medical_triage).toBe("Medical Care");
    expect(VERIFICATION_STATUS_META.CONFLICT_FLAGGED.shortLabel).toBe("Conflict Found");
  });
});
