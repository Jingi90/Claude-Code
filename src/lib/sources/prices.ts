import { prisma } from "../db";
import { env } from "../env";
import { POKEMON_WATCHLIST, MTG_WATCHLIST } from "./watchlist";
import type { RawCandidate } from "./types";

interface PricePoint {
  cardKey: string;
  cardName: string;
  game: string;
  source: string;
  price: number;
  currency: string;
  extra?: Record<string, unknown>;
}

// ---------------------------------------------------------- Pokémon TCG API

async function fetchPokemonPrices(): Promise<PricePoint[]> {
  const points: PricePoint[] = [];
  for (const name of POKEMON_WATCHLIST) {
    try {
      const url = `https://api.pokemontcg.io/v2/cards?q=${encodeURIComponent(`name:"${name}"`)}&orderBy=-set.releaseDate&pageSize=1`;
      const res = await fetch(url, {
        headers: process.env.POKEMONTCG_API_KEY
          ? { "X-Api-Key": process.env.POKEMONTCG_API_KEY }
          : {},
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        data: {
          id: string;
          name: string;
          set?: { name?: string };
          cardmarket?: { prices?: { trendPrice?: number } };
          tcgplayer?: { prices?: Record<string, { market?: number }> };
        }[];
      };
      const card = data.data?.[0];
      if (!card) continue;
      const trend =
        card.cardmarket?.prices?.trendPrice ??
        Object.values(card.tcgplayer?.prices ?? {})[0]?.market;
      if (typeof trend !== "number") continue;
      points.push({
        cardKey: `pokemon:${card.id}`,
        cardName: `${card.name}${card.set?.name ? ` (${card.set.name})` : ""}`,
        game: "Pokémon TCG",
        source: "pokemontcg.io",
        price: trend,
        currency: card.cardmarket?.prices?.trendPrice ? "EUR" : "USD",
      });
    } catch (err) {
      console.warn(`Pokémon-Preisabruf fehlgeschlagen für "${name}":`, err);
    }
  }
  return points;
}

// ---------------------------------------------------------------- Scryfall

async function fetchMtgPrices(): Promise<PricePoint[]> {
  const points: PricePoint[] = [];
  for (const name of MTG_WATCHLIST) {
    try {
      const res = await fetch(
        `https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(name)}`,
        { headers: { "User-Agent": "cardclip-studio/0.1" } },
      );
      if (!res.ok) continue;
      const card = (await res.json()) as {
        id: string;
        name: string;
        set_name?: string;
        prices?: { eur?: string | null; usd?: string | null };
      };
      const eur = card.prices?.eur ? Number(card.prices.eur) : null;
      const usd = card.prices?.usd ? Number(card.prices.usd) : null;
      const price = eur ?? usd;
      if (price === null || !Number.isFinite(price)) continue;
      points.push({
        cardKey: `mtg:${card.id}`,
        cardName: `${card.name}${card.set_name ? ` (${card.set_name})` : ""}`,
        game: "Magic: The Gathering",
        source: "scryfall.com",
        price,
        currency: eur !== null ? "EUR" : "USD",
      });
      // Scryfall bittet um 50-100ms Pause zwischen Requests
      await new Promise((r) => setTimeout(r, 120));
    } catch (err) {
      console.warn(`Scryfall-Preisabruf fehlgeschlagen für "${name}":`, err);
    }
  }
  return points;
}

/**
 * Preis- und Marktdaten-Quelle: speichert Snapshots und erkennt
 * Preisbewegungen gegenüber dem ältesten Snapshot der letzten 7 Tage.
 */
export async function priceCandidates(): Promise<RawCandidate[]> {
  const points = [...(await fetchPokemonPrices()), ...(await fetchMtgPrices())];
  const candidates: RawCandidate[] = [];
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);

  for (const p of points) {
    const reference = await prisma.priceSnapshot.findFirst({
      where: { cardKey: p.cardKey, capturedAt: { gte: weekAgo } },
      orderBy: { capturedAt: "asc" },
    });

    await prisma.priceSnapshot.create({
      data: {
        cardKey: p.cardKey,
        cardName: p.cardName,
        game: p.game,
        source: p.source,
        price: p.price,
        currency: p.currency,
      },
    });

    if (!reference || reference.price <= 0) continue;
    const changePct = ((p.price - reference.price) / reference.price) * 100;
    if (Math.abs(changePct) < env.priceMoveThresholdPct) continue;

    const direction = changePct > 0 ? "gestiegen" : "gefallen";
    candidates.push({
      title: `${p.cardName} ist diese Woche ${Math.abs(Math.round(changePct))} % ${direction} – warum?`,
      angle:
        changePct > 0
          ? "Preissprung einordnen: Was treibt die Nachfrage?"
          : "Preisrutsch einordnen: Kaufchance oder Warnsignal?",
      source: "PRICE_MOVEMENT",
      signal: {
        cardKey: p.cardKey,
        cardName: p.cardName,
        game: p.game,
        dataSource: p.source,
        priceNow: p.price,
        priceBefore: reference.price,
        currency: p.currency,
        changePct: Math.round(changePct * 10) / 10,
        window: "7d",
      },
    });
  }
  return candidates;
}
