import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function UploadsPage() {
  const videos = await prisma.video.findMany({
    where: { status: { in: ["SCHEDULED", "UPLOADING", "PUBLISHED", "FAILED"] } },
    orderBy: [{ publishedAt: "desc" }, { scheduledAt: "desc" }],
    take: 100,
    include: {
      channel: true,
      metrics: { orderBy: { fetchedAt: "desc" }, take: 1 },
    },
  });

  return (
    <div>
      <h2>Uploads &amp; Kennzahlen</h2>
      <table>
        <thead>
          <tr>
            <th>Video</th>
            <th>Kanal</th>
            <th>Status</th>
            <th>Termin / Veröffentlicht</th>
            <th>Views</th>
            <th>Likes</th>
            <th>Kommentare</th>
          </tr>
        </thead>
        <tbody>
          {videos.map((v) => {
            const m = v.metrics[0];
            return (
              <tr key={v.id}>
                <td>
                  {v.externalId && v.channel.platform === "YOUTUBE" ? (
                    <a
                      href={`https://youtube.com/shorts/${v.externalId}`}
                      target="_blank"
                    >
                      {v.title}
                    </a>
                  ) : (
                    v.title ?? v.id
                  )}
                  {v.error && <div className="muted">{v.error.slice(0, 120)}</div>}
                </td>
                <td>{v.channel.name}</td>
                <td>
                  <span
                    className={`badge ${
                      v.status === "PUBLISHED"
                        ? "green"
                        : v.status === "FAILED"
                          ? "red"
                          : "blue"
                    }`}
                  >
                    {v.status}
                  </span>
                </td>
                <td className="muted">
                  {(v.publishedAt ?? v.scheduledAt)?.toLocaleString("de-DE") ?? "–"}
                </td>
                <td>{m?.views ?? "–"}</td>
                <td>{m?.likes ?? "–"}</td>
                <td>{m?.comments ?? "–"}</td>
              </tr>
            );
          })}
          {videos.length === 0 && (
            <tr>
              <td colSpan={7} className="muted">
                Noch keine Uploads.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
