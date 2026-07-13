import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../env";
import type { StylePreset } from "./variation";

export function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args]);
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exit ${code}: ${stderr.slice(-2000)}`));
    });
  });
}

export interface RenderScene {
  imagePath: string;
  audioPath: string;
  duration: number;
}

const FPS = 25;
const W = 1080;
const H = 1920;

function kenBurns(preset: StylePreset, duration: number): string {
  const frames = Math.max(1, Math.round(duration * FPS));
  const z =
    preset.zoomDirection === "in"
      ? `min(1+(${preset.zoomAmount}-1)*on/${frames},${preset.zoomAmount})`
      : `max(${preset.zoomAmount}-(${preset.zoomAmount}-1)*on/${frames},1)`;
  const x =
    preset.panX === 0
      ? "iw/2-(iw/zoom/2)"
      : preset.panX > 0
        ? `(iw-iw/zoom)*on/${frames}`
        : `(iw-iw/zoom)*(1-on/${frames})`;
  const y =
    preset.panY === 0
      ? "ih/2-(ih/zoom/2)"
      : preset.panY > 0
        ? `(ih-ih/zoom)*on/${frames}`
        : `(ih-ih/zoom)*(1-on/${frames})`;
  return `zoompan=z='${z}':x='${x}':y='${y}':d=${frames}:s=${W}x${H}:fps=${FPS}`;
}

function escapeFilterPath(p: string): string {
  // Pfad-Escaping für den ass=-Filter (':' und '\' sind Filter-Metazeichen)
  return p.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

async function pickMusic(): Promise<string | null> {
  try {
    const files = (await fs.readdir(env.musicDir)).filter((f) =>
      /\.(mp3|m4a|wav|ogg)$/i.test(f),
    );
    if (files.length === 0) return null;
    return path.join(env.musicDir, files[Math.floor(Math.random() * files.length)]);
  } catch {
    return null;
  }
}

/**
 * Fügt Szenenbilder (Ken-Burns), Voiceover, animierte ASS-Untertitel und
 * lizenzfreie Musik zu einem 9:16-MP4 (1080x1920, H.264/AAC) zusammen.
 */
export async function renderVideo(opts: {
  scenes: RenderScene[];
  assPath: string;
  outPath: string;
  preset: StylePreset;
}): Promise<void> {
  const { scenes, assPath, outPath, preset } = opts;
  if (scenes.length === 0) throw new Error("Keine Szenen zum Rendern.");

  const music = await pickMusic();

  const args: string[] = ["-y"];
  for (const s of scenes) {
    args.push("-i", s.imagePath);
  }
  for (const s of scenes) {
    args.push("-i", s.audioPath);
  }
  if (music) {
    args.push("-stream_loop", "-1", "-i", music);
  }

  const n = scenes.length;
  const filters: string[] = [];
  for (let i = 0; i < n; i++) {
    const s = scenes[i];
    filters.push(
      `[${i}:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},` +
        `${kenBurns(preset, s.duration)},` +
        `eq=saturation=${preset.saturation}:contrast=${preset.contrast},setsar=1[v${i}]`,
    );
  }
  filters.push(
    `${scenes.map((_, i) => `[v${i}]`).join("")}concat=n=${n}:v=1:a=0[vcat]`,
  );
  filters.push(`[vcat]ass='${escapeFilterPath(assPath)}'[vout]`);
  filters.push(
    `${scenes.map((_, i) => `[${n + i}:a]`).join("")}concat=n=${n}:v=0:a=1[voice]`,
  );
  if (music) {
    filters.push(`[${2 * n}:a]volume=0.12[bgm]`);
    filters.push(
      `[voice][bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]`,
    );
  }

  args.push(
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[vout]",
    "-map",
    music ? "[aout]" : "[voice]",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "21",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-shortest",
    "-movflags",
    "+faststart",
    outPath,
  );

  await runFfmpeg(args);
}
