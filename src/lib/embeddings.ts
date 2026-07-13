import { env } from "./env";

/**
 * Embedding für den Duplikat-Check von Ideen.
 * Mit VOYAGE_API_KEY: Voyage AI (voyage-3-lite).
 * Ohne Key: lokaler Trigramm-Hash-Vektor (grob, aber deterministisch und offline).
 */
export async function embed(text: string): Promise<number[]> {
  if (env.voyageApiKey) {
    const res = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.voyageApiKey}`,
      },
      body: JSON.stringify({ model: "voyage-3-lite", input: [text] }),
    });
    if (!res.ok) {
      throw new Error(`Voyage-Embedding fehlgeschlagen: ${res.status}`);
    }
    const data = (await res.json()) as { data: { embedding: number[] }[] };
    return data.data[0].embedding;
  }
  return trigramVector(text);
}

const DIM = 512;

function trigramVector(text: string): number[] {
  const v = new Array<number>(DIM).fill(0);
  const norm = text.toLowerCase().replace(/[^a-z0-9äöüß ]/g, "");
  for (let i = 0; i < norm.length - 2; i++) {
    const tri = norm.slice(i, i + 3);
    let h = 2166136261;
    for (const ch of tri) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    v[Math.abs(h) % DIM] += 1;
  }
  const len = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => x / len);
}

export function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

/** Ab dieser Ähnlichkeit gilt eine Idee als Duplikat. */
export const DUPLICATE_THRESHOLD = 0.86;
