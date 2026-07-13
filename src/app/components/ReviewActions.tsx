"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ReviewActions({ videoId }: { videoId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function decide(action: "approve" | "reject") {
    setBusy(true);
    await fetch(`/api/videos/${videoId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="row-actions">
      <button disabled={busy} onClick={() => decide("approve")}>
        Freigeben
      </button>
      <button className="danger" disabled={busy} onClick={() => decide("reject")}>
        Ablehnen
      </button>
    </div>
  );
}
