import { useCallback, useEffect, useRef } from "react";
import { useApp } from "./store";

let current: HTMLAudioElement | null = null;
let generation = 0;
let pending: AbortController | null = null;

function stopAll() {
  generation++;
  pending?.abort();
  pending = null;
  current?.pause();
  current = null;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const vs = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("es"));
  return vs.find((v) => /es-(pe|419|us|mx)/i.test(v.lang)) ?? vs.find((v) => /google|natural|online/i.test(v.name)) ?? vs[0];
}

const BASE = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_ORIENTADOR_URL ?? "").replace(/\/$/, "");
const TTS_URL = BASE ? `${BASE}/tts` : "/api/tts";

const plain = (t: string) => t.replace(/[•*_#«»]/g, "").replace(/\n+/g, ". ").slice(0, 480);

/** Parte el texto en frases (la primera corta, para que empiece a sonar pronto). */
function splitChunks(t: string): string[] {
  const frases = t.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const out: string[] = [];
  for (const f of frases) {
    const last = out[out.length - 1];
    const limite = out.length === 0 ? 90 : 200;
    if (last !== undefined && out.length > 1 && last.length + f.length < limite) out[out.length - 1] = `${last} ${f}`;
    else if (last !== undefined && out.length === 1 && last.length < 40) out[0] = `${last} ${f}`;
    else out.push(f);
  }
  return out.length ? out : [t];
}

const audioCache = new Map<string, Promise<Blob | null>>();
function fetchAudio(text: string, signal: AbortSignal): Promise<Blob | null> {
  const hit = audioCache.get(text);
  if (hit) return hit;
  const p = fetch(TTS_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }), signal })
    .then((r) => (r.status === 200 ? r.blob() : null))
    .catch(() => null)
    .then((b) => { if (!b) audioCache.delete(text); return b; });
  audioCache.set(text, p);
  signal.addEventListener("abort", () => { if (audioCache.get(text) === p) audioCache.delete(text); }, { once: true });
  if (audioCache.size > 60) audioCache.delete(audioCache.keys().next().value as string);
  return p;
}

/** Voz de Rumbi: Sol (vía /api/tts) si está configurado; si no, la voz del navegador. */
export function useVoice() {
  const { s, set } = useApp();
  const on = useRef(s.voiceOn);
  on.current = s.voiceOn;

  useEffect(() => {
    if (!s.voiceOn) {
      stopAll();
      set({ speaking: false });
    }
  }, [s.voiceOn, set]);

  return useCallback(
    async (text: string) => {
      if (!on.current || !text) return;
      stopAll();
      set({ speaking: false });
      const request = generation;
      const active = () => request === generation && on.current;
      const t = plain(text);
      // Sol tarda más cuanto más largo es el texto: se parte en frases, se piden todas a la vez
      // y se empieza a reproducir apenas llega la primera. Los audios ya generados se reutilizan.
      const chunks = splitChunks(t);
      const controller = new AbortController();
      pending = controller;
      const blobs = chunks.map((c) => fetchAudio(c, controller.signal));
      let fallbackFrom = chunks.length;
      try {
        for (let i = 0; i < chunks.length; i++) {
          const blob = await blobs[i];
          if (!active()) return;
          if (!blob) { fallbackFrom = i; break; }
          const url = URL.createObjectURL(blob);
          const a = new Audio(url);
          current = a;
          a.onplay = () => { if (active()) set({ speaking: true }); };
          await new Promise<void>((done) => {
            a.onended = a.onpause = a.onerror = () => { URL.revokeObjectURL(url); done(); };
            a.play().catch(() => done());
          });
          if (!active()) return;
          if (a.error) { fallbackFrom = i; break; }
        }
        if (fallbackFrom >= chunks.length) { if (active()) set({ speaking: false }); return; }
      } catch {
        if (!active()) return;
        fallbackFrom = 0;
      }
      const rest = chunks.slice(fallbackFrom).join(" ");
      if (!active() || !("speechSynthesis" in window)) return;
      const u = new SpeechSynthesisUtterance(rest || t);
      u.lang = "es-PE";
      const v = pickVoice();
      if (v) u.voice = v;
      u.rate = 1.05;
      u.pitch = 1.1;
      u.onstart = () => { if (active()) set({ speaking: true }); };
      u.onend = u.onerror = () => { if (active()) set({ speaking: false }); };
      window.speechSynthesis.speak(u);
    },
    [set],
  );
}

export const stopVoice = stopAll;
