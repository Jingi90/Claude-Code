import { NextResponse } from "next/server";
import { buildAuthUrl } from "@/lib/platforms/youtube";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const channelId = url.searchParams.get("channelId");
  if (!channelId) {
    return NextResponse.json({ error: "channelId fehlt" }, { status: 400 });
  }
  try {
    return NextResponse.redirect(buildAuthUrl(channelId));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "OAuth-Konfiguration fehlt" },
      { status: 500 },
    );
  }
}
