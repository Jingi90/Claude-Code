import fs from "node:fs";
import { google } from "googleapis";
import { prisma } from "../db";
import { env, requireEnv } from "../env";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
];

function oauthClient() {
  return new google.auth.OAuth2(
    requireEnv("youtubeClientId"),
    requireEnv("youtubeClientSecret"),
    `${env.appUrl}/api/oauth/youtube/callback`,
  );
}

/** OAuth-Consent-URL für einen Kanal (state = channelId). */
export function buildAuthUrl(channelId: string): string {
  return oauthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
    state: channelId,
  });
}

/** Callback: Code gegen Tokens tauschen und am Kanal speichern. */
export async function handleCallback(code: string, channelId: string): Promise<void> {
  const client = oauthClient();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);

  const youtube = google.youtube({ version: "v3", auth: client });
  const me = await youtube.channels.list({ part: ["id", "snippet"], mine: true });
  const externalChannelId = me.data.items?.[0]?.id ?? null;

  await prisma.oAuthAccount.upsert({
    where: { channelId },
    create: {
      channelId,
      platform: "YOUTUBE",
      accessToken: tokens.access_token ?? "",
      refreshToken: tokens.refresh_token ?? null,
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      scope: tokens.scope ?? null,
      externalChannelId,
    },
    update: {
      accessToken: tokens.access_token ?? "",
      refreshToken: tokens.refresh_token ?? undefined,
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      scope: tokens.scope ?? null,
      externalChannelId,
    },
  });
}

async function authedClientFor(channelId: string) {
  const account = await prisma.oAuthAccount.findUnique({ where: { channelId } });
  if (!account) {
    throw new Error(
      "Kanal ist nicht mit YouTube verbunden – im Dashboard OAuth-Flow starten.",
    );
  }
  const client = oauthClient();
  client.setCredentials({
    access_token: account.accessToken,
    refresh_token: account.refreshToken ?? undefined,
    expiry_date: account.expiresAt?.getTime(),
  });
  // Aktualisierte Tokens (Auto-Refresh) zurück in die DB schreiben
  client.on("tokens", (tokens) => {
    void prisma.oAuthAccount
      .update({
        where: { channelId },
        data: {
          accessToken: tokens.access_token ?? undefined,
          refreshToken: tokens.refresh_token ?? undefined,
          expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
        },
      })
      .catch((err) => console.warn("Token-Persistierung fehlgeschlagen:", err));
  });
  return client;
}

/**
 * Upload via YouTube Data API v3.
 * Setzt das AI-Disclosure-Flag (status.containsSyntheticMedia) automatisch.
 */
export async function uploadToYouTube(opts: {
  channelId: string;
  videoPath: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: string;
}): Promise<string> {
  const auth = await authedClientFor(opts.channelId);
  const youtube = google.youtube({ version: "v3", auth });

  const res = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: opts.title.slice(0, 100),
        description: opts.description.slice(0, 4900),
        tags: opts.tags.slice(0, 30).map((t) => t.replace(/^#/, "")),
        categoryId: "24", // Entertainment
      },
      status: {
        privacyStatus: opts.privacyStatus,
        selfDeclaredMadeForKids: false,
        // Pflicht-Disclosure für KI-generierte/veränderte Inhalte
        containsSyntheticMedia: true,
      },
    },
    media: { body: fs.createReadStream(opts.videoPath) },
  });

  const id = res.data.id;
  if (!id) throw new Error("YouTube-Upload ohne Video-ID beantwortet.");
  return id;
}

/** Kennzahlen (Views/Likes/Kommentare) für veröffentlichte Videos abrufen. */
export async function fetchYouTubeStats(
  channelId: string,
  externalIds: string[],
): Promise<Map<string, { views: number; likes: number; comments: number }>> {
  const result = new Map<string, { views: number; likes: number; comments: number }>();
  if (externalIds.length === 0) return result;
  const auth = await authedClientFor(channelId);
  const youtube = google.youtube({ version: "v3", auth });

  for (let i = 0; i < externalIds.length; i += 50) {
    const batch = externalIds.slice(i, i + 50);
    const res = await youtube.videos.list({ part: ["statistics"], id: batch });
    for (const item of res.data.items ?? []) {
      if (!item.id) continue;
      result.set(item.id, {
        views: Number(item.statistics?.viewCount ?? 0),
        likes: Number(item.statistics?.likeCount ?? 0),
        comments: Number(item.statistics?.commentCount ?? 0),
      });
    }
  }
  return result;
}
