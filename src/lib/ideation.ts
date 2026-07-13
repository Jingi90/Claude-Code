import { prisma } from "./db";
import { env } from "./env";
import { scoreIdeas } from "./anthropic";
import { cosine, DUPLICATE_THRESHOLD, embed } from "./embeddings";
import { priceCandidates } from "./sources/prices";
import { redditCandidates } from "./sources/reddit";
import { releaseCandidates, scrapeReleases } from "./sources/releases";
import { evergreenCandidates } from "./sources/evergreen";
import type { RawCandidate } from "./sources/types";

/**
 * Täglicher Ideation-Lauf:
 * 1. Kandidaten aus allen Quellen sammeln
 * 2. Embedding-basierter Duplikat-Check (gegen Backlog + bereits produzierte Ideen)
 * 3. LLM-Scoring (Aktualität / Viralität / Nischen-Fit)
 * 4. Ins Backlog schreiben
 */
export async function runIdeation(): Promise<{ added: number; skipped: number }> {
  await scrapeReleases();

  const settled = await Promise.allSettled([
    priceCandidates(),
    releaseCandidates(),
    redditCandidates(),
    evergreenCandidates(),
  ]);
  const candidates: RawCandidate[] = settled.flatMap((s) =>
    s.status === "fulfilled" ? s.value : [],
  );
  for (const s of settled) {
    if (s.status === "rejected") console.warn("Ideen-Quelle fehlgeschlagen:", s.reason);
  }
  if (candidates.length === 0) return { added: 0, skipped: 0 };

  // Bestehende Ideen für den Duplikat-Check laden
  const existing = await prisma.idea.findMany({
    where: { embedding: { not: null as never } },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: { id: true, status: true, producedAt: true, embedding: true },
  });
  const repeatCutoff = new Date(
    Date.now() - env.repeatAfterDays * 24 * 3600 * 1000,
  );

  const accepted: { candidate: RawCandidate; embedding: number[] }[] = [];
  let skipped = 0;

  for (const candidate of candidates) {
    const vector = await embed(`${candidate.title} ${candidate.angle ?? ""}`);

    const duplicateOfBatch = accepted.some(
      (a) => cosine(a.embedding, vector) >= DUPLICATE_THRESHOLD,
    );
    if (duplicateOfBatch) {
      skipped++;
      continue;
    }

    let duplicate = false;
    for (const ex of existing) {
      const exVec = ex.embedding as number[] | null;
      if (!exVec || cosine(exVec, vector) < DUPLICATE_THRESHOLD) continue;
      // Bereits produzierte, ähnliche Ideen dürfen nach REPEAT_AFTER_DAYS
      // mit anderem Blickwinkel erneut ins Backlog – alles andere ist Duplikat.
      const isOldEnoughRepeat =
        ex.status === "PRODUCED" &&
        ex.producedAt !== null &&
        ex.producedAt < repeatCutoff;
      if (!isOldEnoughRepeat) {
        duplicate = true;
        break;
      }
      candidate.angle = candidate.angle
        ? `${candidate.angle} (neuer Blickwinkel, Thema bereits früher behandelt)`
        : "Neuer Blickwinkel auf ein bereits behandeltes Thema";
    }
    if (duplicate) {
      skipped++;
      continue;
    }

    accepted.push({ candidate, embedding: vector });
  }

  if (accepted.length === 0) return { added: 0, skipped };

  const scores = await scoreIdeas(
    accepted.map((a) => ({
      title: a.candidate.title,
      angle: a.candidate.angle,
      source: a.candidate.source,
    })),
  );
  const scoreByIndex = new Map(scores.map((s) => [s.index, s]));

  for (let i = 0; i < accepted.length; i++) {
    const { candidate, embedding } = accepted[i];
    const s = scoreByIndex.get(i);
    await prisma.idea.create({
      data: {
        title: candidate.title,
        angle: candidate.angle ?? null,
        source: candidate.source,
        signal: (candidate.signal ?? {}) as object,
        score: s?.score ?? 5,
        scoreBreakdown: s
          ? {
              aktualitaet: s.aktualitaet,
              viralitaet: s.viralitaet,
              nischenFit: s.nischenFit,
            }
          : undefined,
        embedding,
      },
    });
  }

  return { added: accepted.length, skipped };
}
