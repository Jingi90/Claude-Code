import { NextResponse } from "next/server";
import { approveVideo, rejectVideo } from "@/lib/review";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const body = (await req.json()) as { action?: "approve" | "reject" };

  try {
    if (body.action === "approve") {
      const slot = await approveVideo(id);
      return NextResponse.json({ ok: true, scheduledAt: slot.toISOString() });
    }
    if (body.action === "reject") {
      await rejectVideo(id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "action muss approve|reject sein" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unbekannter Fehler" },
      { status: 400 },
    );
  }
}
