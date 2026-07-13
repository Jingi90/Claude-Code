import { env } from "../env";

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export interface TtsResult {
  audio: Buffer;
  alignment: Alignment;
  durationSeconds: number;
}

/**
 * Text-to-Speech via ElevenLabs mit Zeichen-Timestamps,
 * die wir für synchronisierte Untertitel nutzen.
 */
export async function synthesize(
  text: string,
  voiceId?: string | null,
): Promise<TtsResult> {
  const key = env.elevenlabsApiKey;
  if (!key) throw new Error("ELEVENLABS_API_KEY fehlt – bitte in .env eintragen.");
  const voice = voiceId || env.elevenlabsDefaultVoiceId;
  if (!voice) {
    throw new Error(
      "Keine Stimme konfiguriert: ELEVENLABS_DEFAULT_VOICE_ID setzen oder Channel.voiceId pflegen.",
    );
  }

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": key,
      },
      body: JSON.stringify({
        text,
        model_id: env.elevenlabsModelId,
        output_format: "mp3_44100_128",
      }),
    },
  );
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`ElevenLabs-Fehler ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    audio_base64: string;
    alignment: Alignment;
  };
  const audio = Buffer.from(data.audio_base64, "base64");
  const ends = data.alignment.character_end_times_seconds;
  const durationSeconds = ends.length ? ends[ends.length - 1] : 0;
  return { audio, alignment: data.alignment, durationSeconds };
}
