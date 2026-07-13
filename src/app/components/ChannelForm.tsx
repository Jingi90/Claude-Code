"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ChannelForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    platform: "YOUTUBE",
    niche: "Pokémon TCG",
    promptStyle: "",
    voiceId: "",
    postingTimes: "10:00,16:00,19:00",
    maxUploadsPerDay: 3,
    videosPerDay: 1,
    autoApprove: false,
  });

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await fetch("/api/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        postingTimes: form.postingTimes
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <form className="panel" onSubmit={submit}>
      <div className="form-grid">
        <div>
          <label>Kanalname</label>
          <input value={form.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div>
          <label>Plattform</label>
          <select
            value={form.platform}
            onChange={(e) => set("platform", e.target.value)}
          >
            <option value="YOUTUBE">YouTube</option>
            <option value="TIKTOK">TikTok (Phase 2)</option>
            <option value="INSTAGRAM">Instagram (Phase 2)</option>
          </select>
        </div>
        <div>
          <label>Unter-Nische</label>
          <input value={form.niche} onChange={(e) => set("niche", e.target.value)} />
        </div>
        <div>
          <label>ElevenLabs Voice-ID (leer = Default)</label>
          <input value={form.voiceId} onChange={(e) => set("voiceId", e.target.value)} />
        </div>
        <div>
          <label>Posting-Zeiten (Komma-getrennt)</label>
          <input
            value={form.postingTimes}
            onChange={(e) => set("postingTimes", e.target.value)}
          />
        </div>
        <div>
          <label>Max. Uploads/Tag (Anti-Spam)</label>
          <input
            type="number"
            min={1}
            max={10}
            value={form.maxUploadsPerDay}
            onChange={(e) => set("maxUploadsPerDay", Number(e.target.value))}
          />
        </div>
        <div>
          <label>Produzierte Videos/Tag</label>
          <input
            type="number"
            min={0}
            max={10}
            value={form.videosPerDay}
            onChange={(e) => set("videosPerDay", Number(e.target.value))}
          />
        </div>
        <div>
          <label>Tonalität / Prompt-Stil (optional)</label>
          <input
            value={form.promptStyle}
            onChange={(e) => set("promptStyle", e.target.value)}
            placeholder="z. B. nüchtern-analytisch, Sie-Form"
          />
        </div>
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <input
          type="checkbox"
          style={{ width: "auto" }}
          checked={form.autoApprove}
          onChange={(e) => set("autoApprove", e.target.checked)}
        />
        Auto-Approve (Review-Gate überspringen)
      </label>
      <button disabled={busy || !form.name.trim()}>Kanal anlegen</button>
    </form>
  );
}
