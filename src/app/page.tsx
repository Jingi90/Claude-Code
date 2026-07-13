import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  PUBLISHED: "green",
  FAILED: "red",
  REJECTED: "red",
  PENDING_REVIEW: "yellow",
  SCHEDULED: "blue",
};

export default async function OverviewPage() {
  const [backlog, pendingReview, scheduled, published, channels, recent] =
    await Promise.all([
      prisma.idea.count({ where: { status: "BACKLOG" } }),
      prisma.video.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.video.count({ where: { status: "SCHEDULED" } }),
      prisma.video.count({ where: { status: "PUBLISHED" } }),
      prisma.channel.findMany({ include: { oauth: true } }),
      prisma.video.findMany({
        orderBy: { updatedAt: "desc" },
        take: 12,
        include: { channel: true, idea: true },
      }),
    ]);

  return (
    <div>
      <h2>Übersicht</h2>
      <div className="cards">
        <div className="card">
          <div className="num">{backlog}</div>
          <div className="label">Ideen im Backlog</div>
        </div>
        <div className="card">
          <div className="num">{pendingReview}</div>
          <div className="label">Videos im Review</div>
        </div>
        <div className="card">
          <div className="num">{scheduled}</div>
          <div className="label">Geplante Uploads</div>
        </div>
        <div className="card">
          <div className="num">{published}</div>
          <div className="label">Veröffentlicht</div>
        </div>
      </div>

      <h2>Kanäle</h2>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Plattform</th>
            <th>Nische</th>
            <th>OAuth</th>
            <th>Limit/Tag</th>
          </tr>
        </thead>
        <tbody>
          {channels.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td>
              <td>{c.platform}</td>
              <td>{c.niche}</td>
              <td>
                {c.oauth ? (
                  <span className="badge green">verbunden</span>
                ) : (
                  <span className="badge red">nicht verbunden</span>
                )}
              </td>
              <td>{c.maxUploadsPerDay}</td>
            </tr>
          ))}
          {channels.length === 0 && (
            <tr>
              <td colSpan={5} className="muted">
                Noch keine Kanäle – unter „Kanäle“ anlegen.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <h2 style={{ marginTop: 32 }}>Pipeline-Aktivität</h2>
      <table>
        <thead>
          <tr>
            <th>Video</th>
            <th>Kanal</th>
            <th>Status</th>
            <th>Aktualisiert</th>
          </tr>
        </thead>
        <tbody>
          {recent.map((v) => (
            <tr key={v.id}>
              <td>{v.title ?? v.idea?.title ?? v.id}</td>
              <td>{v.channel.name}</td>
              <td>
                <span className={`badge ${STATUS_BADGE[v.status] ?? ""}`}>
                  {v.status}
                </span>
                {v.error && <div className="muted">{v.error.slice(0, 120)}</div>}
              </td>
              <td className="muted">{v.updatedAt.toLocaleString("de-DE")}</td>
            </tr>
          ))}
          {recent.length === 0 && (
            <tr>
              <td colSpan={4} className="muted">
                Noch keine Videos in der Pipeline.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
