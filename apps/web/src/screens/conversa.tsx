import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Mic, Send, Sparkles, Square } from "lucide-react";
import { useApp } from "../store";
import { Mascot } from "../Mascot";
import { useVoice, stopVoice } from "../voice";
import { Btn, Note, Screen } from "../ui";
import { iaChat, iaRecomendar, type IaMsg } from "../orientador";

const RASGO: Record<string, string> = {
  R: "Trabajar con cosas, máquinas o herramientas",
  I: "Investigar y resolver problemas",
  A: "Crear, diseñar y expresarte",
  S: "Ayudar y acompañar a otras personas",
  E: "Liderar, convencer y emprender",
  C: "Organizar y trabajar con orden y números",
};
type Riasec = Record<string, { puntaje: number; evidencia: string[] }>;

const saludo = (nick: string) =>
  `¡Hola${nick ? ` ${nick}` : ""}! Soy Rumbi. Voy a conocerte con unas preguntas; no hay respuestas correctas. Para empezar: ¿qué te gusta hacer en tu tiempo libre?`;

interface Reconocedor { lang: string; interimResults: boolean; continuous: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void }
const crearReconocedor = (): Reconocedor | null => {
  const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
};
const hayDictado = () => typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

export function Conversa() {
  const { s, set, go, notify, addXp, badge } = useApp();
  const speak = useVoice();
  const [texto, setTexto] = useState("");
  const [panel, setPanel] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const [oyendo, setOyendo] = useState(false);
  const reco = useRef<Reconocedor | null>(null);
  const dictadoOk = hayDictado();
  const ia = s.ia;
  const hist: IaMsg[] = ia.hist.length ? ia.hist : [{ rol: "assistant", texto: saludo(s.nick) }];
  const turnos = hist.filter((m) => m.rol === "user").length;
  const riasec = ((ia.perfil as { riasec?: Riasec } | null)?.riasec ?? {}) as Riasec;
  const entendido = Object.entries(riasec).filter(([, v]) => v.puntaje >= 2);

  useEffect(() => {
    if (!ia.hist.length) {
      set((o) => ({ ia: { ...o.ia, hist: [{ rol: "assistant", texto: saludo(o.nick) }] } }));
      void speak(saludo(s.nick));
    }
    return () => { stopVoice(); reco.current?.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { fin.current?.scrollIntoView({ block: "end" }); }, [hist.length, ia.busy]);

  const enviar = useCallback(
    async (t: string) => {
      const q = t.trim().slice(0, 500);
      if (!q || ia.busy) return;
      const nuevo: IaMsg[] = [...hist, { rol: "user", texto: q }];
      set((o) => ({ ia: { ...o.ia, hist: nuevo, busy: true, error: null, sugerencias: [] } }));
      setTexto("");
      try {
        const r = await iaChat(nuevo.slice(-24), ia.perfil);
        const conRespuesta: IaMsg[] = [...nuevo, { rol: "assistant", texto: r.mensaje }];
        set((o) => ({ ia: { ...o.ia, hist: conRespuesta, perfil: r.perfil, estado: r.estado, sugerencias: r.tipo === "apoyo" ? [] : (r.sugerencias ?? []), busy: false } }));
        if (turnos === 0) addXp(5);
        void speak(r.mensaje);
      } catch {
        set((o) => ({ ia: { ...o.ia, hist: nuevo, busy: false, error: "No pude conectarme ahora. Revisa tu internet e inténtalo otra vez." } }));
      }
    },
    [hist, ia.busy, ia.perfil, set, speak, turnos, addXp],
  );

  const dictar = () => {
    if (oyendo) { reco.current?.stop(); return; }
    const r = crearReconocedor();
    if (!r) return;
    stopVoice();
    const base = texto.trim();
    r.lang = "es-PE";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      const dicho = Array.from(e.results).map((x) => x[0]?.transcript ?? "").join(" ").trim();
      setTexto(`${base ? base + " " : ""}${dicho}`.slice(0, 500));
    };
    r.onend = () => setOyendo(false);
    r.onerror = () => setOyendo(false);
    reco.current = r;
    setOyendo(true);
    try { r.start(); } catch { setOyendo(false); }
  };

  const verOpciones = async () => {
    if (ia.busy || turnos < 2) return;
    set((o) => ({ ia: { ...o.ia, busy: true, error: null } }));
    try {
      const r = await iaRecomendar(ia.perfil, turnos);
      set((o) => ({ ia: { ...o.ia, rec: r, busy: false } }));
      badge("explorer");
      go("results");
    } catch (e) {
      const poco = e instanceof Error && e.message === "perfil_insuficiente";
      set((o) => ({ ia: { ...o.ia, busy: false, error: poco ? "Cuéntame un poco más de lo que te gusta y lo que te preocupa, y te muestro opciones." : "No pude preparar tus opciones ahora. Inténtalo otra vez." } }));
      if (!poco) notify("Sin conexión con el orientador");
    }
  };

  const listo = ia.estado?.listo_para_recomendar === true;
  return (
    <Screen pad={false}>
      <div className="mx-auto flex h-[100dvh] w-full max-w-[640px] flex-col px-4 pb-3 pt-3 safe-top">
        <header className="flex items-center gap-2">
          <button onClick={() => go(ia.rec ? "results" : "welcome")} aria-label={ia.rec ? "Volver a mis rumbos" : "Volver al inicio"} className="grid h-11 w-11 place-items-center rounded-full border-2 border-line bg-white"><ArrowLeft size={20} aria-hidden /></button>
          <Mascot size={52} mood={ia.busy ? "think" : "happy"} talking={s.speaking} />
          <div className="flex-1">
            <p className="text-[13px] font-semibold text-ink2"><b className="font-display text-base font-extrabold text-ink">rumbo<span className="text-magenta">.</span></b> · Orienta, no decide</p>
            <h1 className="text-xl font-extrabold">Conversemos</h1>
            <p className="text-sm text-ink2">{ia.busy ? "Rumbi está pensando…" : "Cuéntame con tus palabras"}</p>
          </div>
          {entendido.length > 0 && <button onClick={() => setPanel(!panel)} aria-expanded={panel} className="min-h-11 rounded-full border-2 border-line bg-white px-3 text-sm font-semibold">Lo que entiendo</button>}
        </header>

        {panel && (
          <section className="mt-2 rounded-2xl border-2 border-line bg-white p-3" aria-label="Lo que voy entendiendo de ti">
            <h2 className="text-base font-extrabold">Lo que voy entendiendo de ti</h2>
            <ul className="mt-1 grid gap-2 pl-0">
              {entendido.map(([l, v]) => (
                <li key={l} className="list-none text-sm"><b>{RASGO[l]}</b>{v.evidencia?.[0] && <span className="block text-ink2">Tú dijiste: «{v.evidencia[0]}»</span>}</li>
              ))}
            </ul>
            {ia.estado && <p className="mt-2 text-sm text-ink2">Cuánto te conozco: <b>{ia.estado.confianza === "alta" ? "bastante" : ia.estado.confianza === "media" ? "algo" : "todavía poco"}</b></p>}
          </section>
        )}

        <div className="mt-2 flex-1 overflow-y-auto py-2" aria-live="polite">
          {hist.map((m, i) => (
            <div key={i} className={`my-2 flex ${m.rol === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[86%] whitespace-pre-wrap rounded-[20px] px-3.5 py-2.5 text-[16px] ${m.rol === "user" ? "rounded-br-md bg-ink text-white" : "rounded-bl-md border border-line bg-white"}`}>{m.texto}</div>
            </div>
          ))}
          {ia.busy && <div className="my-2 flex justify-start"><div className="animate-pulse rounded-[20px] rounded-bl-md border border-line bg-white px-3.5 py-2.5 text-ink2">Pensando…</div></div>}
          {ia.error && <Note tone="magenta">{ia.error}</Note>}
          <div ref={fin} />
        </div>

        <div className="border-t border-line pt-2">
          {ia.sugerencias.length > 0 && !ia.busy && (
            <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4">
              {ia.sugerencias.map((q) => <button key={q} onClick={() => void enviar(q)} className="min-h-11 shrink-0 rounded-full border-2 border-line bg-white px-3 text-sm font-semibold">{q}</button>)}
            </div>
          )}
          {turnos >= 2 && (
            <div className="mb-2">
              <Btn small variant={listo ? "primary" : "secondary"} disabled={ia.busy} onClick={() => void verOpciones()}>
                <Sparkles size={18} aria-hidden />Ver mis opciones<ArrowRight size={18} aria-hidden />
              </Btn>
              {!listo && <p className="mt-1 text-center text-xs text-ink2">Si me cuentas un poco más, tus opciones serán más precisas. Si no, serán más generales.</p>}
            </div>
          )}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}>
            <label htmlFor="conversa-in" className="sr-only">Escribe tu respuesta</label>
            <input id="conversa-in" value={texto} maxLength={500} onChange={(e) => setTexto(e.target.value)} disabled={ia.busy} placeholder="Escribe aquí…" autoComplete="off" className="min-h-12 flex-1 rounded-2xl border-2 border-line bg-white px-3 text-[16px]" />
            {dictadoOk && <button type="button" onClick={dictar} disabled={ia.busy} aria-pressed={oyendo} aria-label={oyendo ? "Detener el dictado" : "Dictar con el micrófono"} className={`grid h-12 w-12 place-items-center rounded-2xl border-2 ${oyendo ? "border-magenta bg-magenta-soft text-magenta" : "border-line bg-white"} disabled:opacity-40`}>{oyendo ? <Square size={18} aria-hidden /> : <Mic size={20} aria-hidden />}</button>}
            <button type="submit" disabled={ia.busy || !texto.trim()} aria-label="Enviar" className="grid h-12 w-12 place-items-center rounded-2xl bg-magenta text-white disabled:opacity-40"><Send size={20} aria-hidden /></button>
          </form>
          <p className="mt-2 text-center text-xs text-ink2">{oyendo ? "Te escucho… habla y se escribe sola." : "No escribas tu nombre completo ni tu DNI."}</p>
        </div>
      </div>
    </Screen>
  );
}
