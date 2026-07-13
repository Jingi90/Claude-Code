import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../env";
import type { Scene } from "../anthropic";

/**
 * Bildquelle "openai": generiert pro Szene ein Hochformat-Bild
 * über die OpenAI Images API (gpt-image-1).
 */
export async function openaiImage(
  scene: Scene,
  sceneIndex: number,
  workDir: string,
): Promise<string> {
  if (!env.openaiApiKey) {
    throw new Error("OPENAI_API_KEY fehlt für IMAGE_PROVIDER=openai.");
  }
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-image-1",
      prompt: `${scene.imagePrompt}. Vertical 9:16 composition, no text overlays, no watermarks.`,
      size: "1024x1536",
      n: 1,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`OpenAI-Images-Fehler ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as { data: { b64_json: string }[] };
  const out = path.join(workDir, `scene-${sceneIndex}-ai.png`);
  await fs.writeFile(out, Buffer.from(data.data[0].b64_json, "base64"));
  return out;
}
