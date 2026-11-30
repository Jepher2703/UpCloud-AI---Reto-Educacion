/** Piezas visuales que muestran lo que devuelve el modelo orientador (explicaciones, presupuesto, mercado). */
import { money } from "@rumbo/engine";
import { Card, Note, Tag } from "../ui";
import { arr, type IaMercado, type IaRec, type IaResultado } from "../orientador";

const ESTADO_TONO: Record<string, "lago" | "sol" | "magenta" | "ink"> = { cabe_en_cualquiera: "lago", solo_economica_o_publica: "sol", fuera: "magenta", sin_dato: "ink" };
const soles = (n?: number | null) => (n == null ? "—" : money(n));

export const primerPorQue = (r: IaRec) => {
  const p = r.por_que_te_encaja?.[0];
  return p ? `Te encaja porque ${p.rasgo.charAt(0).toLowerCase()}${p.rasgo.slice(1)}${p.evidencia ? ` (tú dijiste: «${p.evidencia}»)` : ""}.` : "";
};

/** Resumen corto para la tarjeta de “Tus 3 rumbos”. */
export function IaTarjeta({ r }: { r: IaRec }) {
  const tono = ESTADO_TONO[r.presupuesto?.estado ?? "sin_dato"] ?? "ink";
  const d = r.mercado?.demanda_texto;
  return (
    <div className="mt-3 grid gap-2">
      {r.pension && <div className="flex flex-wrap items-center gap-1.5 text-sm"><Tag tone={tono}>Pensión {soles(r.pension.min)}–{soles(r.pension.max)} al mes</Tag></div>}
      {r.presupuesto?.mensaje && <Note tone={tono === "magenta" ? "magenta" : tono === "lago" ? "lago" : "sol"}>{r.presupuesto.mensaje}</Note>}
      {d && <p className="text-sm text-ink2">{d}</p>}
    </div>
  );
}

function Lista({ titulo, items }: { titulo: string; items: string[] }) {
  if (!items.length) return null;
  return <><h3 className="mt-3 text-lg font-extrabold">{titulo}</h3><ul className="mt-1 list-disc space-y-1 pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ul></>;
}

/** Pestaña “¿Es para mí?”: la explicación completa del modelo. */
export function IaExplica({ r }: { r: IaRec }) {
  const ra = r.ruta_alterna;
  return (
    <>
      <Card className="career-info-card">
        <h2 className="text-xl font-extrabold">Por qué podría encajarte</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          {(r.por_que_te_encaja ?? []).map((p, i) => <li key={i}><b>{p.rasgo}</b>{p.evidencia && <span className="block text-ink2">Tú dijiste: «{p.evidencia}»</span>}</li>)}
        </ul>
        <div className="mt-3 grid gap-2">{arr(r.ten_en_cuenta).map((t) => <Note key={t} tone="magenta">{t}</Note>)}</div>
        {r.responde_a_tu_preocupacion && <><h3 className="mt-3 text-lg font-extrabold">Sobre lo que te preocupa</h3><p className="mt-1">{r.responde_a_tu_preocupacion}</p></>}
        <Lista titulo="Cómo explorarla" items={arr(r.como_explorarla)} />
      </Card>
      {ra?.nombre && (
        <Card className="career-info-card">
          <h2 className="text-xl font-extrabold">Otra ruta hacia lo mismo</h2>
          <p className="mt-1"><b>{ra.nombre}</b>{ra.tipo ? ` · ${ra.tipo}` : ""}{ra.duracion_anios ? ` · ${ra.duracion_anios} años` : ""}</p>
          {ra.pension_min != null && <p className="text-sm text-ink2">Pensión referencial {soles(ra.pension_min)}–{soles(ra.pension_max)} al mes.</p>}
          {ra.presupuesto_mensaje && <p className="mt-1 text-sm">{ra.presupuesto_mensaje}</p>}
        </Card>
      )}
      {r.resumen_familia && <Card className="career-info-card"><h2 className="text-xl font-extrabold">Para conversar en familia</h2><p className="mt-1">{r.resumen_familia}</p></Card>}
    </>
  );
}

const ing = (x?: { promedio: number; p10: number; p90: number } | null) => (x ? `${soles(x.promedio)} al mes (la mayoría entre ${soles(x.p10)} y ${soles(x.p90)})` : null);

/** Pestaña “¿Vale la pena?”: pensión, ingresos y demanda con su fuente. */
export function IaMercado({ r, res }: { r: IaRec; res: IaResultado | null }) {
  const m: IaMercado = r.mercado ?? {};
  return (
    <>
      <Card className="career-info-card">
        <h2 className="text-xl font-extrabold">Lo que cuesta</h2>
        {r.pension && <p className="mt-1">Pensión referencial: <b>{soles(r.pension.min)}–{soles(r.pension.max)}</b> al mes.</p>}
        {r.presupuesto?.mensaje && <p className="mt-1 text-sm">{r.presupuesto.mensaje}</p>}
      </Card>
      <Card className="career-info-card">
        <h2 className="text-xl font-extrabold">Datos del mercado laboral (referenciales)</h2>
        {ing(m.ingreso_primer_anio) && <p className="mt-2">Ingreso en el primer año: <b>{ing(m.ingreso_primer_anio)}</b></p>}
        {ing(m.ingreso_egresados_2018_2022) && <p className="mt-1">Egresados 2018–2022: <b>{ing(m.ingreso_egresados_2018_2022)}</b></p>}
        {!m.ingreso_primer_anio && !m.ingreso_egresados_2018_2022 && <p className="mt-2 text-ink2">No hay una cifra de ingreso propia para esta carrera en las fuentes que usamos.</p>}
        {m.demanda_texto && <p className="mt-2">{m.demanda_texto}</p>}
        {m.nota && <div className="mt-3"><Note tone="sol">{m.nota}</Note></div>}
        {m.calidad_dato === "aproximado" && <div className="mt-3"><Note tone="sol">Dato aproximado: viene de un grupo de carreras parecidas. Tómalo como pista.</Note></div>}
        {res?.fuentes && <p className="mt-3 text-sm text-ink2">Fuentes: {Object.values(res.fuentes).join(" · ")}</p>}
      </Card>
      <Note tone="lago">Son promedios del empleo formal de egresados recientes, no lo que ganarás tú. Elige también por lo que disfrutas.</Note>
    </>
  );
}
