import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const DispatchRequestSchema = z.object({
  requestId: z.string().min(1),
  channel: z.enum(["CAD_CAP_WEBHOOK", "ER_FHIR_HANDOFF", "CIVIC_DISPATCH"]),
  confirmedActionIds: z.array(z.string()),
  requiredConfirmationIds: z.array(z.string()),
  humanAcknowledgedConflicts: z.boolean(),
  hasCriticalConflicts: z.boolean(),
  payload: z.record(z.unknown()),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = DispatchRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid dispatch payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Human-in-the-loop safety gate: reject dispatch if critical conflicts or required confirmations are unacknowledged
    if (data.hasCriticalConflicts && !data.humanAcknowledgedConflicts) {
      return NextResponse.json(
        {
          error:
            "Human safety gate blocked dispatch: critical conflicts must be acknowledged before transmitting to external systems.",
        },
        { status: 409 }
      );
    }

    const missingConfirmations = data.requiredConfirmationIds.filter(
      (id) => !data.confirmedActionIds.includes(id)
    );
    if (missingConfirmations.length > 0) {
      return NextResponse.json(
        {
          error: `Human safety gate blocked dispatch: confirm flagged action(s) [${missingConfirmations.join(", ")}] first.`,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      dispatchId: `DSP-${randomUUID().slice(0, 8).toUpperCase()}`,
      requestId: data.requestId,
      channel: data.channel,
      status: "DISPATCH_ACCEPTED_SIMULATED",
      transmittedAt: new Date().toISOString(),
      confirmedCount: data.confirmedActionIds.length,
      summary: `Structured ${data.channel} packet verified by human operator and staged for complex system handoff.`,
      echoedProtocol: data.payload.protocol ?? data.payload.resourceType ?? "AEGIS-BRIDGE",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: `Dispatch handler error: ${err instanceof Error ? err.message : "Unknown error"}`,
      },
      { status: 500 }
    );
  }
}
