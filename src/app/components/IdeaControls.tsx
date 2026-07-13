"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function NewIdeaForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [angle, setAngle] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    await fetch("/api/ideas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, angle }),
    });
    setTitle("");
    setAngle("");
    setBusy(false);
    router.refresh();
  }

  return (
    <form className="panel" onSubmit={submit}>
      <div className="form-grid">
        <div>
          <label>Neue Idee</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="z. B. Warum diese Karte gerade explodiert"
          />
        </div>
        <div>
          <label>Blickwinkel (optional)</label>
          <input
            value={angle}
            onChange={(e) => setAngle(e.target.value)}
            placeholder="Hook-Ansatz"
          />
        </div>
      </div>
      <button disabled={busy || !title.trim()}>Idee hinzufügen</button>
    </form>
  );
}

export function IdeaActions({ ideaId, pinned }: { ideaId: string; pinned: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function call(method: string, body?: object) {
    setBusy(true);
    await fetch(`/api/ideas/${ideaId}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="row-actions">
      <button
        className="secondary"
        disabled={busy}
        onClick={() => call("PATCH", { pinned: !pinned })}
      >
        {pinned ? "Lösen" : "Pinnen"}
      </button>
      <button className="danger" disabled={busy} onClick={() => call("DELETE")}>
        Löschen
      </button>
    </div>
  );
}
