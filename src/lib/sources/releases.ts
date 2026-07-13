import { prisma } from "../db";
import { env } from "../env";
import { extractReleasesFromHtml, hasAnthropic } from "../anthropic";
import type { RawCandidate } from "./types";

/**
 * Scraped konfigurierte Release-Seiten und extrahiert Termine per LLM
 * in die ReleaseEvent-Tabelle (zusätzlich zur manuellen Pflege).
 */
export async function scrapeReleases(): Promise<void> {
  if (!hasAnthropic() || env.releaseScrapeUrls.length === 0) return;
  for (const url of env.releaseScrapeUrls) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "cardclip-studio/0.1" },
      });
      if (!res.ok) continue;
      const html = await res.text();
      const releases = await extractReleasesFromHtml(url, html);
      for (const r of releases) {
        const date = new Date(r.dateIso);
        if (Number.isNaN(date.getTime()) || date < new Date()) continue;
        await prisma.releaseEvent.upsert({
          where: { name_date: { name: r.name, date } },
          create: {
            name: r.name,
            game: r.game,
            type: r.type,
            date,
            source: "scrape",
            url,
          },
          update: {},
        });
      }
    } catch (err) {
      console.warn(`Release-Scraping fehlgeschlagen für ${url}:`, err);
    }
  }
}

/**
 * Generiert Countdown-/Preview-/Pull-Rate-Ideen aus dem Release-Kalender.
 */
export async function releaseCandidates(): Promise<RawCandidate[]> {
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 3600 * 1000);
  const events = await prisma.releaseEvent.findMany({
    where: { date: { gte: now, lte: in30Days } },
    orderBy: { date: "asc" },
    take: 20,
  });

  const candidates: RawCandidate[] = [];
  for (const ev of events) {
    const days = Math.ceil((ev.date.getTime() - now.getTime()) / (24 * 3600 * 1000));
    const signal = {
      eventName: ev.name,
      game: ev.game,
      type: ev.type,
      date: ev.date.toISOString().slice(0, 10),
      daysUntil: days,
      url: ev.url,
    };
    if (ev.type === "set_release") {
      candidates.push({
        title: `Noch ${days} Tage bis ${ev.name}: Das musst du vorher wissen`,
        angle: "Countdown/Preview: wichtigste Karten, Pull-Raten, lohnt sich das Set?",
        source: "RELEASE_EVENT",
        signal,
      });
      if (days <= 7) {
        candidates.push({
          title: `${ev.name} erscheint diese Woche – Pull-Raten & Chase Cards`,
          angle: "Kurz vor Release: Chase Cards und realistische Erwartungen",
          source: "RELEASE_EVENT",
          signal,
        });
      }
    } else {
      candidates.push({
        title: `${ev.name} steht an: Welche Karten das Meta-Turnier bewegt`,
        angle: "Event-Vorschau mit Blick auf mögliche Preiseffekte",
        source: "RELEASE_EVENT",
        signal,
      });
    }
  }
  return candidates;
}
