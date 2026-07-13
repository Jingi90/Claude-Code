import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../lib/db";
import { env } from "../lib/env";
import { enqueue, JOBS } from "../lib/queue";
import {
  generateMetadata,
  generateScript,
  type VideoScript,
} from "../lib/anthropic";
import { synthesize, type Alignment } from "../lib/tts/elevenlabs";
import { sceneImage } from "../lib/visuals";
import { buildAss } from "../lib/render/subtitles";
import { renderVideo } from "../lib/render/ffmpeg";
import { pickPreset, type StylePreset } from "../lib/render/variation";
import { runIdeation } from "../lib/ideation";
import { runProduce } from "../lib/produce";
import { dueVideos } from "../lib/scheduling";
import { approveVideo } from "../lib/review";
import { fetchYouTubeStats, uploadToYouTube } from "../lib/platforms/youtube";

function videoDir(videoId: string): string {
  return path.join(env.mediaDir, "videos", videoId);
}

interface SceneManifestEntry {
  audioPath: string;
  alignment: Alignment;
  duration: number;
  imagePath?: string;
}

async function readManifest(dir: string): Promise<SceneManifestEntry[]> {
  const raw = await fs.readFile(path.join(dir, "manifest.json"), "utf8");
  return JSON.parse(raw) as SceneManifestEntry[];
}

async function writeManifest(dir: string, manifest: SceneManifestEntry[]) {
  await fs.writeFile(
    path.join(dir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
  );
}

// ---------------------------------------------------------------- Stufe 2: Skript

export async function processScript(videoId: string): Promise<void> {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { idea: true, channel: true },
  });
  if (!video.idea) throw new Error("Video ohne verknüpfte Idee.");
  await prisma.video.update({ where: { id: videoId }, data: { status: "SCRIPTING" } });

  const script = await generateScript({
    ideaTitle: video.idea.title,
    angle: video.idea.angle,
    signal: video.idea.signal,
    niche: video.channel.niche,
    promptStyle: video.channel.promptStyle,
    language: video.channel.language,
  });
  const metadata = await generateMetadata({
    script,
    niche: video.channel.niche,
    language: video.channel.language,
    platform: video.channel.platform,
  });

  await prisma.video.update({
    where: { id: videoId },
    data: {
      script: script as unknown as object,
      title: metadata.title,
      description: metadata.description,
      hashtags: metadata.hashtags,
    },
  });
  await enqueue(JOBS.videoVoiceover, { videoId });
}

// ---------------------------------------------------------------- Stufe 3: Voiceover

export async function processVoiceover(videoId: string): Promise<void> {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { channel: true },
  });
  const script = video.script as unknown as VideoScript | null;
  if (!script) throw new Error("Kein Skript vorhanden.");
  await prisma.video.update({ where: { id: videoId }, data: { status: "VOICEOVER" } });

  const dir = videoDir(videoId);
  await fs.mkdir(dir, { recursive: true });

  const manifest: SceneManifestEntry[] = [];
  for (let i = 0; i < script.scenes.length; i++) {
    const text = i === 0 ? `${script.hook} ${script.scenes[i].text}` : script.scenes[i].text;
    const tts = await synthesize(text, video.channel.voiceId);
    const audioPath = path.join(dir, `scene-${i}.mp3`);
    await fs.writeFile(audioPath, tts.audio);
    manifest.push({
      audioPath,
      alignment: tts.alignment,
      duration: Math.max(1, tts.durationSeconds),
    });
  }
  await writeManifest(dir, manifest);

  await prisma.video.update({ where: { id: videoId }, data: { audioDir: dir } });
  await enqueue(JOBS.videoVisuals, { videoId });
}

// ---------------------------------------------------------------- Stufe 4: Visuals

export async function processVisuals(videoId: string): Promise<void> {
  const video = await prisma.video.findUniqueOrThrow({ where: { id: videoId } });
  const script = video.script as unknown as VideoScript | null;
  if (!script || !video.audioDir) throw new Error("Skript/Audio fehlen.");
  await prisma.video.update({ where: { id: videoId }, data: { status: "VISUALS" } });

  const dir = video.audioDir;
  const manifest = await readManifest(dir);
  for (let i = 0; i < script.scenes.length; i++) {
    manifest[i].imagePath = await sceneImage(script.scenes[i], i, dir);
  }
  await writeManifest(dir, manifest);
  await enqueue(JOBS.videoRender, { videoId });
}

// ---------------------------------------------------------------- Stufe 5: Rendering

export async function processRender(videoId: string): Promise<void> {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { channel: true },
  });
  if (!video.audioDir) throw new Error("Audio fehlt.");
  await prisma.video.update({ where: { id: videoId }, data: { status: "RENDERING" } });

  const dir = video.audioDir;
  const manifest = await readManifest(dir);

  // Anti-Spam: Stil-Variation >= 20 % gegenüber dem letzten Video des Kanals
  const previous = await prisma.video.findFirst({
    where: {
      channelId: video.channelId,
      id: { not: videoId },
      styleFingerprint: { not: null as never },
    },
    orderBy: { createdAt: "desc" },
  });
  const preset = pickPreset(
    (previous?.styleFingerprint as unknown as StylePreset | null) ?? null,
  );

  // Untertitel: Alignments mit kumulierten Offsets zusammensetzen
  let offset = 0;
  const segments = manifest.map((m) => {
    const seg = { alignment: m.alignment, offset };
    offset += m.duration;
    return seg;
  });
  const assPath = path.join(dir, "subtitles.ass");
  await fs.writeFile(assPath, buildAss(segments, preset));

  const outPath = path.join(dir, "final.mp4");
  await renderVideo({
    scenes: manifest.map((m) => ({
      imagePath: m.imagePath!,
      audioPath: m.audioPath,
      duration: m.duration,
    })),
    assPath,
    outPath,
    preset,
  });

  await prisma.video.update({
    where: { id: videoId },
    data: {
      videoPath: outPath,
      styleFingerprint: preset as unknown as object,
      status: "PENDING_REVIEW",
    },
  });

  // Review-Gate: nur bei aktiviertem Auto-Approve direkt einplanen
  if (video.channel.autoApprove) {
    await approveVideo(videoId);
  }
}

// ---------------------------------------------------------------- Stufe 7: Upload

export async function processUpload(videoId: string): Promise<void> {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { channel: true },
  });
  if (!video.videoPath || !video.title) throw new Error("Video unvollständig.");
  await prisma.video.update({ where: { id: videoId }, data: { status: "UPLOADING" } });

  let externalId: string;
  switch (video.channel.platform) {
    case "YOUTUBE":
      externalId = await uploadToYouTube({
        channelId: video.channelId,
        videoPath: video.videoPath,
        title: video.title,
        description: [
          video.description ?? "",
          "",
          video.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" "),
        ].join("\n"),
        tags: video.hashtags,
        privacyStatus: video.channel.privacyStatus,
      });
      break;
    case "TIKTOK":
    case "INSTAGRAM":
      throw new Error(
        `${video.channel.platform}-Upload kommt in Phase 2 (TikTok Content Posting API / Meta Graph API).`,
      );
    default:
      throw new Error(`Unbekannte Plattform: ${video.channel.platform}`);
  }

  await prisma.video.update({
    where: { id: videoId },
    data: {
      status: "PUBLISHED",
      publishedAt: new Date(),
      externalId,
      aiDisclosureSet: true,
    },
  });
  if (video.ideaId) {
    await prisma.idea.update({
      where: { id: video.ideaId },
      data: { status: "PRODUCED", producedAt: new Date() },
    });
  }
}

// ---------------------------------------------------------------- Cron-Jobs

export async function processIdeation(): Promise<void> {
  const result = await runIdeation();
  console.log(
    `Ideation: ${result.added} neue Ideen, ${result.skipped} Duplikate übersprungen.`,
  );
}

export async function processProduce(): Promise<void> {
  const result = await runProduce();
  console.log(`Produktion: ${result.videos} Videos gestartet.`);
}

export async function processSchedulerTick(): Promise<void> {
  const ids = await dueVideos();
  for (const id of ids) {
    await enqueue(JOBS.videoUpload, { videoId: id });
    // Doppel-Enqueue über mehrere Ticks verhindern
    await prisma.video.update({
      where: { id },
      data: { status: "UPLOADING" },
    });
  }
}

export async function processMetrics(): Promise<void> {
  const channels = await prisma.channel.findMany({
    where: { platform: "YOUTUBE", oauth: { isNot: null } },
  });
  for (const channel of channels) {
    const published = await prisma.video.findMany({
      where: { channelId: channel.id, status: "PUBLISHED", externalId: { not: null } },
      orderBy: { publishedAt: "desc" },
      take: 50,
    });
    if (published.length === 0) continue;
    try {
      const stats = await fetchYouTubeStats(
        channel.id,
        published.map((v) => v.externalId!),
      );
      for (const video of published) {
        const s = stats.get(video.externalId!);
        if (!s) continue;
        await prisma.metricSnapshot.create({
          data: { videoId: video.id, ...s },
        });
      }
    } catch (err) {
      console.warn(`Kennzahlen-Abruf fehlgeschlagen für Kanal ${channel.name}:`, err);
    }
  }
}
