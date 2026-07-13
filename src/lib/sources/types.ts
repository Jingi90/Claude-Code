import type { IdeaSource } from "@prisma/client";

export interface RawCandidate {
  title: string;
  angle?: string | null;
  source: IdeaSource;
  signal?: Record<string, unknown>;
}
