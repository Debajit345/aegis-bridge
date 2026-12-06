import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST as dispatchPost } from "@/app/api/dispatch/route";
import { POST as triagePost } from "@/app/api/triage/route";

describe("API routes", () => {
  it("POST /api/triage rejects completely empty submissions with 400", async () => {
    const formData = new FormData();
    const req = new NextRequest("http://localhost:3000/api/triage", {
      method: "POST",
      body: formData,
    });

    const res = await triagePost(req);
    expect(res.status).toBe(400);
  });

  it("POST /api/triage rejects more than 8 attachments with 400", async () => {
    const formData = new FormData();
    formData.append("messyText", "Too many files");
    for (let i = 0; i < 9; i++) {
      formData.append("files", new File(["hello"], `file_${i}.txt`, { type: "text/plain" }));
    }
    const req = new NextRequest("http://localhost:3000/api/triage", {
      method: "POST",
      body: formData,
    });

    const res = await triagePost(req);
    expect(res.status).toBe(400);
  });

  it("POST /api/dispatch blocks transmission when critical conflicts or actions are unconfirmed", async () => {
    const blockedReq = new NextRequest("http://localhost:3000/api/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: "REQ1",
        channel: "CAD_CAP_WEBHOOK",
        confirmedActionIds: [],
        requiredConfirmationIds: ["act-1"],
        humanAcknowledgedConflicts: false,
        hasCriticalConflicts: true,
        payload: { protocol: "CAP-1.2" },
      }),
    });

    const blockedRes = await dispatchPost(blockedReq);
    expect(blockedRes.status).toBe(409);

    const allowedReq = new NextRequest("http://localhost:3000/api/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: "REQ1",
        channel: "CAD_CAP_WEBHOOK",
        confirmedActionIds: ["act-1"],
        requiredConfirmationIds: ["act-1"],
        humanAcknowledgedConflicts: true,
        hasCriticalConflicts: true,
        payload: { protocol: "CAP-1.2" },
      }),
    });

    const allowedRes = await dispatchPost(allowedReq);
    expect(allowedRes.status).toBe(200);
    const json = (await allowedRes.json()) as { status: string; dispatchId: string };
    expect(json.status).toBe("DISPATCH_ACCEPTED_SIMULATED");
    expect(json.dispatchId).toMatch(/^DSP-/);
  });
});
