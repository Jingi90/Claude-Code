import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { id } = await params;
  const body = (await req.json()) as Partial<{
    name: string;
    niche: string;
    promptStyle: string;
    voiceId: string | null;
    postingTimes: string[];
    maxUploadsPerDay: number;
    videosPerDay: number;
    autoApprove: boolean;
    active: boolean;
    privacyStatus: string;
  }>;

  const channel = await prisma.channel.update({
    where: { id },
    data: {
      ...body,
      maxUploadsPerDay:
        body.maxUploadsPerDay !== undefined
          ? Math.min(Math.max(body.maxUploadsPerDay, 1), 10)
          : undefined,
    },
  });
  return NextResponse.json(channel);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.channel.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
