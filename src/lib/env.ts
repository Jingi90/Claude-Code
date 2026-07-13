import path from "node:path";

function str(name: string, fallback = ""): string {
  return process.env[name]?.trim() || fallback;
}

function num(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) ? v : fallback;
}

export const env = {
  databaseUrl: str("DATABASE_URL"),
  redisUrl: str("REDIS_URL", "redis://localhost:6379"),

  mediaDir: path.resolve(str("MEDIA_DIR", "./data/media")),
  assetLibraryDir: path.resolve(str("ASSET_LIBRARY_DIR", "./assets/library")),
  musicDir: path.resolve(str("MUSIC_DIR", "./assets/music")),

  appUrl: str("APP_URL", "http://localhost:3000"),
  dashboardPassword: str("DASHBOARD_PASSWORD"),

  anthropicApiKey: str("ANTHROPIC_API_KEY"),
  anthropicModel: str("ANTHROPIC_MODEL", "claude-opus-4-8"),

  voyageApiKey: str("VOYAGE_API_KEY"),

  elevenlabsApiKey: str("ELEVENLABS_API_KEY"),
  elevenlabsDefaultVoiceId: str("ELEVENLABS_DEFAULT_VOICE_ID"),
  elevenlabsModelId: str("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2"),

  imageProvider: str("IMAGE_PROVIDER", "placeholder") as
    | "library"
    | "placeholder"
    | "openai",
  openaiApiKey: str("OPENAI_API_KEY"),

  youtubeClientId: str("YOUTUBE_CLIENT_ID"),
  youtubeClientSecret: str("YOUTUBE_CLIENT_SECRET"),

  priceMoveThresholdPct: num("PRICE_MOVE_THRESHOLD_PCT", 15),
  repeatAfterDays: num("REPEAT_AFTER_DAYS", 21),
  redditSubreddits: str(
    "REDDIT_SUBREDDITS",
    "PokemonTCG,mtgfinance,sportscards",
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  releaseScrapeUrls: str("RELEASE_SCRAPE_URLS")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),

  ideationCron: str("IDEATION_CRON", "0 5 * * *"),
  produceCron: str("PRODUCE_CRON", "30 5 * * *"),
  metricsCron: str("METRICS_CRON", "0 */6 * * *"),
};

export function requireEnv(name: keyof typeof env): string {
  const v = env[name];
  if (typeof v !== "string" || !v) {
    throw new Error(
      `Umgebungsvariable fehlt: ${String(name)} – bitte in .env eintragen (siehe .env.example)`,
    );
  }
  return v;
}
