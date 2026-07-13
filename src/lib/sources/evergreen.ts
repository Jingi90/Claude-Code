import { prisma } from "../db";
import { generateEvergreenIdeas, hasAnthropic } from "../anthropic";
import type { RawCandidate } from "./types";

const STATIC_FALLBACK: { title: string; angle: string }[] = [
  {
    title: "5 Anfängerfehler beim Karten-Sammeln, die dich Geld kosten",
    angle: "Anfängerfehler-Format",
  },
  {
    title: "PSA vs. CGC: Welches Grading lohnt sich 2026 wirklich?",
    angle: "Grading erklärt",
  },
  {
    title: "So erkennst du gefälschte Karten in 30 Sekunden",
    angle: "Fälschungen erkennen",
  },
  {
    title: "Top-Loader, Sleeves, Binder: So lagerst du Karten richtig",
    angle: "Aufbewahrungs-Tipps",
  },
  {
    title: "Die Geschichte der teuersten Trading Card der Welt",
    angle: "Karten-Geschichte",
  },
];

/**
 * Evergreen-Generator: wöchentlich neue Ideen aus festen Formaten.
 * Läuft nur montags voll durch, damit es ein Wochen-Rhythmus bleibt.
 */
export async function evergreenCandidates(force = false): Promise<RawCandidate[]> {
  const isMonday = new Date().getDay() === 1;
  if (!isMonday && !force) return [];

  if (!hasAnthropic()) {
    return STATIC_FALLBACK.map((f) => ({
      ...f,
      source: "EVERGREEN" as const,
      signal: { format: f.angle },
    }));
  }

  const existing = await prisma.idea.findMany({
    where: { source: "EVERGREEN" },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { title: true },
  });
  const ideas = await generateEvergreenIdeas(
    6,
    existing.map((i) => i.title),
  );
  return ideas.map((i) => ({
    title: i.title,
    angle: i.angle,
    source: "EVERGREEN" as const,
    signal: { format: i.format },
  }));
}
