import { prisma } from "./db";
import { enqueue, JOBS } from "./queue";

/**
 * Täglicher Produktionslauf: zieht pro aktivem Kanal die bestbewerteten
 * Ideen aus dem Backlog (gepinnte zuerst) und startet die Video-Pipeline.
 */
export async function runProduce(): Promise<{ videos: number }> {
  const channels = await prisma.channel.findMany({ where: { active: true } });
  let created = 0;

  for (const channel of channels) {
    const ideas = await prisma.idea.findMany({
      where: { status: "BACKLOG" },
      orderBy: [{ pinned: "desc" }, { score: "desc" }, { createdAt: "asc" }],
      take: channel.videosPerDay,
    });

    for (const idea of ideas) {
      const video = await prisma.video.create({
        data: { ideaId: idea.id, channelId: channel.id, status: "QUEUED" },
      });
      await prisma.idea.update({
        where: { id: idea.id },
        data: { status: "QUEUED" },
      });
      await enqueue(JOBS.videoScript, { videoId: video.id });
      created++;
    }
  }
  return { videos: created };
}
