# Rumbo — orientación vocacional con IA para estudiantes peruanos

**UpCloud AI · Reto Educación · HACK[CIS] UNI 2026 · Track Manantial (IA & Educación)**

**Pruébalo ahora (celular o computadora):** https://jepher2703.github.io/UpCloud-AI---Reto-Educacion/

No hace falta instalar nada ni crear una cuenta. Para ver la interfaz como en un celular, usa la vista móvil del navegador (F12 → ícono de dispositivo).

---

## El problema

A los 15–17 años, muchos estudiantes peruanos eligen qué estudiar sin conocer las opciones reales, cuánto cuestan ni qué salidas laborales tienen, y sin una persona con tiempo para orientarlos. Rumbo no elige por ellos: **orienta, no decide**.

## Qué hace

1. **Conversa como un Akinator.** Rumbi, una guía con IA, hace preguntas cortas y concretas (casi siempre de elegir entre dos opciones) para conocer los intereses del estudiante, cuánto podría pagar su familia, qué le preocupa, qué tipo de estudio le atrae y qué cursos se le dan mejor. Una barra "Conociéndote" muestra cuánto falta. **"Ver mis opciones" aparece solo cuando ya hay datos suficientes** (con topes para que nadie quede atrapado en preguntas sin fin).
2. **Recomienda al menos 3 caminos** de un catálogo cerrado de **40 carreras** (universitarias y técnicas), con el motivo de cada una citando las propias palabras del estudiante y un nivel de encaje: *alto*, *medio* o *exploratorio*.
3. **Muestra datos reales y con fuente:** requisitos, duración, pensión referencial, ingresos de egresados y demanda laboral. Si no hay dato, lo dice; no lo inventa.
4. **Ayuda a explorar:** video guía de 1 minuto y un reto de 3 niveles por carrera, comparación, favoritos, becas y créditos, y una pantalla **"Para la familia"** con inversión total y preguntas para conversar en casa.
5. **Responde dudas** en un chat flotante (costos, sueldos, "¿y si no ingreso?") usando solo los datos del catálogo.
6. **Habla.** Rumbi puede leer en voz alta (voz Sol; si no está disponible, la voz del navegador). Se puede silenciar.

## Cómo está armado

```
Navegador (PWA React)  ──HTTPS──►  API Gateway  ──►  AWS Lambda (Python)  ──►  Amazon Bedrock
GitHub Pages                        (HTTP API)         manantial-orientador       Claude Haiku 4.5
                                                              │                   + Guardrails
                                                              └──► Sol (voz, solo /tts)
```

| Carpeta | Qué es |
|---|---|
| `apps/web` | La app: React + Vite, instalable como PWA, funciona en celular y escritorio. |
| `apps/api` | Servidor local (Hono) para desarrollo: reenvía `/api/orientar/*` a AWS y hace de proxy de voz. |
| `packages/` y `data/` | Motor local de respaldo (perfiles de ejemplo) y el catálogo de 40 carreras. |
| `backend/lambda` | **El cerebro**: Lambda con rutas `/chat`, `/recomendar`, `/preguntar`, `/tts`, `/salud`. |
| `backend/guardrail` | Scripts de Amazon Bedrock Guardrails. |
| `backend/pruebas` | Pruebas locales y simulación de jóvenes ficticios. |
| `backend/contrato_api.md` | Contrato de la API. |
| `evals/`, `docs/` | Evaluaciones y comparativas. |

**Quién decide qué.** El modelo conversa y extrae el perfil (RIASEC, presupuesto, preocupaciones…), pero **el código decide**: cuándo hay datos suficientes para recomendar, qué carreras salen (emparejamiento determinista contra el catálogo) y qué cifras se muestran (solo las de las fuentes). El modelo explica; no inventa carreras ni números.

## Seguridad y responsabilidad con menores

- **Sin datos reales de menores.** Todas las pruebas usan perfiles ficticios, y la app no pide nombre completo, DNI ni colegio. Los datos personales que se cuelen en un mensaje se anonimizan antes del modelo.
- **Amazon Bedrock Guardrails** en entrada y salida: insultos, temas ajenos, diagnósticos y datos personales.
- **Señales de crisis:** ante mensajes de angustia o autolesión, Rumbi no da consejos de carrera: responde con un mensaje fijo de apoyo y la **Línea 113, opción 5 (salud mental, Minsa)**. Si el modelo llegara a citar otro número de ayuda, se descarta y se usa el mensaje fijo.
- **Apodos filtrados**, sin lenguaje inapropiado, para que se puedan mostrar en el colegio y en casa.
- **Sin promesas que no podemos respaldar:** no se prometen horarios, turnos ni "compatibilidad con trabajar".
- La API **no guarda nada**: el historial y el perfil viven en el navegador del estudiante.

## Datos

Ingresos y demanda laboral salen **solo** de dos fuentes oficiales:

- Estudio n.º 004 de Pronabec/Minedu (ingresos de egresados).
- Encuesta de Demanda Ocupacional 2025 del MTPE.

Las pensiones son **referenciales** (rangos del catálogo) y las becas son orientativas: siempre se invita a confirmar requisitos y fechas en la fuente oficial. Los textos del modelo pasan por filtros que quitan afirmaciones que los datos no respaldan.

## Cómo correrlo en tu computadora

Requisitos: Node 22 o superior.

```bash
npm install
npm run data
cp .env.example .env        # completa ORIENTADOR_API_URL con la URL de tu API Gateway
npm run dev:api             # http://localhost:8787
npm run dev                 # http://localhost:5173
```

Alternativa sin servidor local: crea `apps/web/.env.local` con `VITE_ORIENTADOR_URL=<URL de la API>` y ejecuta solo `npm run dev`.

Variables (ver `.env.example`):

| Variable | Para qué |
|---|---|
| `ORIENTADOR_API_URL` | URL base de la API en AWS (sin barra final). **No se sube al repositorio.** |
| `SOL_API_KEY`, `SOL_VOICE_ID` | Voz Sol en el servidor local. Sin clave, se usa la voz del navegador. |

Sin `ORIENTADOR_API_URL` la conversación con IA no funciona, pero los perfiles de ejemplo siguen disponibles gracias al motor local de respaldo.

## Pruebas

```bash
npm test                              # motor local (vitest)
python3 backend/pruebas/test_local.py # lógica del backend con un Bedrock simulado, sin AWS
```

## Despliegue

- **Web:** GitHub Actions publica en GitHub Pages en cada merge a `main`. La URL de la API se toma de la variable de repositorio `ORIENTADOR_API_URL`.
- **Backend:** se empaqueta `backend/lambda` (`handler.py`, `matching.py`, `prompts.py`, `schemas.py` y los datos) y se sube a la Lambda `manantial-orientador`. Las claves viven solo como variables de entorno de la Lambda (`MODEL_ID`, `GUARDRAIL_ID`, `GUARDRAIL_VERSION`, `SOL_API_KEY`), nunca en el repositorio ni en la página.

## Límites que conocemos

- Es una **primera orientación**, no una prueba vocacional ni una recomendación definitiva: la decisión es del estudiante y su familia.
- El catálogo tiene 40 carreras; no cubre todas las opciones del país.
- La voz Sol tarda unos segundos en empezar a hablar. Si falla, se usa la voz del navegador.
- Es una demo de hackathon: la API es pública y tiene topes básicos de uso.

## Más información

- Frontend y flujo del equipo: [`GUIA-EQUIPO.md`](GUIA-EQUIPO.md)
- Backend: [`backend/README.md`](backend/README.md) y [`backend/contrato_api.md`](backend/contrato_api.md)

Licencia: ver [`LICENSE`](LICENSE).
