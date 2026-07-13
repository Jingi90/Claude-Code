import type { Alignment } from "../tts/elevenlabs";
import type { StylePreset } from "./variation";

interface Word {
  text: string;
  start: number;
  end: number;
}

function wordsFromAlignment(a: Alignment, offset: number): Word[] {
  const words: Word[] = [];
  let current = "";
  let start = 0;
  for (let i = 0; i < a.characters.length; i++) {
    const ch = a.characters[i];
    if (ch.trim() === "") {
      if (current) {
        words.push({
          text: current,
          start: offset + start,
          end: offset + a.character_end_times_seconds[i - 1],
        });
        current = "";
      }
    } else {
      if (!current) start = a.character_start_times_seconds[i];
      current += ch;
    }
  }
  if (current) {
    words.push({
      text: current,
      start: offset + start,
      end: offset + a.character_end_times_seconds[a.characters.length - 1],
    });
  }
  return words;
}

function assTime(t: number): string {
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = Math.floor(t % 60);
  const cs = Math.floor((t % 1) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function escapeAss(text: string): string {
  return text.replace(/[{}]/g, "").replace(/\n/g, " ");
}

/**
 * Baut eine ASS-Untertitelspur mit wortsynchronen Gruppen (3 Wörter pro Einblendung)
 * und Pop-in-Animation, gestylt nach dem Variations-Preset.
 */
export function buildAss(
  segments: { alignment: Alignment; offset: number }[],
  preset: StylePreset,
): string {
  const words = segments.flatMap((s) => wordsFromAlignment(s.alignment, s.offset));

  const lines: string[] = [];
  const GROUP = 3;
  for (let i = 0; i < words.length; i += GROUP) {
    const group = words.slice(i, i + GROUP);
    const start = group[0].start;
    const end = group[group.length - 1].end + 0.05;
    const text = escapeAss(group.map((w) => w.text).join(" "));
    lines.push(
      `Dialogue: 0,${assTime(start)},${assTime(end)},Main,,0,0,0,,{\\fad(60,40)\\fscx110\\fscy110\\t(0,120,\\fscx100\\fscy100)}${text}`,
    );
  }

  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Main,DejaVu Sans,${preset.subtitleFontSize},${preset.subtitleColor},&H000000FF,${preset.subtitleOutlineColor},&H80000000,1,0,0,0,100,100,0,0,1,4,1,2,60,60,420,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${lines.join("\n")}
`;
}
