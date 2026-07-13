# 🎴 CardClip Studio

Selbst-gehostete Web-Anwendung zur automatisierten Produktion und Veröffentlichung von
Kurzvideo-Clips (9:16) für die Nische **Trading Cards** (Pokémon, One Piece, Magic,
Sport Cards). Die App läuft auf deinem Server, wird über ein Dashboard verwaltet und
postet ausschließlich auf **deinen eigenen, per OAuth autorisierten** Konten.

**Status: Phase 1 (Vertical Slice YouTube)** – die komplette Pipeline von der
Ideen-Engine bis zum YouTube-Upload läuft. TikTok (Content Posting API) und
Instagram (Meta Graph API) folgen in Phase 2; die Architektur ist dafür vorbereitet
(Platform-Enum, Kanal-Modell, Upload-Switch).

---

## Architektur

```
┌────────────────────────────  Ideen-Engine (täglich)  ────────────────────────────┐
│  Preis-Signale          Release-Kalender        Community-Trends      Evergreen  │
│  Pokémon TCG API        manuelle Tabelle +      Reddit Top-Posts      LLM, fixe  │
│  Scryfall               LLM-Scraping            (nur Themensignal)    Formate    │
└───────────────┬──────────────────────────────────────────────────────────────────┘
                ▼
        Embedding-Dedup  ──►  LLM-Scoring  ──►  Idea-Backlog (PostgreSQL)
                                                       │  (Dashboard: pinnen/löschen/anlegen)
                ┌──────────────────────────────────────┘  täglicher Produce-Job
                ▼
  Skript (Anthropic, JSON)  ►  Voiceover (ElevenLabs + Timestamps)  ►  Visuals (Modul)
                ▼
  Rendering (FFmpeg: Ken-Burns, animierte Untertitel, Musik, 1080x1920 MP4)
                ▼
  Review-Gate (Dashboard, optional Auto-Approve)  ►  Scheduler (Slots + Tageslimit)
                ▼
  Upload (YouTube Data API v3, AI-Disclosure-Flag)  ►  Kennzahlen (Views/Likes)
```

**Stack:** TypeScript · Next.js (App Router) · Node-Worker · PostgreSQL (Prisma) ·
BullMQ + Redis · FFmpeg · Docker Compose.

---

## Schnellstart

```bash
cp .env.example .env       # Keys eintragen (siehe unten)
docker compose up --build  # Postgres, Redis, Web (Port 3000), Worker
```

Ohne Docker (lokal, Node 22+ und FFmpeg erforderlich):

```bash
npm install
npx prisma db push && npx prisma generate
npm run db:seed          # Demo-Kanal + Beispiel-Idee
npm run dev              # Dashboard auf http://localhost:3000
npm run worker:dev       # Pipeline-Worker (zweites Terminal)
```

---

## Welche API-Keys du wo einträgst

Alle Keys kommen in die **`.env`** (Vorlage: `.env.example`). Nichts davon landet im Code.

| Variable | Wo bekommst du den Key? | Wofür? |
|---|---|---|
| `ANTHROPIC_API_KEY` | [platform.claude.com](https://platform.claude.com) → API Keys | Skripte, Ideen-Scoring, Metadaten, Release-Extraktion |
| `ELEVENLABS_API_KEY` | [elevenlabs.io](https://elevenlabs.io) → Profil → API Keys | Voiceover (TTS mit Timestamps für Untertitel) |
| `ELEVENLABS_DEFAULT_VOICE_ID` | ElevenLabs → Voices → Voice-ID kopieren | Default-Stimme (pro Kanal überschreibbar) |
| `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET` | Google Cloud Console (Anleitung unten) | OAuth + Upload via YouTube Data API v3 |
| `VOYAGE_API_KEY` *(optional)* | [voyageai.com](https://voyageai.com) | Bessere Embeddings für den Duplikat-Check (sonst lokaler Fallback) |
| `OPENAI_API_KEY` *(optional)* | [platform.openai.com](https://platform.openai.com) | Nur bei `IMAGE_PROVIDER=openai` (Bildgenerierung) |
| `POKEMONTCG_API_KEY` *(optional)* | [dev.pokemontcg.io](https://dev.pokemontcg.io) | Höhere Rate-Limits der Pokémon TCG API |
| `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET` | [developers.tiktok.com](https://developers.tiktok.com) | **Phase 2** – Zugang jetzt schon beantragen, Review dauert! |
| `META_APP_ID` / `META_APP_SECRET` | [developers.facebook.com](https://developers.facebook.com) | **Phase 2** – Instagram Graph API |
| `DASHBOARD_PASSWORD` *(optional)* | selbst wählen | Basic-Auth-Schutz fürs Dashboard (User: `admin`) |

### YouTube OAuth einrichten (Schritt für Schritt)

1. [Google Cloud Console](https://console.cloud.google.com) → neues Projekt anlegen.
2. **APIs & Services → Library → „YouTube Data API v3“ aktivieren.**
3. **APIs & Services → OAuth consent screen:** App-Typ „External“, dich selbst als
   Test-Nutzer eintragen (reicht für eigene Kanäle).
4. **Credentials → Create Credentials → OAuth client ID → „Web application“.**
   - Authorized redirect URI: `http://localhost:3000/api/oauth/youtube/callback`
     (bzw. `${APP_URL}/api/oauth/youtube/callback` auf deinem Server).
5. Client-ID und Secret in `.env` eintragen.
6. Im Dashboard unter **Kanäle** einen YouTube-Kanal anlegen → „Mit YouTube verbinden“
   → mit dem Google-Konto des Ziel-Kanals einloggen. Tokens (inkl. Refresh-Token)
   werden in der DB gespeichert und automatisch erneuert.

> ⚠️ **Quota:** Ein Video-Upload kostet ~1600 Einheiten des YouTube-Tageskontingents
> (Standard: 10.000). Mehr als ~6 Uploads/Tag brauchen eine Quota-Erhöhung.

---

## Pipeline-Stufen (Jobs)

| Job | Zeitplan | Was passiert |
|---|---|---|
| `ideation.daily` | 05:00 | Alle Quellen abfragen → Dedup (Embeddings) → LLM-Scoring → Backlog |
| `produce.daily` | 05:30 | Top-Ideen pro Kanal (gepinnte zuerst) → Video-Pipeline starten |
| `video.script` | on demand | Anthropic erzeugt Skript (Hook ≤1,5 s, Szenen, Bild-Prompts) + Titel/Beschreibung/Hashtags |
| `video.voiceover` | on demand | ElevenLabs TTS pro Szene, Zeichen-Timestamps für Untertitel |
| `video.visuals` | on demand | Bild pro Szene über austauschbares Modul (`IMAGE_PROVIDER`) |
| `video.render` | on demand | FFmpeg: Ken-Burns, ASS-Untertitel (wortsynchron), Musik, 1080×1920 MP4 |
| — Review-Gate — | Dashboard | Status `PENDING_REVIEW`; Freigabe/Ablehnung, optional Auto-Approve pro Kanal |
| `scheduler.tick` | alle 5 min | Fällige, freigegebene Videos zum Upload einreihen (Tageslimit!) |
| `video.upload` | on demand | YouTube-Upload inkl. `containsSyntheticMedia: true` (AI-Disclosure) |
| `metrics.refresh` | alle 6 h | Views/Likes/Kommentare per API in Snapshots schreiben |

## Anti-Spam & Compliance (fest eingebaut)

- **Tages-Upload-Limit** pro Kanal (Default 3, hart 1–10 begrenzt), durchgesetzt im
  Scheduler *und* beim Slot-Vergeben.
- **Keine identischen Videos:** Embedding-Dedup im Backlog; ähnliche Themen frühestens
  nach `REPEAT_AFTER_DAYS` (Default 21) und dann mit explizit anderem Blickwinkel.
- **≥ 20 % visuelle Variation** zwischen aufeinanderfolgenden Videos eines Kanals:
  Stil-Presets (Zoomrichtung, Pan, Untertitel-Farbe/-Größe, Farb-Grading) werden gegen
  den Fingerprint des Vorgänger-Videos geprüft.
- **Nur lizenzfreie Musik** aus `assets/music/` (du befüllst den Ordner, siehe README dort).
- **AI-Disclosure:** YouTube-Flag `containsSyntheticMedia` wird bei jedem Upload gesetzt;
  die generierte Beschreibung erwähnt die KI-Unterstützung. (TikTok/Instagram-Flags
  folgen mit Phase 2.)
- **Review-Gate:** Standardmäßig geht nichts ohne manuelle Freigabe raus.

## Verzeichnisse

```
src/app/            Dashboard (Next.js App Router) + API-Routen + OAuth-Flow
src/worker/         BullMQ-Worker: Cron-Jobs + Pipeline-Prozessoren
src/lib/sources/    Ideen-Quellen (Preise, Releases, Reddit, Evergreen)
src/lib/render/     FFmpeg-Rendering, Untertitel (ASS), Stil-Variation
src/lib/visuals/    Austauschbare Bildquelle (library | placeholder | openai)
src/lib/platforms/  Plattform-Uploads (YouTube; TikTok/Meta in Phase 2)
prisma/             Datenbankschema
assets/library/     Deine Kartenfotos (Dateiname = Tags)
assets/music/       Lizenzfreie Musik
```

## Roadmap

- **Phase 1 (dieser Stand):** YouTube-Slice komplett; 20–30 Videos produzieren und
  reviewen, Prompts/Presets tunen, dann skalieren.
- **Phase 2:** TikTok Content Posting API + Instagram/Meta Graph API (inkl. deren
  AI-Disclosure-Flags), Multi-Kanal-Skalierung.
- **Später:** Watchlist-Verwaltung im Dashboard, TCGplayer/Cardmarket-Anbindung,
  Kennzahlen-Charts, A/B-Tests für Hooks.
