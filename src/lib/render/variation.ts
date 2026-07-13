/**
 * Stil-Presets fürs Rendering. Anti-Spam-Regel: aufeinanderfolgende Videos
 * eines Kanals müssen sich in mindestens 20 % der Stil-Parameter unterscheiden.
 */
export interface StylePreset {
  name: string;
  zoomDirection: "in" | "out";
  panX: -1 | 0 | 1;
  panY: -1 | 0 | 1;
  zoomAmount: number;
  subtitleColor: string; // ASS BGR-Hex, z. B. &H00FFFFFF
  subtitleOutlineColor: string;
  subtitleFontSize: number;
  saturation: number;
  contrast: number;
}

export const PRESETS: StylePreset[] = [
  {
    name: "clean-white",
    zoomDirection: "in",
    panX: 0,
    panY: -1,
    zoomAmount: 1.15,
    subtitleColor: "&H00FFFFFF",
    subtitleOutlineColor: "&H00000000",
    subtitleFontSize: 64,
    saturation: 1.0,
    contrast: 1.0,
  },
  {
    name: "hype-yellow",
    zoomDirection: "out",
    panX: 1,
    panY: 0,
    zoomAmount: 1.2,
    subtitleColor: "&H0000E5FF",
    subtitleOutlineColor: "&H00000000",
    subtitleFontSize: 70,
    saturation: 1.15,
    contrast: 1.05,
  },
  {
    name: "cool-cyan",
    zoomDirection: "in",
    panX: -1,
    panY: 1,
    zoomAmount: 1.12,
    subtitleColor: "&H00FFD75A",
    subtitleOutlineColor: "&H00201010",
    subtitleFontSize: 62,
    saturation: 0.95,
    contrast: 1.08,
  },
  {
    name: "warm-drift",
    zoomDirection: "out",
    panX: 0,
    panY: 1,
    zoomAmount: 1.18,
    subtitleColor: "&H00B4FFFF",
    subtitleOutlineColor: "&H00102020",
    subtitleFontSize: 66,
    saturation: 1.1,
    contrast: 0.98,
  },
  {
    name: "punch-green",
    zoomDirection: "in",
    panX: 1,
    panY: -1,
    zoomAmount: 1.22,
    subtitleColor: "&H0090EE90",
    subtitleOutlineColor: "&H00003000",
    subtitleFontSize: 68,
    saturation: 1.05,
    contrast: 1.1,
  },
];

const COMPARABLE_KEYS: (keyof StylePreset)[] = [
  "zoomDirection",
  "panX",
  "panY",
  "zoomAmount",
  "subtitleColor",
  "subtitleOutlineColor",
  "subtitleFontSize",
  "saturation",
  "contrast",
];

export function styleDifference(a: StylePreset, b: StylePreset): number {
  const diff = COMPARABLE_KEYS.filter((k) => a[k] !== b[k]).length;
  return diff / COMPARABLE_KEYS.length;
}

/**
 * Wählt ein Preset, das sich vom zuletzt verwendeten um >= 20 % unterscheidet.
 */
export function pickPreset(previous?: StylePreset | null): StylePreset {
  const candidates = PRESETS.filter(
    (p) => !previous || styleDifference(p, previous) >= 0.2,
  );
  const pool = candidates.length > 0 ? candidates : PRESETS;
  return pool[Math.floor(Math.random() * pool.length)];
}
