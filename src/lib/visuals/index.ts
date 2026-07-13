import { env } from "../env";
import type { Scene } from "../anthropic";
import { libraryImage } from "./assetLibrary";
import { placeholderImage } from "./placeholder";
import { openaiImage } from "./openai";

/**
 * Austauschbare Bildquelle: liefert pro Szene den Pfad zu einem 9:16-Bild.
 * Provider via IMAGE_PROVIDER wählbar; fällt bei Fehlern auf Platzhalter zurück.
 */
export interface ImageSource {
  (scene: Scene, sceneIndex: number, workDir: string): Promise<string>;
}

const providers: Record<string, ImageSource> = {
  library: libraryImage,
  placeholder: placeholderImage,
  openai: openaiImage,
};

export async function sceneImage(
  scene: Scene,
  sceneIndex: number,
  workDir: string,
): Promise<string> {
  const provider = providers[env.imageProvider] ?? placeholderImage;
  try {
    return await provider(scene, sceneIndex, workDir);
  } catch (err) {
    console.warn(
      `Bildquelle "${env.imageProvider}" fehlgeschlagen (Szene ${sceneIndex}), nutze Platzhalter:`,
      err,
    );
    return placeholderImage(scene, sceneIndex, workDir);
  }
}
