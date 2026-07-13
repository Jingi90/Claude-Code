import { prisma } from "@/lib/db";
import { ChannelForm } from "@/app/components/ChannelForm";

export const dynamic = "force-dynamic";

export default async function ChannelsPage() {
  const channels = await prisma.channel.findMany({
    include: { oauth: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <h2>Kanäle</h2>
      <ChannelForm />
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Plattform / Nische</th>
            <th>Stimme</th>
            <th>Posting</th>
            <th>Auto-Approve</th>
            <th>Verbindung</th>
          </tr>
        </thead>
        <tbody>
          {channels.map((c) => (
            <tr key={c.id}>
              <td>
                {c.name}
                {!c.active && <span className="badge red"> inaktiv</span>}
              </td>
              <td>
                {c.platform}
                <div className="muted">{c.niche}</div>
              </td>
              <td className="muted">{c.voiceId ?? "Default-Stimme"}</td>
              <td className="muted">
                {c.postingTimes.join(", ")}
                <div>
                  max. {c.maxUploadsPerDay}/Tag · {c.videosPerDay} Video(s)/Tag
                </div>
              </td>
              <td>
                {c.autoApprove ? (
                  <span className="badge yellow">AN</span>
                ) : (
                  <span className="badge">aus</span>
                )}
              </td>
              <td>
                {c.oauth ? (
                  <span className="badge green">verbunden</span>
                ) : c.platform === "YOUTUBE" ? (
                  <a href={`/api/oauth/youtube/start?channelId=${c.id}`}>
                    Mit YouTube verbinden →
                  </a>
                ) : (
                  <span className="muted">Phase 2</span>
                )}
              </td>
            </tr>
          ))}
          {channels.length === 0 && (
            <tr>
              <td colSpan={6} className="muted">
                Noch keine Kanäle angelegt.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
