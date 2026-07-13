import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { Platform } from "@prisma/client";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    name?: string;
    platform?: Platform;
    niche?: string;
    promptStyle?: string;
    voiceId?: string;
    postingTimes?: string[];
    maxUploadsPerDay?: number;
    videosPerDay?: number;
    autoApprove?: boolean;
  };
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name fehlt" }, { status: 400 });
  }

  const channel = await prisma.channel.create({
    data: {
      name: body.name.trim(),
      platform: body.platform ?? "YOUTUBE",
      niche: body.niche?.trim() || "Trading Cards",
      promptStyle: body.promptStyle?.trim() || undefined,
      voiceId: body.voiceId?.trim() || null,
      postingTimes: body.postingTimes?.length ? body.postingTimes : undefined,
      // Anti-Spam: Limit hart auf 1-10 begrenzen
      maxUploadsPerDay: Math.min(Math.max(body.maxUploadsPerDay ?? 3, 1), 10),
      videosPerDay: Math.min(Math.max(body.videosPerDay ?? 1, 0), 10),
      autoApprove: body.autoApprove ?? false,
    },
  });
  return NextResponse.json(channel);
}
