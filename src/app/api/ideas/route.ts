import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { embed } from "@/lib/embeddings";

export async function POST(req: Request) {
  const body = (await req.json()) as { title?: string; angle?: string };
  if (!body.title?.trim()) {
    return NextResponse.json({ error: "title fehlt" }, { status: 400 });
  }
  const embedding = await embed(`${body.title} ${body.angle ?? ""}`).catch(() => null);
  const idea = await prisma.idea.create({
    data: {
      title: body.title.trim(),
      angle: body.angle?.trim() || null,
      source: "MANUAL",
      score: 8, // manuell angelegte Ideen priorisieren
      embedding: embedding ?? undefined,
    },
  });
  return NextResponse.json(idea);
}
