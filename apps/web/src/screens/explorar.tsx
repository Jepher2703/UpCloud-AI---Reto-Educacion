import { useEffect, useRef } from "react";
import { ArrowLeft } from "lucide-react";
import { CARRERA_BY_ID } from "@rumbo/engine";
import { useApp } from "../store";
import { urlVideo, useVideos } from "../videos";

/** Video guía + mini reto de una carrera. Es una página autónoma dentro de un iframe que avisa con postMessage. */
export function Explorar() {
  const { s, set, go, addXp, badge } = useApp();
  const videos = useVideos();
  const reacciones = useRef(new Set<string>());
  const id = s.sel;
  const carrera = id ? CARRERA_BY_ID[id] : undefined;
  const video = id ? videos.get(id) : undefined;

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin) return;
      const d = e.data as { tipo?: string; carrera?: string; nivel?: number } | null;
      if (!d || typeof d !== "object" || d.carrera !== id || !id) return;
      if (d.tipo === "rumbo-reto-terminado" && !reacciones.current.has("fin")) {
        reacciones.current.add("fin");
        addXp(20);
        badge("retador");
      }
      if (d.tipo === "rumbo-reto-reaccion" && typeof d.nivel === "number" && !reacciones.current.has("reaccion")) {
        reacciones.current.add("reaccion");
        const delta = d.nivel >= 0 ? 1 : -1;
        set((o) => ({ bonus: { ...o.bonus, [id]: (o.bonus[id] ?? 0) + delta } }));
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [id, set, addXp, badge]);

  const volver = () => go(s.videoOrigin);
  const etiqueta = s.videoOrigin === "carreras" ? "Todas las carreras" : s.videoOrigin === "detail" ? "Ficha de la carrera" : "Tus 3 rumbos";

  return (
    <main className="explorar-screen flex h-dvh flex-col bg-white">
      <div className="flex shrink-0 items-center gap-3 border-b-2 border-line px-3 py-2 safe-top">
        <button onClick={volver} className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white px-4 text-sm font-bold">
          <ArrowLeft size={18} aria-hidden />{etiqueta}
        </button>
        <p className="min-w-0 truncate text-sm font-semibold text-ink2">{carrera?.nombre ?? ""}</p>
      </div>
      {video ? (
        <iframe
          key={video.slug}
          src={urlVideo(video.slug, s.voiceOn)}
          title={`Video guía y reto de ${video.nombre}`}
          aria-label={`Video guía y reto de ${video.nombre}`}
          allow="autoplay"
          className="w-full flex-1 border-0"
        />
      ) : (
        <p className="p-6 text-center text-ink2">{videos.size ? "Esta carrera todavía no tiene video guía." : "Cargando…"}</p>
      )}
    </main>
  );
}
