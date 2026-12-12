/* KyraNoHard · carga diferida del asistente (act. 55, juez de rendimiento).
   js/assistant.js pesa 44 KB comprimidos (160 KB sin comprimir) y antes se bajaba y se interpretaba en TODAS las páginas,
   aunque casi nadie abra el asistente. Este archivo chico lo reemplaza en las páginas: dibuja el mismo botón
   «Asistente» (mismo id, mismo aspecto) y recién cuando alguien lo toca (o la barra de abajo, o «Preguntale al
   asistente») baja js/assistant.js, le pasa la misma configuración de la página y lo abre. Mientras baja se ve
   «Cargando el asistente…». Si no se puede bajar, el botón queda como estaba y avisa «Probá de nuevo».
   Si js/assistant.js ya está cargado (o se carga por otro lado), este archivo no hace nada: manda el de verdad.
   No toca nada del asistente en sí: no lo modifica ni lo reemplaza, solo decide cuándo se baja. */
(function (root) {
  "use strict";
  if (typeof document === "undefined") return;
  const CT = root.CT || (root.CT = {});
  if (CT.CTAssistant) return;   // el asistente de verdad ya está

  // Mismas reglas del botón que js/assistant.js (las pruebas verifican que sigan iguales) + el aviso de carga
  const CSS = `
#ctas-btn{position:fixed;right:16px;bottom:16px;z-index:9998;display:flex;align-items:center;gap:8px;padding:13px 18px;border:0;border-radius:999px;background:#2a56d8;color:#fff;font:600 15px var(--font);cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}
#ctas-btn:focus-visible{outline:3px solid var(--acc,#2556d9);outline-offset:2px;box-shadow:none}
@media(max-width:560px){#ctas-btn{right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:48px;height:48px;padding:0;justify-content:center}#ctas-btn .lb{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}#ctas-btn svg{width:22px;height:22px}}
#ctas-btn:active{transform:scale(.96)}
#ctas-btn[aria-busy=true]{cursor:progress;opacity:.75}
#ctas-ld{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:10000;max-width:calc(100vw - 32px);padding:10px 16px;border-radius:999px;background:#16191f;color:#fff;font:600 15px var(--font,system-ui,sans-serif);box-shadow:0 4px 16px rgba(0,0,0,.3)}`;

  let CFG = null, loading = null, busy = false, btn = null, note = null;
  const ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span class="lb">Asistente</span>';
  const STUB = {};

  // Aviso visible también en el teléfono, donde el botón redondo queda oculto detrás de la barra de abajo
  const say = (text, ms) => {
    if (!note) { note = document.createElement("div"); note.id = "ctas-ld"; note.setAttribute("role", "status"); document.body.appendChild(note); }
    note.textContent = text; note.hidden = !text;
    clearTimeout(say.t); if (ms) say.t = setTimeout(() => { if (note) note.hidden = true; }, ms);
  };

  // Baja js/assistant.js una sola vez; si falla, se puede volver a intentar
  const real = () => loading || (loading = new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = "js/assistant.js";
    s.onload = () => { const A = CT.CTAssistant; if (A && A !== STUB && typeof A.mount === "function") res(A); else { loading = null; rej(new Error("asistente incompleto")); } };
    s.onerror = () => { loading = null; s.remove(); rej(new Error("sin conexión")); };
    document.head.appendChild(s);
  }));

  const open = async () => {
    if (busy) return; busy = true;
    if (btn) { btn.setAttribute("aria-busy", "true"); btn.setAttribute("aria-label", "Cargando el asistente"); }
    say("Cargando el asistente…");
    try {
      const A = await real();
      if (btn) { btn.remove(); btn = null; }   // el asistente pone su propio botón (mismo id); si quedara este, no se armaría
      A.mount(CFG || {});
      say("");
      if (typeof A.open === "function") await A.open();
    } catch (e) {
      if (btn) { btn.removeAttribute("aria-busy"); btn.setAttribute("aria-label", "Asistente"); }
      say("No se pudo cargar el asistente. Revisá la conexión y probá de nuevo.", 6000);
    } finally { busy = false; }
  };

  STUB.mount = cfg => {
    CFG = cfg || {};
    if (document.getElementById("ctas-btn")) return;
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    btn = document.createElement("button"); btn.id = "ctas-btn"; btn.type = "button";
    btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-label", "Asistente");
    btn.innerHTML = ICON;
    btn.addEventListener("pointerdown", () => { real().catch(() => null); }, { once: true });   // empieza a bajar apenas se apoya el dedo
    btn.onclick = open;
    document.body.appendChild(btn);
  };
  STUB.open = open;
  CT.CTAssistant = STUB;
})(typeof self !== "undefined" ? self : this);
