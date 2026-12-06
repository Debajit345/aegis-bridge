# AegisBridge — Universal Bridge from Messy Reality to Verified Life-Saving Actions

Built for **PromptWars × Hoollow** ([Hack2skill](https://hack2skill.com/event/promptwars-x-hoollow-42478/?utm_source=hack2skill&utm_medium=homepage)).

AegisBridge bridges unstructured human intent and real-world chaos—voice SOS recordings, messy stacks of handwritten medical history, hazard photos, traffic alerts, weather warnings, and social rumors—into **structured, deterministically verified, and human-confirmed life-saving actions**.

---

## Key Capabilities

1. **Chaos Canvas (Unified Multimodal Intake)**
   - **Native Voice SOS**: Browser `MediaRecorder` captures real audio sent directly to Gemini alongside optional live speech transcript preview.
   - **Messy Documents & Photos**: Drag-and-drop handwritten prescriptions, discharge notes, pill bottles, lab PDFs, or disaster/accident scene photos.
   - **Unstructured Text & Context**: Paste panicked SOS messages, WhatsApp forwards, news tickers, and traffic logs.
   - **1-Click Realistic Judge Scenarios**: Pre-loaded medical conflict stack, flash flood + oxygen emergency, and highway road trauma scenarios.

2. **Two-Stage Verified Pipeline (AI + Deterministic Safety Rules + Live Grounding)**
   - **Stage 1 (`@google/genai` Structured Output)**: Extracts source-cited facts, symptoms, allergies, medications, hazards, and blocked routes into a strict Zod schema (`TriageExtractionSchema`).
   - **Stage 2 (`verify-engine.ts` + Live APIs)**:
     - Deterministic cross-checks catch **allergy cross-reactivity** (e.g., Penicillin allergy vs. Amoxicillin), **high-risk drug interactions** (e.g., Warfarin + Aspirin bleeding risk), and **conflicting/duplicate dosages** across documents.
     - Flags low-confidence or smudged entries as `NEEDS_HUMAN_CONFIRM`.
     - Grounds location against live **Open-Meteo** weather telemetry and **OpenStreetMap Overpass/Nominatim** nearby hospitals, pharmacies, fire stations, and shelters.

3. **Complex System Bridges**
   - **ER / EMS Handoff**: Printable white clinical handoff card, scannable offline **QR code**, and **HL7 FHIR R4 Bundle** JSON copy/download.
   - **Weather & Safe Facility Routing**: Live temperature/precipitation/wind alerts + nearest real facilities with Haversine distances and direct Maps navigation.
   - **SOS & Human-Gated Dispatch**: 1-tap `tel:` emergency dialer, pre-filled SMS/WhatsApp SOS messages, and a CAP-1.2 / FHIR dispatch console that blocks transmission until human operators confirm flagged conflicts.

---

## Local Setup

```bash
cd /home/debaxoid/Projects/aegis-bridge
cp .env.example .env.local
# Add your GEMINI_API_KEY in .env.local (optional: Demo Mode + BYOK UI modal also supported)

pnpm install
pnpm dev
```

Open `http://localhost:3000`.

---

## Verification & Tests

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```
