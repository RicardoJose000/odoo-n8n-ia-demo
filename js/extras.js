/* n8n workflow canvas + Odoo modules view */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const NS = "http://www.w3.org/2000/svg";

  const G = {
    mail: '<path d="M3 6h18v12H3z"/><path d="M3 7l9 6 9-6"/>',
    ai: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    split: '<path d="M4 12h6"/><path d="M10 12l5-5h5"/><path d="M10 12l5 5h5"/>',
    odoo: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/>',
    task: '<path d="M5 4h14v16H5z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    chart: '<path d="M5 20V11"/><path d="M10 20V5"/><path d="M15 20v-7"/><path d="M20 20V8"/>',
    lead: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/><path d="M17 4l2-2"/>'
  };
  const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${G[k]}</svg>`;

  /* ================= n8n workflow ================= */
  const C = { trig: "#9D7BFF", ai: "#35D4C0", if: "#FFB357", odoo: "#7C9CFF", out: "#3DDC97" };
  const NODES = [
    { id: "n1", x: 100, y: 150, t: "Correo nuevo", s: "Trigger · IMAP", g: "mail", c: C.trig, cls: "trigger", log: 'Correo recibido de Grupo Lomas: "Cotización para 200 piezas"' },
    { id: "n2", x: 290, y: 150, t: "Leer y clasificar", s: "Agente IA", g: "ai", c: C.ai, log: "IA: área Ventas · prioridad Alta · confianza 94%" },
    { id: "n3", x: 480, y: 150, t: "¿Prioridad alta?", s: "IF", g: "split", c: C.if, log: "Condición cumplida: prioridad Alta" },
    { id: "n7", x: 670, y: 290, t: "Aviso al líder", s: "Odoo · Conversaciones", g: "lead", c: C.out, cls: "end", log: "Aviso enviado al líder de Ventas" },
    { id: "n4", x: 670, y: 150, t: "Buscar responsable", s: "Odoo · menor carga", g: "search", c: C.odoo, log: "Responsable con menor carga en Ventas: Jorge Salinas (1 tarea)" },
    { id: "n5", x: 860, y: 150, t: "Crear tarea", s: "Odoo · Proyecto", g: "task", c: C.odoo, log: "Tarea creada en Odoo · entrega mañana" },
    { id: "n6", x: 1050, y: 150, t: "Avisar responsable", s: "Correo + Odoo", g: "bell", c: C.out, cls: "end", log: "Jorge Salinas recibió la tarea con el resumen de la IA" },
    { id: "c1", x: 100, y: 455, t: "Todos los días", s: "Cron · 08:00", g: "clock", c: C.trig, cls: "trigger", log: "Seguimiento diario iniciado · 08:00" },
    { id: "c2", x: 290, y: 455, t: "Revisar vencimientos", s: "Odoo · tareas abiertas", g: "odoo", c: C.odoo, log: "12 tareas abiertas · 3 por vencer · 1 vencida" },
    { id: "c3", x: 480, y: 455, t: "Recordatorios", s: "Correo · responsables", g: "bell", c: C.out, log: "3 recordatorios enviados antes de vencer" },
    { id: "c4", x: 670, y: 455, t: "Resumen del día", s: "Agente IA", g: "ai", c: C.ai, log: "IA redactó el resumen del día en 4 líneas" },
    { id: "c5", x: 860, y: 455, t: "Correo a Carlos", s: "Correo · 08:05", g: "mail", c: C.out, log: "Resumen diario entregado a Carlos" },
    { id: "c6", x: 1050, y: 455, t: "Tablero dirección", s: "Odoo · Tableros", g: "chart", c: C.odoo, cls: "end", log: "Indicadores actualizados en el tablero" }
  ];
  const LINKS = [["n1", "n2"], ["n2", "n3"], ["n3", "n4"], ["n3", "n7", "alta"], ["n4", "n5"], ["n5", "n6"], ["c1", "c2"], ["c2", "c3"], ["c3", "c4"], ["c4", "c5"], ["c5", "c6"]];
  const SEQ = [["n1"], ["n2"], ["n3"], ["n4", "n7"], ["n5"], ["n6"], ["c1"], ["c2"], ["c3"], ["c4"], ["c5"], ["c6"]];
  const HW = 75; // half node width in viewBox units

  function buildFlow() {
    const wf = $("#wf"); if (!wf) return null;
    const svgEl = $(".wf-links", wf);
    const byId = {};
    NODES.forEach(n => {
      const d = document.createElement("div");
      d.className = "wf-node" + (n.cls ? " " + n.cls : "");
      d.style.left = (n.x / 1200 * 100) + "%"; d.style.top = (n.y / 560 * 100) + "%"; d.style.setProperty("--c", n.c);
      d.innerHTML = `<span class="wf-ic">${svg(n.g)}</span><span class="wf-t"><b>${n.t}</b><span>${n.s}</span></span><i class="wf-ok">✓</i><em class="wf-items">1 item</em>`;
      wf.appendChild(d); n.el = d; byId[n.id] = n;
    });
    const links = LINKS.map(([a, b, label]) => {
      const A = byId[a], B = byId[b];
      const x1 = A.x + HW, y1 = A.y, x2 = B.x - HW, y2 = B.y, dx = Math.max(36, (x2 - x1) / 2);
      const d = `M${x1} ${y1} C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
      const base = document.createElementNS(NS, "path"); base.setAttribute("d", d); base.setAttribute("class", "base");
      const lit = document.createElementNS(NS, "path"); lit.setAttribute("d", d); lit.setAttribute("class", "lit" + (label ? " alt" : ""));
      svgEl.appendChild(base); svgEl.appendChild(lit);
      const len = lit.getTotalLength ? lit.getTotalLength() : 200;
      lit.style.strokeDasharray = len; lit.style.strokeDashoffset = len;
      if (label) { const t = document.createElementNS(NS, "text"); t.setAttribute("x", x1 + 6); t.setAttribute("y", y1 + 92); t.setAttribute("text-anchor", "end"); t.textContent = "alta"; svgEl.appendChild(t); }
      return { a, b, lit, len };
    });
    return { byId, links };
  }

  let FLOW = null, running = false, runs = 0;
  function resetFlow() {
    FLOW.links.forEach(l => { l.lit.style.transition = "none"; l.lit.style.strokeDashoffset = l.len; });
    NODES.forEach(n => n.el.classList.remove("run", "done"));
  }
  function runFlow() {
    if (!FLOW || running) return;
    running = true; runs++;
    const log = $("#wfLog"), btn = $("#wfRun");
    if (btn) btn.setAttribute("aria-disabled", "true");
    resetFlow();
    const say = (txt, ok) => { if (log) log.innerHTML = `<span>${ok ? "✓" : "›"}</span> ${txt}`; };
    say("Ejecutando flujo...");
    const step = 0.62; // seconds per node
    const g = window.gsap;
    const tl = g ? g.timeline() : null;
    const at = (t, fn) => tl ? tl.call(fn, null, t) : setTimeout(fn, t * 1000);
    SEQ.forEach((ids, i) => {
      const t0 = i * step;
      // light incoming links
      at(t0, () => {
        FLOW.links.filter(l => ids.includes(l.b)).forEach(l => { l.lit.style.transition = `stroke-dashoffset ${step * 0.75}s cubic-bezier(.22,1,.36,1)`; l.lit.style.strokeDashoffset = 0; });
      });
      at(t0 + step * 0.45, () => ids.forEach(id => FLOW.byId[id].el.classList.add("run")));
      at(t0 + step * 0.95, () => {
        ids.forEach(id => { const n = FLOW.byId[id]; n.el.classList.remove("run"); n.el.classList.add("done"); });
        say(ids.map(id => FLOW.byId[id].log).join(" · "), true);
      });
    });
    at(SEQ.length * step + 0.3, () => {
      say(`Ejecución ${runs} completa · 13 nodos · 2 flujos · 0 errores · sin intervención manual`, true);
      running = false; if (btn) btn.removeAttribute("aria-disabled");
    });
  }

  /* ================= Odoo modules ================= */
  const MG = {
    proyecto: '<path d="M4 5h4v14H4z"/><path d="M10 5h4v9h-4z"/><path d="M16 5h4v6h-4z"/>',
    crm: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8"/>',
    ventas: '<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="8" r="1.3"/>',
    factura: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 10h6"/><path d="M9 14h6"/><path d="M9 18h3"/>',
    compras: '<path d="M3 4h3l2.2 11h10.3L21 7H7"/><circle cx="10" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
    inventario: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4"/><path d="M12 12v8"/>',
    conv: '<path d="M4 5h16v11H10l-6 4z"/><path d="M8 9.5h8"/><path d="M8 12.5h5"/>',
    cal: '<path d="M4 6h16v14H4z"/><path d="M4 10h16"/><path d="M8 3v5"/><path d="M16 3v5"/>',
    tableros: '<path d="M5 20V11"/><path d="M10 20V5"/><path d="M15 20v-7"/><path d="M20 20V8"/>',
    docs: '<path d="M3 7h6l2 2h10v10H3z"/>',
    firma: '<path d="M15 4l5 5L9 20H4v-5z"/><path d="M13 6l5 5"/>',
    empleados: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 2.7-6 6-6s6 2 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14c3 0 5 2 5 5"/>'
  };
  const MODS = [
    { k: "proyecto", n: "Proyecto", c: "#4D7CFF", hoy: "off", plan: "Tareas con responsable y fecha" },
    { k: "ventas", n: "Ventas", c: "#FFB357", hoy: "part", plan: "Cotizaciones con seguimiento" },
    { k: "crm", n: "CRM", c: "#FFB357", hoy: "off", plan: "Prospectos que no se olvidan" },
    { k: "factura", n: "Facturación", c: "#4D7CFF", hoy: "part", plan: "Cobranza con recordatorios" },
    { k: "compras", n: "Compras", c: "#35D4C0", hoy: "off", plan: "Órdenes por stock bajo" },
    { k: "inventario", n: "Inventario", c: "#35D4C0", hoy: "part", plan: "Alertas de existencias" },
    { k: "conv", n: "Conversaciones", c: "#9D7BFF", hoy: "off", plan: "Avisos dentro de Odoo" },
    { k: "cal", n: "Calendario", c: "#9D7BFF", hoy: "off", plan: "Entregas y vencimientos" },
    { k: "tableros", n: "Tableros", c: "#3DDC97", hoy: "off", plan: "Indicadores para dirección" },
    { k: "docs", n: "Documentos", c: "#3DDC97", hoy: "off", plan: "Archivos en su lugar" },
    { k: "firma", n: "Firma electrónica", c: "#9D7BFF", hoy: "off", plan: "Aprobaciones sin papel" },
    { k: "empleados", n: "Empleados", c: "#4D7CFF", hoy: "off", plan: "Áreas, roles y cargas" }
  ];
  const HOY_TXT = { off: ["Sin usar", "Disponible, sin configurar"], part: ["Uso parcial", "Se usa, pero se captura a mano"] };

  function buildMods() {
    const box = $("#mods"); if (!box) return;
    box.innerHTML = MODS.map(m => `<div class="mod" style="--c:${m.c}" data-k="${m.k}"><span class="mod-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${MG[m.k]}</svg></span><b>${m.n}</b><span class="mod-d"></span><em class="mod-st"></em></div>`).join("");
    box.querySelectorAll(".mod").forEach(el => { el.querySelector(".mod-st").style.fontStyle = "normal"; });
  }
  let mode = "hoy";
  function setMode(m) {
    mode = m;
    const seg = $(".seg"), pill = $(".seg-pill");
    if (seg) seg.querySelectorAll("button").forEach(b => { const on = b.dataset.mode === m; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); if (on && pill) { pill.style.width = b.offsetWidth + "px"; pill.style.transform = `translateX(${b.offsetLeft - 5}px)`; } });
    const els = document.querySelectorAll(".mod");
    els.forEach((el, i) => {
      const d = MODS[i];
      const apply = () => {
        el.classList.remove("off", "part", "on");
        if (m === "plan") { el.classList.add("on"); el.querySelector(".mod-d").textContent = d.plan; el.querySelector(".mod-st").textContent = "Activo"; }
        else { el.classList.add(d.hoy); el.querySelector(".mod-d").textContent = HOY_TXT[d.hoy][1]; el.querySelector(".mod-st").textContent = HOY_TXT[d.hoy][0]; }
      };
      if (window.gsap && el.dataset.ready) {
        window.gsap.timeline({ delay: i * 0.045 })
          .to(el, { rotateY: 90, duration: .22, ease: "power2.in" })
          .add(apply)
          .to(el, { rotateY: 0, duration: .45, ease: "back.out(1.6)" });
      } else { apply(); el.dataset.ready = "1"; }
    });
    // meter
    const val = m === "plan" ? 85 : 1;
    const fg = $("#meterFg"), num = $("#meterVal"), txt = $("#meterTxt");
    const L = 2 * Math.PI * 52;
    if (fg) fg.style.strokeDashoffset = L * (1 - val / 100);
    if (txt) txt.textContent = m === "plan" ? "de uso objetivo al cerrar el plan (estimado)" : "del potencial en uso hoy, según usted";
    if (num) {
      if (window.gsap) { const o = { v: +num.textContent || 0 }; window.gsap.to(o, { v: val, duration: 1.3, ease: "power3.out", onUpdate: () => num.textContent = Math.round(o.v) }); }
      else num.textContent = val;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    FLOW = buildFlow();
    const btn = $("#wfRun"); if (btn) btn.addEventListener("click", runFlow);
    buildMods();
    const seg = $(".seg");
    if (seg) seg.addEventListener("click", e => { const b = e.target.closest("button[data-mode]"); if (b && b.dataset.mode !== mode) setMode(b.dataset.mode); });
    setMode("hoy");
    window.addEventListener("resize", () => { const b = document.querySelector(".seg button.on"), p = $(".seg-pill"); if (b && p) { p.style.width = b.offsetWidth + "px"; p.style.transform = `translateX(${b.offsetLeft - 5}px)`; } });
  });

  window.Extras = { runFlow, setMode, isRunning: () => running };
})();
