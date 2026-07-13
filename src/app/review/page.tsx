import path from "node:path";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { ReviewActions } from "@/app/components/ReviewActions";

export const dynamic = "force-dynamic";

function mediaUrl(videoPath: string): string {
  const rel = path.relative(env.mediaDir, videoPath);
  return `/api/media/${rel.split(path.sep).join("/")}`;
}

export default async function ReviewPage() {
  const videos = await prisma.video.findMany({
    where: { status: "PENDING_REVIEW" },
    orderBy: { updatedAt: "asc" },
    include: { channel: true, idea: true },
  });

  return (
    <div>
      <h2>Review-Gate</h2>
      <p className="muted" style={{ marginBottom: 16 }}>
        Jedes fertige Video wartet hier auf Freigabe. Freigegebene Videos werden
        automatisch auf den nächsten freien Posting-Slot des Kanals gelegt.
      </p>
      <table>
        <thead>
          <tr>
            <th>Vorschau</th>
            <th>Video</th>
            <th>Kanal</th>
            <th>Aktionen</th>
          </tr>
        </thead>
        <tbody>
          {videos.map((v) => (
            <tr key={v.id}>
              <td>
                {v.videoPath ? (
                  <video className="preview" controls src={mediaUrl(v.videoPath)} />
                ) : (
                  <span className="muted">kein File</span>
                )}
              </td>
              <td>
                <strong>{v.title ?? v.idea?.title}</strong>
                <div className="muted">{v.description?.slice(0, 200)}</div>
                <div className="muted">
                  {v.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}
                </div>
              </td>
              <td>
                {v.channel.name}
                <div className="muted">{v.channel.platform}</div>
              </td>
              <td>
                <ReviewActions videoId={v.id} />
              </td>
            </tr>
          ))}
          {videos.length === 0 && (
            <tr>
              <td colSpan={4} className="muted">
                Keine Videos im Review.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
