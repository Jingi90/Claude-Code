import path from "node:path";
import type { Scene } from "../anthropic";
import { runFfmpeg } from "../render/ffmpeg";

const GRADIENTS = [
  ["0x1a1a2e", "0x16213e"],
  ["0x2d132c", "0x801336"],
  ["0x0f3443", "0x34e89e"],
  ["0x232526", "0x414345"],
  ["0x1f1c2c", "0x928dab"],
];

function escapeDrawtext(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/,/g, "\\,")
    .replace(/[[\]]/g, "")
    .replace(/'/g, "’")
    .replace(/%/g, "\\%");
}

/**
 * Bildquelle "placeholder": erzeugt ohne externe API ein stilisiertes
 * 1080x1920-Hintergrundbild mit dem Szenen-Schlagwort via FFmpeg.
 */
export async function placeholderImage(
  scene: Scene,
  sceneIndex: number,
  workDir: string,
): Promise<string> {
  const [c1, c2] = GRADIENTS[sceneIndex % GRADIENTS.length];
  const label = escapeDrawtext(
    (scene.imageTags[0] ?? "Trading Cards").slice(0, 28),
  );
  const out = path.join(workDir, `scene-${sceneIndex}-placeholder.png`);
  const filter =
    `gradients=s=1080x1920:c0=${c1}:c1=${c2}:x0=0:y0=0:x1=1080:y1=1920,` +
    `drawtext=text='${label}':fontcolor=white@0.9:fontsize=72:x=(w-text_w)/2:y=(h-text_h)/2:font=DejaVu Sans`;
  await runFfmpeg([
    "-y",
    "-f",
    "lavfi",
    "-i",
    filter,
    "-frames:v",
    "1",
    out,
  ]);
  return out;
}
