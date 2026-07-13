import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../env";
import type { Scene } from "../anthropic";
import { placeholderImage } from "./placeholder";

const EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

/**
 * Bildquelle "library": matcht Szenen-Tags gegen Dateinamen in der
 * eigenen Foto-Bibliothek (ASSET_LIBRARY_DIR). Dateinamen dienen als Tags,
 * z. B. "charizard-base-set-psa10.jpg".
 */
export async function libraryImage(
  scene: Scene,
  sceneIndex: number,
  workDir: string,
): Promise<string> {
  const dir = env.assetLibraryDir;
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir)).filter((f) =>
      EXTENSIONS.has(path.extname(f).toLowerCase()),
    );
  } catch {
    files = [];
  }
  if (files.length === 0) return placeholderImage(scene, sceneIndex, workDir);

  const tags = scene.imageTags.map((t) => t.toLowerCase());
  let best: { file: string; hits: number } | null = null;
  for (const file of files) {
    const name = file.toLowerCase();
    const hits = tags.filter((t) => name.includes(t.replace(/\s+/g, "-")) || name.includes(t)).length;
    if (!best || hits > best.hits) best = { file, hits };
  }
  if (!best || best.hits === 0) {
    // Kein Tag-Treffer: deterministisch rotieren statt immer dasselbe Bild
    return path.join(dir, files[sceneIndex % files.length]);
  }
  return path.join(dir, best.file);
}
