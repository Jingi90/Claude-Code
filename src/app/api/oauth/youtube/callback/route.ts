import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { handleCallback } from "@/lib/platforms/youtube";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const channelId = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(`${env.appUrl}/channels?oauth=denied`);
  }
  if (!code || !channelId) {
    return NextResponse.json({ error: "code/state fehlen" }, { status: 400 });
  }

  try {
    await handleCallback(code, channelId);
    return NextResponse.redirect(`${env.appUrl}/channels?oauth=ok`);
  } catch (err) {
    console.error("YouTube-OAuth-Callback fehlgeschlagen:", err);
    return NextResponse.redirect(`${env.appUrl}/channels?oauth=failed`);
  }
}
