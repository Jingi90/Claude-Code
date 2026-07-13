import { Worker, type Job } from "bullmq";
import { prisma } from "../lib/db";
import { env } from "../lib/env";
import { JOBS, pipelineQueue, QUEUE_NAME, redisConnection } from "../lib/queue";
import {
  processIdeation,
  processMetrics,
  processProduce,
  processRender,
  processSchedulerTick,
  processScript,
  processUpload,
  processVisuals,
  processVoiceover,
} from "./processors";

async function handle(job: Job): Promise<void> {
  const videoId = (job.data as { videoId?: string }).videoId ?? "";
  switch (job.name) {
    case JOBS.ideationDaily:
      return processIdeation();
    case JOBS.produceDaily:
      return processProduce();
    case JOBS.schedulerTick:
      return processSchedulerTick();
    case JOBS.metricsRefresh:
      return processMetrics();
    case JOBS.videoScript:
      return processScript(videoId);
    case JOBS.videoVoiceover:
      return processVoiceover(videoId);
    case JOBS.videoVisuals:
      return processVisuals(videoId);
    case JOBS.videoRender:
      return processRender(videoId);
    case JOBS.videoUpload:
      return processUpload(videoId);
    default:
      throw new Error(`Unbekannter Job: ${job.name}`);
  }
}

async function registerRepeatables(): Promise<void> {
  const queue = pipelineQueue();
  await queue.upsertJobScheduler(JOBS.ideationDaily, { pattern: env.ideationCron });
  await queue.upsertJobScheduler(JOBS.produceDaily, { pattern: env.produceCron });
  await queue.upsertJobScheduler(JOBS.metricsRefresh, { pattern: env.metricsCron });
  await queue.upsertJobScheduler(JOBS.schedulerTick, { every: 5 * 60 * 1000 });
}

async function main() {
  await registerRepeatables();

  const worker = new Worker(QUEUE_NAME, handle, {
    connection: redisConnection(),
    concurrency: 2,
  });

  worker.on("completed", (job) => {
    console.log(`✔ ${job.name} (${job.id})`);
  });

  worker.on("failed", async (job, err) => {
    console.error(`✖ ${job?.name} (${job?.id}):`, err.message);
    const videoId = (job?.data as { videoId?: string } | undefined)?.videoId;
    const isFinalAttempt =
      job !== undefined && job.attemptsMade >= (job.opts.attempts ?? 1);
    if (videoId && isFinalAttempt) {
      await prisma.video
        .update({
          where: { id: videoId },
          data: { status: "FAILED", error: err.message.slice(0, 1000) },
        })
        .catch(() => undefined);
    }
  });

  console.log(`Worker läuft – Queue "${QUEUE_NAME}", Cron: Ideation ${env.ideationCron}, Produktion ${env.produceCron}`);

  const shutdown = async () => {
    await worker.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Worker-Start fehlgeschlagen:", err);
  process.exit(1);
});
