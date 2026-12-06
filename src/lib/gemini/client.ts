import { GoogleGenAI, Part, Schema, Type } from "@google/genai";
import { TriageExtraction, TriageExtractionSchema } from "../schemas";

export interface MultimodalAttachment {
  name: string;
  mimeType: string;
  kind: "image" | "audio" | "document";
  base64Data?: string;
  textContent?: string;
}

const GEMINI_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    domain: {
      type: Type.STRING,
      enum: ["medical_triage", "disaster_evacuation", "civic_hazard", "multi_domain_crisis"],
    },
    urgency: {
      type: Type.STRING,
      enum: ["CRITICAL_IMMEDIATE", "HIGH_URGENT", "MODERATE", "LOW_ADVISORY"],
    },
    headline: { type: Type.STRING },
    humanIntent: { type: Type.STRING },
    locationQuery: { type: Type.STRING, nullable: true },
    recommendedEmergencyNumber: { type: Type.STRING },
    extractedFacts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          claim: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: [
              "symptom",
              "medication",
              "allergy",
              "condition",
              "hazard",
              "route",
              "weather",
              "identity",
              "other",
            ],
          },
          sourceRef: { type: Type.STRING },
          confidence: { type: Type.NUMBER },
          ambiguousReason: { type: Type.STRING, nullable: true },
        },
        required: ["id", "claim", "category", "sourceRef", "confidence", "ambiguousReason"],
      },
    },
    medical: {
      type: Type.OBJECT,
      properties: {
        patientSummary: { type: Type.STRING, nullable: true },
        symptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
        allergies: { type: Type.ARRAY, items: { type: Type.STRING } },
        medications: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              dosage: { type: Type.STRING, nullable: true },
              frequency: { type: Type.STRING, nullable: true },
              sourceRef: { type: Type.STRING },
            },
            required: ["name", "dosage", "frequency", "sourceRef"],
          },
        },
        conditions: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["patientSummary", "symptoms", "allergies", "medications", "conditions"],
    },
    hazards: {
      type: Type.OBJECT,
      properties: {
        hazardTypes: { type: Type.ARRAY, items: { type: Type.STRING } },
        blockedRoutes: { type: Type.ARRAY, items: { type: Type.STRING } },
        immediateDangers: { type: Type.ARRAY, items: { type: Type.STRING } },
        shelterNeeds: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["hazardTypes", "blockedRoutes", "immediateDangers", "shelterNeeds"],
    },
    proposedActions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          priority: { type: Type.INTEGER },
          title: { type: Type.STRING },
          instruction: { type: Type.STRING },
          targetSystem: {
            type: Type.STRING,
            enum: [
              "EMS_911_112",
              "ER_HANDOFF",
              "PHARMACIST_CHECK",
              "EVACUATION_ROUTE",
              "CIVIC_DISPATCH",
              "SELF_CARE",
            ],
          },
          requiresHumanConfirm: { type: Type.BOOLEAN },
          rationale: { type: Type.STRING },
          sourceRefs: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          "id",
          "priority",
          "title",
          "instruction",
          "targetSystem",
          "requiresHumanConfirm",
          "rationale",
          "sourceRefs",
        ],
      },
    },
  },
  required: [
    "domain",
    "urgency",
    "headline",
    "humanIntent",
    "locationQuery",
    "recommendedEmergencyNumber",
    "extractedFacts",
    "medical",
    "hazards",
    "proposedActions",
  ],
};

const SYSTEM_INSTRUCTION = `You are AegisBridge, a life-safety multimodal triage and civic-systems bridge.
Your job is to take messy, unstructured, real-world inputs (voice recordings, handwritten prescriptions, discharge slips, hazard photos, traffic/weather/news snippets, and panicked user text) and convert them into structured, source-cited facts and life-saving actions.

CRITICAL SAFETY RULES:
1. NEVER invent or hallucinate allergies, medications, dosages, or locations not present in the provided inputs.
2. Every extracted fact and medication MUST include an accurate "sourceRef" matching the labeled source (e.g., "text:user_input", "text:context_notes", "image:filename.png", "audio:voice_note.webm").
3. If handwriting is smudged, conflicting dosages appear across documents, or a claim is an unverified social media rumor, lower confidence below 0.70 and populate "ambiguousReason" clearly.
4. Extract ALL medication entries separately if conflicting dosages appear in different places so downstream clinical safety checks can flag duplicates/conflicts.
5. Output strict JSON matching the provided schema.`;

export async function runGeminiExtraction(params: {
  apiKey: string;
  model: string;
  messyText: string;
  contextNotes: string;
  locationHint: string | null;
  attachments: MultimodalAttachment[];
}): Promise<TriageExtraction> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { timeout: 20000 },
  });

  const parts: Part[] = [];

  if (params.messyText.trim()) {
    parts.push({
      text: `[SOURCE: text:user_input]\n${params.messyText.trim()}`,
    });
  }

  if (params.contextNotes.trim()) {
    parts.push({
      text: `[SOURCE: text:context_notes]\n${params.contextNotes.trim()}`,
    });
  }

  if (params.locationHint?.trim()) {
    parts.push({
      text: `[SOURCE: gps:location_hint]\nUser location context: ${params.locationHint.trim()}`,
    });
  }

  for (const att of params.attachments) {
    const prefix = att.kind === "audio" ? "audio" : att.kind === "image" ? "image" : "doc";
    if (att.textContent !== undefined) {
      parts.push({
        text: `[SOURCE: ${prefix}:${att.name}]\n${att.textContent}`,
      });
      continue;
    }
    if (att.base64Data) {
      parts.push({
        text: `[SOURCE: ${prefix}:${att.name}] Attached ${att.kind} (${att.mimeType}):`,
      });
      parts.push({
        inlineData: {
          mimeType: att.mimeType,
          data: att.base64Data,
        },
      });
    }
  }

  if (parts.length === 0) {
    throw new Error("At least one text, voice, or file input is required.");
  }

  const response = await ai.models.generateContent({
    model: params.model,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: GEMINI_RESPONSE_SCHEMA,
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsedJson = JSON.parse(rawText);
  return TriageExtractionSchema.parse(parsedJson);
}
