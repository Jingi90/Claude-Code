import type { Channel } from "@prisma/client";
import { prisma } from "./db";

function slotsForDay(channel: Channel, day: Date): Date[] {
  return channel.postingTimes
    .map((t) => {
      const [h, m] = t.split(":").map(Number);
      const d = new Date(day);
      d.setHours(h ?? 0, m ?? 0, 0, 0);
      return d;
    })
    .sort((a, b) => a.getTime() - b.getTime());
}

async function uploadsOnDay(channelId: string, day: Date): Promise<number> {
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return prisma.video.count({
    where: {
      channelId,
      OR: [
        { scheduledAt: { gte: start, lt: end }, status: { in: ["SCHEDULED", "UPLOADING"] } },
        { publishedAt: { gte: start, lt: end } },
      ],
    },
  });
}

/**
 * Nächster freier Posting-Slot unter Beachtung des Tages-Upload-Limits
 * (Anti-Spam: Standard max. 3 Uploads pro Kanal und Tag).
 */
export async function nextFreeSlot(channel: Channel): Promise<Date> {
  const now = new Date();
  for (let offset = 0; offset < 14; offset++) {
    const day = new Date(now);
    day.setDate(day.getDate() + offset);
    const used = await uploadsOnDay(channel.id, day);
    if (used >= channel.maxUploadsPerDay) continue;

    const takenSlots = await prisma.video.findMany({
      where: {
        channelId: channel.id,
        status: { in: ["SCHEDULED", "UPLOADING"] },
        scheduledAt: { not: null },
      },
      select: { scheduledAt: true },
    });
    const taken = new Set(
      takenSlots.map((v) => v.scheduledAt!.getTime()).filter(Boolean),
    );

    for (const slot of slotsForDay(channel, day)) {
      if (slot <= now) continue;
      if (taken.has(slot.getTime())) continue;
      return slot;
    }
  }
  // Fallback: in 24h, falls alle Slots der nächsten zwei Wochen belegt sind
  return new Date(now.getTime() + 24 * 3600 * 1000);
}

/**
 * Scheduler-Tick: fällige, geplante Videos zum Upload freigeben,
 * ohne das Tageslimit zu überschreiten.
 */
export async function dueVideos(): Promise<string[]> {
  const now = new Date();
  const due = await prisma.video.findMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: now } },
    include: { channel: true },
    orderBy: { scheduledAt: "asc" },
  });

  const ids: string[] = [];
  for (const video of due) {
    const publishedToday = await prisma.video.count({
      where: {
        channelId: video.channelId,
        publishedAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
        },
      },
    });
    if (publishedToday >= video.channel.maxUploadsPerDay) continue;
    ids.push(video.id);
  }
  return ids;
}
