import { prisma } from "@/lib/db";
import { IdeaActions, NewIdeaForm } from "@/app/components/IdeaControls";

export const dynamic = "force-dynamic";

const SOURCE_LABEL: Record<string, string> = {
  PRICE_MOVEMENT: "Preis-Signal",
  RELEASE_EVENT: "Release/Event",
  COMMUNITY_TREND: "Community",
  EVERGREEN: "Evergreen",
  MANUAL: "Manuell",
};

export default async function IdeasPage() {
  const ideas = await prisma.idea.findMany({
    where: { status: { in: ["BACKLOG", "QUEUED"] } },
    orderBy: [{ pinned: "desc" }, { score: "desc" }, { createdAt: "desc" }],
    take: 200,
  });

  return (
    <div>
      <h2>Ideen-Backlog</h2>
      <NewIdeaForm />
      <table>
        <thead>
          <tr>
            <th>Score</th>
            <th>Idee</th>
            <th>Quelle</th>
            <th>Status</th>
            <th>Aktionen</th>
          </tr>
        </thead>
        <tbody>
          {ideas.map((idea) => (
            <tr key={idea.id}>
              <td>
                <strong>{idea.score.toFixed(1)}</strong>
                {idea.pinned && " 📌"}
              </td>
              <td>
                {idea.title}
                {idea.angle && <div className="muted">{idea.angle}</div>}
              </td>
              <td>
                <span className="badge">{SOURCE_LABEL[idea.source] ?? idea.source}</span>
              </td>
              <td>
                <span className={`badge ${idea.status === "QUEUED" ? "blue" : ""}`}>
                  {idea.status}
                </span>
              </td>
              <td>
                <IdeaActions ideaId={idea.id} pinned={idea.pinned} />
              </td>
            </tr>
          ))}
          {ideas.length === 0 && (
            <tr>
              <td colSpan={5} className="muted">
                Backlog ist leer. Der tägliche Ideation-Job befüllt es automatisch –
                oder oben manuell eine Idee anlegen.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
