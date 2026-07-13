import { Queue, type ConnectionOptions } from "bullmq";
import { env } from "./env";

export const QUEUE_NAME = "pipeline";

/** Job-Namen der Pipeline. Payloads: { videoId } bzw. leer für Cron-Jobs. */
export const JOBS = {
  ideationDaily: "ideation.daily",
  produceDaily: "produce.daily",
  schedulerTick: "scheduler.tick",
  metricsRefresh: "metrics.refresh",
  videoScript: "video.script",
  videoVoiceover: "video.voiceover",
  videoVisuals: "video.visuals",
  videoRender: "video.render",
  videoUpload: "video.upload",
} as const;

export function redisConnection(): ConnectionOptions {
  const u = new URL(env.redisUrl);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username || undefined,
    password: u.password || undefined,
    db: u.pathname && u.pathname !== "/" ? Number(u.pathname.slice(1)) || 0 : 0,
    maxRetriesPerRequest: null,
  };
}

let _queue: Queue | undefined;

export function pipelineQueue(): Queue {
  if (!_queue) {
    _queue = new Queue(QUEUE_NAME, {
      connection: redisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 30_000 },
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 500 },
      },
    });
  }
  return _queue;
}

export async function enqueue(name: string, data: Record<string, unknown> = {}) {
  await pipelineQueue().add(name, data);
}
