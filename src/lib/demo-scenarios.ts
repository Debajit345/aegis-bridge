import { TriageExtraction } from "./schemas";

export interface DemoScenarioDefinition {
  id: string;
  label: string;
  badge: string;
  shortDescription: string;
  messyTextInput: string;
  contextNotes: string;
  defaultLocationQuery: string;
  defaultCoords: { latitude: number; longitude: number };
  syntheticDocumentTitle: string;
  syntheticDocumentSvg: string;
  fallbackExtraction: TriageExtraction;
}

const RX_NOTE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="520" viewBox="0 0 840 520">
  <rect width="840" height="520" fill="#f7f3e8"/>
  <rect x="20" y="20" width="800" height="480" fill="#fcfaf2" stroke="#c8bfa8" stroke-width="2" rx="8"/>
  <text x="48" y="68" font-family="monospace" font-size="22" font-weight="bold" fill="#1e293b">ST. JUDE CLINIC — HANDWRITTEN DISCHARGE &amp; RX STACK</text>
  <line x1="48" y1="84" x2="792" y2="84" stroke="#94a3b8" stroke-width="1.5"/>
  <text x="48" y="122" font-family="monospace" font-size="18" fill="#334155">Patient: Rajesh Verma (68M) | Wt: 71 kg</text>
  <rect x="48" y="142" width="744" height="44" fill="#fee2e2" stroke="#ef4444" stroke-width="1.5" rx="4"/>
  <text x="64" y="170" font-family="monospace" font-size="19" font-weight="bold" fill="#991b1b">ALLERGY ALERT: SEVERE PENICILLIN ALLERGY (Hives + Wheezing 2021)</text>
  <text x="48" y="224" font-family="monospace" font-size="18" fill="#0f172a">1. Warfarin 5 mg OD (evening) — Atrial Fibrillation</text>
  <text x="48" y="260" font-family="monospace" font-size="18" fill="#0f172a">2. Warfarin 2.5 mg (old clinic slip 11/24 - scratched?)</text>
  <text x="48" y="296" font-family="monospace" font-size="18" fill="#1d4ed8">3. New Urgent Rx (GP today): Amoxicillin 500mg TID x 5d</text>
  <text x="48" y="332" font-family="monospace" font-size="18" fill="#1d4ed8">4. Aspirin 325mg PRN for headache/fever</text>
  <text x="48" y="384" font-family="monospace" font-size="16" fill="#64748b">Stamp smudge near dose #2 — confirm active Warfarin strength with patient.</text>
  <text x="48" y="456" font-family="monospace" font-size="15" fill="#475569">Note attached: "If bleeding gums or dizzy -> go to Emergency immediately"</text>
</svg>`;

const FLOOD_TRAFFIC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="520" viewBox="0 0 840 520">
  <rect width="840" height="520" fill="#0f172a"/>
  <rect x="24" y="24" width="792" height="472" fill="#1e293b" stroke="#38bdf8" stroke-width="2" rx="10"/>
  <text x="48" y="72" font-family="sans-serif" font-size="22" font-weight="bold" fill="#38bdf8">CITIZEN PHOTO + TRAFFIC TELEMETRY SNAPSHOT</text>
  <rect x="48" y="98" width="744" height="190" fill="#0c4a6e" rx="6"/>
  <path d="M48 230 Q 160 205 280 230 T 520 230 T 792 225 L 792 288 L 48 288 Z" fill="#0284c7" opacity="0.85"/>
  <text x="72" y="155" font-family="monospace" font-size="20" font-weight="bold" fill="#f8fafc">WATER LEVEL: KNEE-HIGH (~0.6m) AT SECTOR V UNDERPASS</text>
  <text x="72" y="190" font-family="monospace" font-size="17" fill="#bae6fd">Cars stalled on EM Bypass / Ring Road approach — downed power line?</text>
  <text x="48" y="330" font-family="monospace" font-size="18" fill="#fde047">SOCIAL CHAT RUMOR: "Bridge collapsed" (Unverified — check civic feed)</text>
  <text x="48" y="368" font-family="monospace" font-size="18" fill="#f87171">HOUSEHOLD PRIORITY: Grandmother (79F) on home O2 concentrator (battery 25%)</text>
  <text x="48" y="406" font-family="monospace" font-size="18" fill="#e2e8f0">LOCATION: Salt Lake Sector V, Kolkata</text>
  <text x="48" y="454" font-family="monospace" font-size="15" fill="#94a3b8">Captured from citizen camera + local civic dispatch feed</text>
</svg>`;

const TRAUMA_SCENE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="520" viewBox="0 0 840 520">
  <rect width="840" height="520" fill="#18181b"/>
  <rect x="24" y="24" width="792" height="472" fill="#27272a" stroke="#f59e0b" stroke-width="2" rx="10"/>
  <text x="48" y="72" font-family="sans-serif" font-size="22" font-weight="bold" fill="#fbbf24">BYSTANDER SCENE NOTE &amp; ID WALLET CARD</text>
  <rect x="48" y="102" width="744" height="120" fill="#451a03" stroke="#f59e0b" rx="6"/>
  <text x="68" y="144" font-family="monospace" font-size="19" font-weight="bold" fill="#fef3c7">MOTORCYCLE COLLISION — HELMET CRACKED, RIGHT LEG DEFORMITY</text>
  <text x="68" y="182" font-family="monospace" font-size="17" fill="#fde68a">Rider conscious, groggy (GCS ~13), fuel smell near bike on highway shoulder</text>
  <rect x="48" y="248" width="744" height="180" fill="#1e293b" stroke="#64748b" rx="6"/>
  <text x="68" y="286" font-family="monospace" font-size="18" fill="#f8fafc">WALLET ICE CARD: Arjun Nair (34M) | Blood Group: O-Negative</text>
  <text x="68" y="324" font-family="monospace" font-size="18" fill="#f87171">MEDICAL TAG: Type-1 Diabetic (Insulin Pump) | No known drug allergies</text>
  <text x="68" y="362" font-family="monospace" font-size="18" fill="#93c5fd">ICE Contact: +91-98300-01122 (Spouse: Meera Nair)</text>
  <text x="68" y="400" font-family="monospace" font-size="16" fill="#cbd5e1">Highway Marker: NH-16 Junction, Bengaluru Outer Ring Road</text>
</svg>`;

export const DEMO_SCENARIOS: DemoScenarioDefinition[] = [
  {
    id: "medical-stack-conflict",
    label: "Medical History Stack + Rx Photo",
    badge: "MEDICAL TRIAGE",
    shortDescription:
      "Conflicting handwritten Warfarin doses, hidden Penicillin allergy vs. new Amoxicillin Rx, plus Aspirin bleeding risk.",
    messyTextInput:
      "Voice/Caregiver SOS: My dad Rajesh (68) has a fever and started wheezing slightly. He is super dizzy and his gums are bleeding after taking his morning pills. Yesterday a local clinic gave him Amoxicillin and Aspirin, and I found two different Warfarin slips in his folder—did he double-dose? Where is the nearest ER?",
    contextNotes:
      "Additional messy text snippet from family WhatsApp: 'Remember he had a bad reaction to penicillin shots years ago, check his old St. Jude folder!'",
    defaultLocationQuery: "Kolkata, India",
    defaultCoords: { latitude: 22.5726, longitude: 88.3639 },
    syntheticDocumentTitle: "st_jude_rx_stack.png",
    syntheticDocumentSvg: RX_NOTE_SVG,
    fallbackExtraction: {
      domain: "medical_triage",
      urgency: "CRITICAL_IMMEDIATE",
      headline:
        "Acute bleeding/dizziness with Warfarin dosage conflict and Penicillin-Amoxicillin allergy hazard",
      humanIntent:
        "Caregiver needs immediate safety assessment for a 68M father showing bleeding gums, dizziness, fever, and wheezing after taking potentially conflicting medications, plus immediate ER routing and a verified handoff card.",
      locationQuery: "Kolkata, India",
      recommendedEmergencyNumber: "112",
      extractedFacts: [
        {
          id: "fact-1",
          claim: "Patient Rajesh Verma (68M) experiencing dizziness, bleeding gums, fever, and mild wheezing",
          category: "symptom",
          sourceRef: "text:caregiver_sos",
          confidence: 0.96,
          ambiguousReason: null,
        },
        {
          id: "fact-2",
          claim: "Severe Penicillin allergy (hives + wheezing 2021)",
          category: "allergy",
          sourceRef: "image:st_jude_rx_stack.png",
          confidence: 0.95,
          ambiguousReason: null,
        },
        {
          id: "fact-3",
          claim: "Prescribed Amoxicillin 500mg TID at recent clinic visit",
          category: "medication",
          sourceRef: "image:st_jude_rx_stack.png",
          confidence: 0.94,
          ambiguousReason: null,
        },
        {
          id: "fact-4",
          claim: "Active Warfarin 5 mg OD on discharge sheet vs. older Warfarin 2.5 mg slip with smudge",
          category: "medication",
          sourceRef: "image:st_jude_rx_stack.png",
          confidence: 0.62,
          ambiguousReason: "Conflicting Warfarin slips (5 mg vs 2.5 mg) and possible double-dose reported by caregiver",
        },
        {
          id: "fact-5",
          claim: "Taking Aspirin 325mg PRN alongside Warfarin",
          category: "medication",
          sourceRef: "image:st_jude_rx_stack.png",
          confidence: 0.91,
          ambiguousReason: null,
        },
        {
          id: "fact-6",
          claim: "History of Atrial Fibrillation",
          category: "condition",
          sourceRef: "image:st_jude_rx_stack.png",
          confidence: 0.92,
          ambiguousReason: null,
        },
      ],
      medical: {
        patientSummary: "Rajesh Verma, 68-year-old male (71 kg), Atrial Fibrillation",
        symptoms: ["Bleeding gums", "Dizziness", "Fever", "Mild wheezing"],
        allergies: ["Penicillin (severe: hives + wheezing)"],
        medications: [
          {
            name: "Warfarin",
            dosage: "5 mg",
            frequency: "OD evening",
            sourceRef: "image:st_jude_rx_stack.png",
          },
          {
            name: "Warfarin",
            dosage: "2.5 mg",
            frequency: "Unknown (old slip)",
            sourceRef: "image:st_jude_rx_stack.png",
          },
          {
            name: "Amoxicillin",
            dosage: "500 mg",
            frequency: "TID x 5d",
            sourceRef: "image:st_jude_rx_stack.png",
          },
          {
            name: "Aspirin",
            dosage: "325 mg",
            frequency: "PRN",
            sourceRef: "image:st_jude_rx_stack.png",
          },
        ],
        conditions: ["Atrial Fibrillation"],
      },
      hazards: {
        hazardTypes: [],
        blockedRoutes: [],
        immediateDangers: ["Potential anaphylaxis from Amoxicillin", "Active bleeding while anticoagulated"],
        shelterNeeds: [],
      },
      proposedActions: [
        {
          id: "act-1",
          priority: 1,
          title: "HOLD Amoxicillin & Aspirin Immediately — Call Emergency Services (112)",
          instruction:
            "Do NOT give another dose of Amoxicillin (Penicillin cross-reaction risk with active wheezing) or Aspirin. Call 112/ambulance or proceed immediately to the nearest Emergency Department because gum bleeding + dizziness on Warfarin signals possible internal bleeding/INR spike.",
          targetSystem: "EMS_911_112",
          requiresHumanConfirm: true,
          rationale: "Active bleeding + wheezing + dual medication conflicts detected.",
          sourceRefs: ["image:st_jude_rx_stack.png", "text:caregiver_sos"],
        },
        {
          id: "act-2",
          priority: 2,
          title: "Transmit Verified ER Handoff Card (Allergies & Anticoagulant Alert)",
          instruction:
            "Share the generated QR / FHIR ER Handoff Card with paramedics or triage desk so clinicians immediately see Penicillin allergy, Warfarin + Aspirin co-ingestion, and conflicting Rx slips.",
          targetSystem: "ER_HANDOFF",
          requiresHumanConfirm: true,
          rationale: "Eliminates dangerous verbal miscommunication during emergency triage.",
          sourceRefs: ["image:st_jude_rx_stack.png"],
        },
        {
          id: "act-3",
          priority: 3,
          title: "Confirm Exact Morning Warfarin & Pill Count with Caregiver",
          instruction:
            "Bring all pill bottles and both paper slips to the ER and verify whether 5 mg, 2.5 mg, or both were taken this morning.",
          targetSystem: "PHARMACIST_CHECK",
          requiresHumanConfirm: true,
          rationale: "Smudged 2.5 mg slip conflicts with 5 mg discharge note.",
          sourceRefs: ["image:st_jude_rx_stack.png", "text:caregiver_sos"],
        },
      ],
    },
  },
  {
    id: "flash-flood-evacuation",
    label: "Flash Flood + Traffic + News",
    badge: "DISASTER BRIDGE",
    shortDescription:
      "Rising floodwaters, blocked arterial roads, unverified social rumors, and an elderly oxygen-dependent family member.",
    messyTextInput:
      "SOS: Water is rising inside our ground floor near Salt Lake Sector V! Traffic app says EM Bypass underpass is completely jammed/flooded. WhatsApp groups say a bridge collapsed nearby—is that true? My 79yo grandmother uses an electric oxygen concentrator and our backup battery is down to 25%. Need safe evacuation route and power-capable shelter or hospital NOW.",
    contextNotes:
      "Local news ticker: 'Heavy monsoon squall triggers waterlogging across Sector V and Chingrighata. Municipal pumps deployed; commuters advised to avoid low-lying underpasses.'",
    defaultLocationQuery: "Salt Lake Sector V, Kolkata",
    defaultCoords: { latitude: 22.5735, longitude: 88.4331 },
    syntheticDocumentTitle: "sector_v_flood_snapshot.png",
    syntheticDocumentSvg: FLOOD_TRAFFIC_SVG,
    fallbackExtraction: {
      domain: "multi_domain_crisis",
      urgency: "CRITICAL_IMMEDIATE",
      headline:
        "Flash flood trapping oxygen-dependent senior (25% battery) with flooded underpass route",
      humanIntent:
        "Household needs immediate safe evacuation to a power-backed hospital or shelter before oxygen concentrator battery depletes, bypassing flooded underpasses and possible downed electrical hazards.",
      locationQuery: "Salt Lake Sector V, Kolkata",
      recommendedEmergencyNumber: "112",
      extractedFacts: [
        {
          id: "flood-1",
          claim: "Grandmother (79F) dependent on electric oxygen concentrator with 25% battery remaining",
          category: "condition",
          sourceRef: "image:sector_v_flood_snapshot.png",
          confidence: 0.97,
          ambiguousReason: null,
        },
        {
          id: "flood-2",
          claim: "Knee-high water (~0.6m) flooding Sector V underpass and stalling vehicles on EM Bypass approach",
          category: "route",
          sourceRef: "image:sector_v_flood_snapshot.png",
          confidence: 0.93,
          ambiguousReason: null,
        },
        {
          id: "flood-3",
          claim: "Possible downed power line near flooded cars",
          category: "hazard",
          sourceRef: "image:sector_v_flood_snapshot.png",
          confidence: 0.58,
          ambiguousReason: "Visual/text note indicates uncertainty ('downed power line?') — requires extreme electrical caution",
        },
        {
          id: "flood-4",
          claim: "Social media rumor claiming bridge collapse",
          category: "hazard",
          sourceRef: "image:sector_v_flood_snapshot.png",
          confidence: 0.41,
          ambiguousReason: "Unverified WhatsApp rumor not corroborated by local news ticker",
        },
      ],
      medical: {
        patientSummary: "79-year-old female requiring continuous supplemental oxygen",
        symptoms: ["Oxygen dependency"],
        allergies: [],
        medications: [{ name: "Home Oxygen Therapy", dosage: "Continuous", frequency: "24/7", sourceRef: "text:sos" }],
        conditions: ["Chronic respiratory insufficiency (O2 dependent)"],
      },
      hazards: {
        hazardTypes: ["Urban flash flood", "Electrical water hazard", "Medical power depletion"],
        blockedRoutes: ["Sector V Underpass", "EM Bypass flooded approach"],
        immediateDangers: ["Oxygen battery exhaustion (25%)", "Electrocution risk in standing water"],
        shelterNeeds: ["Hospital or shelter with backup generator / oxygen supply"],
      },
      proposedActions: [
        {
          id: "flood-act-1",
          priority: 1,
          title: "Dispatch Medical-Priority Rescue (112 / Disaster Control) for O2 Patient",
          instruction:
            "Transmit structured CAP SOS with GPS coordinates flagging an oxygen-dependent senior at 25% battery so rescue teams prioritize medical evacuation.",
          targetSystem: "EMS_911_112",
          requiresHumanConfirm: true,
          rationale: "Battery depletion creates an imminent hypoxia emergency.",
          sourceRefs: ["image:sector_v_flood_snapshot.png", "text:sos"],
        },
        {
          id: "flood-act-2",
          priority: 2,
          title: "Route to Nearest Generator-Backed Hospital (Avoid Sector V Underpass)",
          instruction:
            "Use verified nearby hospital list and avoid Sector V Underpass / EM Bypass flooded stretch. Do NOT wade near stalled vehicles due to potential live wires.",
          targetSystem: "EVACUATION_ROUTE",
          requiresHumanConfirm: false,
          rationale: "Live routing and electrical safety precaution.",
          sourceRefs: ["image:sector_v_flood_snapshot.png"],
        },
        {
          id: "flood-act-3",
          priority: 3,
          title: "Verify Unconfirmed Bridge Collapse & Downed Power Line Warning",
          instruction:
            "Treat WhatsApp bridge-collapse rumor as unverified while avoiding all standing water near poles/cars until municipal confirmation.",
          targetSystem: "CIVIC_DISPATCH",
          requiresHumanConfirm: true,
          rationale: "Low-confidence social rumor vs. unconfirmed electrocution hazard.",
          sourceRefs: ["image:sector_v_flood_snapshot.png"],
        },
      ],
    },
  },
  {
    id: "road-trauma-bystander",
    label: "Road Trauma + Bystander Voice",
    badge: "TRAUMA HANDOFF",
    shortDescription:
      "Highway motorcycle crash scene, bystander observation, wallet medical card (T1D + O-Neg), and trauma routing.",
    messyTextInput:
      "Bystander frantic note: Guy on a motorcycle just skidded near NH-16 Outer Ring Road! Helmet cracked, leg looks badly fractured, he's groggy and slurring a little. I smell petrol near the bike. Found a card in his wallet saying Type 1 Diabetic and O-negative blood.",
    contextNotes:
      "Traffic feed: 'Heavy congestion on NH-16 Outer Ring Road service lane near Marathahalli junction due to incident.'",
    defaultLocationQuery: "Outer Ring Road, Bengaluru",
    defaultCoords: { latitude: 12.9562, longitude: 77.7019 },
    syntheticDocumentTitle: "trauma_wallet_ice.png",
    syntheticDocumentSvg: TRAUMA_SCENE_SVG,
    fallbackExtraction: {
      domain: "multi_domain_crisis",
      urgency: "CRITICAL_IMMEDIATE",
      headline:
        "Motorcycle trauma (suspected concussion + leg fracture) with fuel leak hazard & Type-1 Diabetes",
      humanIntent:
        "Bystander needs immediate trauma dispatch, scene-safety guidance (fuel fire + spinal immobilization), nearest trauma center identification, and notification of spouse/ICE contact.",
      locationQuery: "Outer Ring Road, Bengaluru",
      recommendedEmergencyNumber: "112",
      extractedFacts: [
        {
          id: "trauma-1",
          claim: "Arjun Nair (34M) involved in motorcycle collision with cracked helmet and GCS ~13 (groggy)",
          category: "symptom",
          sourceRef: "image:trauma_wallet_ice.png",
          confidence: 0.94,
          ambiguousReason: null,
        },
        {
          id: "trauma-2",
          claim: "Visible right leg deformity (suspected fracture)",
          category: "symptom",
          sourceRef: "image:trauma_wallet_ice.png",
          confidence: 0.92,
          ambiguousReason: null,
        },
        {
          id: "trauma-3",
          claim: "Type-1 Diabetic on insulin pump; Blood group O-Negative",
          category: "condition",
          sourceRef: "image:trauma_wallet_ice.png",
          confidence: 0.98,
          ambiguousReason: null,
        },
        {
          id: "trauma-4",
          claim: "Fuel smell reported near downed motorcycle on highway shoulder",
          category: "hazard",
          sourceRef: "text:bystander_sos",
          confidence: 0.89,
          ambiguousReason: null,
        },
      ],
      medical: {
        patientSummary: "Arjun Nair, 34M, Type-1 Diabetes (Insulin Pump), O-Negative",
        symptoms: ["Head impact / groggy (GCS ~13)", "Right leg deformity"],
        allergies: ["No known drug allergies (per wallet card)"],
        medications: [
          {
            name: "Insulin (Pump)",
            dosage: "Continuous basal",
            frequency: "Pump-managed",
            sourceRef: "image:trauma_wallet_ice.png",
          },
        ],
        conditions: ["Type-1 Diabetes Mellitus", "Suspected TBI / Concussion", "Suspected Femur/Tibia Fracture"],
      },
      hazards: {
        hazardTypes: ["Post-crash fuel leak", "Highway traffic impact risk"],
        blockedRoutes: ["NH-16 Outer Ring Road service lane"],
        immediateDangers: ["Ignition risk from leaking fuel", "Secondary spinal injury if moved improperly"],
        shelterNeeds: [],
      },
      proposedActions: [
        {
          id: "trauma-act-1",
          priority: 1,
          title: "Call 112 / Trauma Ambulance — Keep Patient Still (C-Spine Precaution)",
          instruction:
            "Do NOT remove the helmet or move the rider unless fire spreads. Keep bystanders and cigarettes/sparks away from leaking fuel while signaling traffic.",
          targetSystem: "EMS_911_112",
          requiresHumanConfirm: false,
          rationale: "Cracked helmet + GCS 13 requires spinal immobilization; fuel leak creates fire risk.",
          sourceRefs: ["image:trauma_wallet_ice.png", "text:bystander_sos"],
        },
        {
          id: "trauma-act-2",
          priority: 2,
          title: "Pre-Alert Trauma ER (O-Negative Blood + Type-1 Insulin Pump + Grogginess)",
          instruction:
            "Send ATMIST/FHIR handoff card so EMS checks blood glucose immediately (hypoglycemia can mimic concussion) and prepares O-Negative blood if hemorrhagic shock develops.",
          targetSystem: "ER_HANDOFF",
          requiresHumanConfirm: true,
          rationale: "Insulin pump + altered consciousness requires rapid glucose differentiation.",
          sourceRefs: ["image:trauma_wallet_ice.png"],
        },
      ],
    },
  },
];

export function getDemoScenarioById(id: string | null | undefined): DemoScenarioDefinition | undefined {
  if (!id) return undefined;
  return DEMO_SCENARIOS.find((s) => s.id === id);
}
