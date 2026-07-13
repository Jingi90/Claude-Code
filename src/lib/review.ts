import { prisma } from "./db";
import { nextFreeSlot } from "./scheduling";

/** Video freigeben: Status APPROVED -> SCHEDULED mit nächstem freien Slot. */
export async function approveVideo(videoId: string): Promise<Date> {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { channel: true },
  });
  if (!["PENDING_REVIEW", "REJECTED", "FAILED"].includes(video.status)) {
    throw new Error(`Video kann im Status ${video.status} nicht freigegeben werden.`);
  }
  const slot = await nextFreeSlot(video.channel);
  await prisma.video.update({
    where: { id: videoId },
    data: { status: "SCHEDULED", scheduledAt: slot, error: null },
  });
  return slot;
}

export async function rejectVideo(videoId: string): Promise<void> {
  await prisma.video.update({
    where: { id: videoId },
    data: { status: "REJECTED" },
  });
  const video = await prisma.video.findUnique({ where: { id: videoId } });
  if (video?.ideaId) {
    await prisma.idea.update({
      where: { id: video.ideaId },
      data: { status: "BACKLOG" },
    });
  }
}
