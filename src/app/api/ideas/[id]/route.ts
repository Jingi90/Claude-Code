import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { id } = await params;
  const body = (await req.json()) as { pinned?: boolean };
  const idea = await prisma.idea.update({
    where: { id },
    data: { pinned: body.pinned },
  });
  return NextResponse.json(idea);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.idea.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
