import { env } from "../env";
import type { RawCandidate } from "./types";

/**
 * Community-Trends: Top-Posts relevanter Subreddits als Themensignal.
 * Es werden nur Titel/Score/URL als Signal genutzt – Inhalte werden nie kopiert.
 */
export async function redditCandidates(): Promise<RawCandidate[]> {
  const candidates: RawCandidate[] = [];
  for (const sub of env.redditSubreddits) {
    try {
      const res = await fetch(
        `https://www.reddit.com/r/${sub}/top.json?t=day&limit=8`,
        { headers: { "User-Agent": "cardclip-studio/0.1 (idea signal bot)" } },
      );
      if (!res.ok) continue;
      const data = (await res.json()) as {
        data: {
          children: {
            data: { title: string; score: number; permalink: string; num_comments: number };
          }[];
        };
      };
      for (const child of data.data.children.slice(0, 5)) {
        const post = child.data;
        if (post.score < 100) continue;
        candidates.push({
          title: `Community-Thema: ${post.title.slice(0, 140)}`,
          angle:
            "Eigenes Video zum Thema, das die Community gerade bewegt – eigener Take, keine Inhalte übernehmen.",
          source: "COMMUNITY_TREND",
          signal: {
            subreddit: sub,
            redditTitle: post.title,
            score: post.score,
            comments: post.num_comments,
            url: `https://www.reddit.com${post.permalink}`,
          },
        });
      }
    } catch (err) {
      console.warn(`Reddit-Abruf fehlgeschlagen für r/${sub}:`, err);
    }
  }
  return candidates;
}
