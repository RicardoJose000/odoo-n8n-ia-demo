/* Simulador: Odoo + n8n + IA (datos de ejemplo) */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);

  const AREAS = {
    adm: { name: "Administración", color: "#4D7CFF" },
    ven: { name: "Ventas", color: "#FFB357" },
    com: { name: "Compras e inventario", color: "#35D4C0" },
    ope: { name: "Operación", color: "#9D7BFF" }
  };

  const TEAM_BASE = [
    ["Ana Torres", "adm"], ["Luis Mendoza", "adm"], ["Paola Ríos", "adm"],
    ["Sofía Herrera", "ven"], ["Jorge Salinas", "ven"], ["Valeria Cruz", "ven"], ["Hugo Ramírez", "ven"],
    ["Mariana López", "com"], ["Diego Navarro", "com"], ["Daniela Ortiz", "com"],
    ["Fernanda Vega", "ope"], ["Raúl Castillo", "ope"], ["Andrés Molina", "ope"], ["Emilio Reyes", "ope"]
  ];

  // Solicitudes de ejemplo: from, subject, area, priority, AI summary, reason
  const REQUESTS = [
    { from: "Distribuidora Norte", subj: "Urgente: pedido 1043 sin surtir", area: "ope", pri: "Alta", sum: "El cliente reporta que el pedido 1043 no ha salido. Pide fecha de entrega hoy.", why: "Palabra \"urgente\" y cliente activo con pedido abierto." },
    { from: "Contabilidad cliente", subj: "Reenvío de factura CFDI de noviembre", area: "adm", pri: "Media", sum: "Solicitan el XML y PDF de la factura de noviembre para su cierre contable.", why: "Tema de facturación, sin fecha límite explícita." },
    { from: "Grupo Lomas", subj: "Cotización para 200 piezas", area: "ven", pri: "Alta", sum: "Prospecto pide cotización de 200 piezas con entrega en enero. Posible venta grande.", why: "Oportunidad de venta con volumen alto." },
    { from: "Almacén", subj: "Stock bajo de cajas de empaque", area: "com", pri: "Alta", sum: "Quedan 40 cajas, alcanza para 2 días de envíos. Hay que comprar.", why: "Inventario por debajo del mínimo, afecta envíos." },
    { from: "Proveedor Eléctrico SA", subj: "Alta como proveedor nuevo", area: "com", pri: "Baja", sum: "Envían documentos para darse de alta como proveedor. No es urgente.", why: "Trámite administrativo sin impacto inmediato." },
    { from: "Hotel Real Querétaro", subj: "Seguimiento a propuesta enviada", area: "ven", pri: "Media", sum: "El cliente pregunta si hay descuento por pago anticipado en la propuesta.", why: "Cliente interesado, requiere respuesta comercial." },
    { from: "Cobranza", subj: "Pago pendiente de 45 días", area: "adm", pri: "Alta", sum: "Distribuidora Centro tiene un saldo vencido de 45 días. Hay que dar seguimiento.", why: "Saldo vencido, impacta flujo de efectivo." },
    { from: "Logística", subj: "Programar entrega en Monterrey", area: "ope", pri: "Media", sum: "Coordinar entrega del viernes en Monterrey y confirmar transporte.", why: "Fecha definida, hay margen de 3 días." },
    { from: "Dirección", subj: "Revisar lista de precios 2027", area: "ven", pri: "Baja", sum: "Actualizar la lista de precios para el próximo año con los nuevos costos.", why: "Tarea planeada, sin presión de tiempo." },
    { from: "Banco", subj: "Conciliar estado de cuenta de diciembre", area: "adm", pri: "Media", sum: "Llegó el estado de cuenta de diciembre. Conciliar contra pagos en Odoo.", why: "Proceso de cierre mensual." },
    { from: "Producción", subj: "Orden de compra de material eléctrico", area: "com", pri: "Media", sum: "Se requieren cables y conectores para el proyecto de la próxima semana.", why: "Necesario para un proyecto con fecha." },
    { from: "Chofer ruta Bajío", subj: "Incidencia en ruta Querétaro", area: "ope", pri: "Alta", sum: "Unidad detenida por falla mecánica, 3 entregas en riesgo de retraso.", why: "Incidencia que afecta entregas del día." }
  ];

  const DUE_BY_PRI = { Alta: 1, Media: 3, Baja: 5 };
  const S = {}; // state
  const listeners = [];

  function initials(n) { return n.split(" ").map(p => p[0]).join("").slice(0, 2); }
  function first(n) { return n.split(" ")[0]; }
  function areaOf(id) { return AREAS[id]; }

  function reset() {
    S.day = 1; S.hour = 8; S.seq = 0; S.reqIdx = 0; S.autoCount = 0; S.saved = 0; S.busy = false;
    S.team = TEAM_BASE.map(([name, area], i) => ({ id: i, name, area }));
    S.tasks = []; S.mails = []; S.alerts = [];
    // Arranque con algunas tareas ya en Odoo
    const seed = [
      ["Confirmar entrega a Farmacias del Bajío", "ope", "Media", 10, "doing", 2],
      ["Enviar estado de cuenta a Ferretera Sol", "adm", "Baja", 0, "todo", 4],
      ["Llamar a prospecto Constructora MX", "ven", "Media", 4, "todo", 2],
      ["Inventario mensual de bodega 2", "com", "Media", 7, "doing", 3],
      ["Actualizar ruta de reparto zona sur", "ope", "Baja", 12, "done", 0]
    ];
    seed.forEach(([title, area, pri, who, col, due]) => S.tasks.push({ id: ++S.seq, title, area, pri, who, col, due, auto: false, alerted: 0 }));
    S.alerts = [];
    emit();
  }

  function load(memberId) { return S.tasks.filter(t => t.who === memberId && t.col !== "done").length; }
  function openTasks() { return S.tasks.filter(t => t.col !== "done"); }

  function pickAssignee(area) {
    const people = S.team.filter(m => m.area === area);
    people.sort((a, b) => load(a.id) - load(b.id) || a.id - b.id);
    return people[0];
  }

  function addAlert(type, text) {
    S.alerts.unshift({ type, text, when: `Día ${S.day} · ${String(S.hour).padStart(2, "0")}:00` });
    S.alerts = S.alerts.slice(0, 30);
  }

  function emit(evt) { listeners.forEach(fn => fn(evt)); }

  /* ---------- acciones ---------- */
  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  async function newRequest() {
    if (S.busy) return;
    S.busy = true;
    const r = REQUESTS[S.reqIdx % REQUESTS.length]; S.reqIdx++;
    const mail = { id: S.reqIdx, ...r, state: "active", time: `${String(S.hour).padStart(2, "0")}:${String((S.reqIdx * 7) % 60).padStart(2, "0")}` };
    S.mails.unshift(mail);
    emit({ type: "mail", mail });

    for (let n = 0; n <= 4; n++) {
      emit({ type: "pipe", n, mail });
      if (n === 2) emit({ type: "ai", mail, stage: "think" });
      await sleep(n === 2 ? 900 : 520);
    }
    const who = pickAssignee(r.area);
    const task = { id: ++S.seq, title: r.subj, area: r.area, pri: r.pri, who: who.id, col: "todo", due: DUE_BY_PRI[r.pri], auto: true, alerted: 0, fresh: true };
    S.tasks.unshift(task);
    S.autoCount++; S.saved += 6;
    mail.state = "done";
    S.hour = Math.min(18, S.hour + 1);
    emit({ type: "ai", mail, stage: "done", who, task, load: load(who.id) });
    emit({ type: "assigned", task, who });
    emit();
    task.fresh = false;
    S.busy = false;
  }

  function passDay() {
    S.day++; S.hour = 8;
    // avance natural del equipo
    S.tasks.forEach(t => {
      if (t.col === "done") return;
      const roll = (t.id * 37 + S.day * 11) % 10;
      if (t.col === "doing" && roll < 5) { t.col = "done"; return; }
      if (t.col === "todo" && roll < 6) t.col = "doing";
      t.due -= 1;
    });
    // seguimiento automático
    openTasks().forEach(t => {
      const m = S.team[t.who];
      if (t.due === 1 && t.alerted < 1) {
        t.alerted = 1; S.saved += 3;
        addAlert("warn", `Recordatorio enviado a ${first(m.name)}: "${t.title}" vence mañana.`);
      } else if (t.due === 0 && t.alerted < 2) {
        t.alerted = 2; S.saved += 3;
        addAlert("warn", `Vence hoy: "${t.title}". Aviso a ${first(m.name)} por correo y en Odoo.`);
      } else if (t.due < 0 && t.alerted < 3) {
        t.alerted = 3; S.saved += 5;
        addAlert("bad", `Vencida: "${t.title}". Se avisó al líder de ${areaOf(t.area).name}.`);
      }
    });
    const doneToday = S.tasks.filter(t => t.col === "done").length;
    addAlert("ok", `Resumen diario enviado a Carlos. ${openTasks().length} abiertas, ${doneToday} terminadas.`);
    emit({ type: "day" });
    emit();
  }

  /* ---------- consultas para el agente ---------- */
  function fmtTask(t) {
    const m = S.team[t.who];
    const d = t.due < 0 ? `vencida hace ${-t.due} día${t.due === -1 ? "" : "s"}` : t.due === 0 ? "vence hoy" : `vence en ${t.due} día${t.due === 1 ? "" : "s"}`;
    return `• ${t.title} (${first(m.name)}, ${d})`;
  }

  function answer(qRaw) {
    const q = qRaw.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const open = openTasks();

    // persona
    const person = S.team.find(m => q.includes(first(m.name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
    if (person) {
      const ts = open.filter(t => t.who === person.id);
      if (!ts.length) return `${person.name} no tiene tareas abiertas en este momento. Es buena candidata para lo siguiente que llegue de ${areaOf(person.area).name}.`;
      return `${person.name} (${areaOf(person.area).name}) tiene ${ts.length} tarea${ts.length > 1 ? "s" : ""} abierta${ts.length > 1 ? "s" : ""}:\n${ts.map(fmtTask).join("\n")}`;
    }

    // área
    const areaKey = Object.keys(AREAS).find(k => {
      const n = AREAS[k].name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return q.includes(n.split(" ")[0]) || (k === "com" && (q.includes("inventario") || q.includes("compras"))) || (k === "ope" && q.includes("operacion")) || (k === "adm" && q.includes("admin"));
    });
    if (areaKey) {
      const ts = open.filter(t => t.area === areaKey);
      if (!ts.length) return `${AREAS[areaKey].name} no tiene pendientes abiertos. Todo al día.`;
      const late = ts.filter(t => t.due < 0).length;
      return `${AREAS[areaKey].name} tiene ${ts.length} pendiente${ts.length > 1 ? "s" : ""}${late ? `, ${late} vencido${late > 1 ? "s" : ""}` : ""}:\n${ts.map(fmtTask).join("\n")}`;
    }

    if (/atras|venc|tarde|retras/.test(q)) {
      const late = open.filter(t => t.due < 0), soon = open.filter(t => t.due >= 0 && t.due <= 1);
      if (!late.length && !soon.length) return "Nada atrasado por ahora. Use \"Pasar 1 día\" en la demo y vuelva a preguntar.";
      let s = "";
      if (late.length) s += `Vencidas (${late.length}):\n${late.map(fmtTask).join("\n")}\n\n`;
      if (soon.length) s += `Por vencer (${soon.length}):\n${soon.map(fmtTask).join("\n")}`;
      return s.trim() + "\n\nYa se enviaron los recordatorios a cada responsable.";
    }

    if (/carga|ocupad|trabajo|quien/.test(q)) {
      const ranked = S.team.map(m => ({ m, l: load(m.id) })).sort((a, b) => b.l - a.l);
      const top = ranked.slice(0, 3).map(x => `• ${x.m.name}: ${x.l} abierta${x.l === 1 ? "" : "s"} (${areaOf(x.m.area).name})`).join("\n");
      const free = ranked.filter(x => x.l === 0).length;
      return `Más carga en este momento:\n${top}\n\n${free} persona${free === 1 ? "" : "s"} sin tareas abiertas. Lo nuevo se les asigna primero.`;
    }

    if (/resumen|hoy|como va|estado/.test(q)) {
      const late = open.filter(t => t.due < 0).length, soon = open.filter(t => t.due >= 0 && t.due <= 1).length;
      const done = S.tasks.filter(t => t.col === "done").length;
      const byArea = Object.keys(AREAS).map(k => `• ${AREAS[k].name}: ${open.filter(t => t.area === k).length} abiertas`).join("\n");
      return `Resumen del día ${S.day}:\n${open.length} tareas abiertas, ${done} terminadas, ${soon} por vencer y ${late} vencidas.\n${byArea}\n\nTiempo ahorrado con automatización: ${S.saved} min.`;
    }

    return "En la versión real me conecto a su Odoo y respondo con sus datos. En esta demo puedo contestar sobre pendientes por área o por persona, atrasos, carga del equipo y el resumen del día.";
  }

  /* ---------- render ---------- */
  const el = {};
  function cacheEls() {
    ["mailList", "inboxCount", "flowStatus", "aiSum", "aiArea", "aiPri", "aiWho", "aiDue", "aiWhy", "aiConf", "teamList", "colTodo", "colDoing", "colDone", "cTodo", "cDoing", "cDone", "alertList", "alertCount", "kOpen", "kAuto", "kSoon", "kLate", "kSaved", "simDay", "repBody", "toasts", "pipe", "aiCard"].forEach(id => el[id] = document.getElementById(id));
  }

  function setNum(node, v) {
    if (!node) return;
    if (node.textContent !== String(v)) { node.textContent = v; node.parentElement.classList.remove("bump"); void node.offsetWidth; node.parentElement.classList.add("bump"); }
  }

  function renderMails() {
    el.mailList.innerHTML = S.mails.length ? S.mails.slice(0, 12).map(m =>
      `<li class="mail ${m.state}"><small><span>${m.from}</span><span>${m.time}</span></small><b>${m.subj}</b></li>`).join("")
      : `<li class="mail" style="border-style:dashed;color:var(--muted)">Sin correos nuevos. Presione <b style="display:inline">Nueva solicitud</b>.</li>`;
    el.inboxCount.textContent = S.mails.filter(m => m.state !== "done").length;
  }

  let lastHit = -1;
  function renderTeam() {
    let html = "";
    Object.keys(AREAS).forEach(k => {
      html += `<div class="t-area" style="--c:${AREAS[k].color}"><i></i>${AREAS[k].name}</div>`;
      S.team.filter(m => m.area === k).forEach(m => {
        const l = load(m.id);
        html += `<div class="t-row${m.id === lastHit ? " hit" : ""}" style="--c:${AREAS[k].color}"><span class="av">${initials(m.name)}</span><div><div style="font-size:12.5px;line-height:1.2;margin-bottom:4px">${m.name}</div><div class="t-bar"><i style="width:${Math.min(100, l * 25)}%"></i></div></div><em>${l}</em></div>`;
      });
    });
    el.teamList.innerHTML = html;
    lastHit = -1;
  }

  function cardHTML(t) {
    const m = S.team[t.who];
    const state = t.col === "done" ? "" : t.due < 0 ? " late" : t.due <= 1 ? " soon" : "";
    const due = t.col === "done" ? "listo" : t.due < 0 ? `vencida ${-t.due}d` : t.due === 0 ? "hoy" : `${t.due}d`;
    return `<div class="card${state}${t.fresh ? " new" : ""}" style="--c:${areaOf(t.area).color}"><b>${t.title}</b><div class="card-meta"><span class="av" style="--c:${areaOf(t.area).color}" title="${m.name}">${initials(m.name)}</span><span class="tag ${t.pri.toLowerCase()}">${t.pri}</span><span class="tag">${areaOf(t.area).name.split(" ")[0]}</span>${t.auto ? `<span class="tag auto">AUTO</span>` : ""}<span class="due">${due}</span></div></div>`;
  }

  function renderBoard() {
    const by = c => S.tasks.filter(t => t.col === c);
    el.colTodo.innerHTML = by("todo").map(cardHTML).join("");
    el.colDoing.innerHTML = by("doing").map(cardHTML).join("");
    el.colDone.innerHTML = by("done").map(cardHTML).join("");
    el.cTodo.textContent = by("todo").length; el.cDoing.textContent = by("doing").length; el.cDone.textContent = by("done").length;
  }

  function renderAlerts() {
    el.alertList.innerHTML = S.alerts.length ? S.alerts.map(a => `<li class="${a.type}"><small>${a.when}</small>${a.text}</li>`).join("")
      : `<li class="empty">Sin alertas por ahora. Pase un día para ver el seguimiento.</li>`;
    el.alertCount.textContent = S.alerts.filter(a => a.type !== "ok").length;
  }

  function renderKPIs() {
    const open = openTasks();
    setNum(el.kOpen, open.length);
    setNum(el.kAuto, S.autoCount);
    setNum(el.kSoon, open.filter(t => t.due >= 0 && t.due <= 1).length);
    setNum(el.kLate, open.filter(t => t.due < 0).length);
    setNum(el.kSaved, S.saved);
    el.simDay.textContent = `Día ${S.day} · ${String(S.hour).padStart(2, "0")}:00`;
  }

  function renderReport() {
    const open = openTasks();
    const late = open.filter(t => t.due < 0), soon = open.filter(t => t.due >= 0 && t.due <= 1);
    const done = S.tasks.filter(t => t.col === "done").length;
    const busiest = S.team.map(m => ({ m, l: load(m.id) })).sort((a, b) => b.l - a.l)[0];
    const items = [];
    if (late.length) items.push(`${late.length} tarea${late.length > 1 ? "s" : ""} vencida${late.length > 1 ? "s" : ""}: el líder de área ya fue avisado.`);
    if (soon.length) items.push(`${soon.length} vence${soon.length > 1 ? "n" : ""} hoy o mañana, con recordatorio enviado.`);
    items.push(`Más carga: ${busiest.m.name} con ${busiest.l} abierta${busiest.l === 1 ? "" : "s"}.`);
    items.push(`${S.autoCount} solicitud${S.autoCount === 1 ? "" : "es"} convertida${S.autoCount === 1 ? "" : "s"} en tarea sin intervención.`);
    el.repBody.innerHTML = `<div class="rep-grid"><div><b>${open.length}</b><span>abiertas</span></div><div><b>${done}</b><span>terminadas</span></div><div><b style="color:#FFB357">${soon.length}</b><span>por vencer</span></div><div><b style="color:#FF8D8F">${late.length}</b><span>vencidas</span></div></div><ul class="rep-list">${items.map(i => `<li>${i}</li>`).join("")}</ul>`;
  }

  function toast(html) {
    const t = document.createElement("div");
    t.className = "toast"; t.innerHTML = html;
    el.toasts.appendChild(t);
    if (window.gsap) {
      gsap.fromTo(t, { y: 30, opacity: 0, scale: .96 }, { y: 0, opacity: 1, scale: 1, duration: .6, ease: "expo.out" });
      gsap.to(t, { y: -10, opacity: 0, duration: .5, delay: 3.4, ease: "power2.in", onComplete: () => t.remove() });
    } else setTimeout(() => t.remove(), 3800);
  }

  function typeInto(node, text, speed = 14) {
    return new Promise(res => {
      node.textContent = ""; let i = 0;
      const tick = () => { node.textContent = text.slice(0, i += 2); if (i < text.length) setTimeout(tick, speed); else res(); };
      tick();
    });
  }

  function onEvent(evt) {
    if (!evt) { renderMails(); renderTeam(); renderBoard(); renderAlerts(); renderKPIs(); renderReport(); return; }
    if (evt.type === "mail") { renderMails(); el.flowStatus.textContent = "procesando"; resetPipe(); }
    if (evt.type === "pipe") {
      const nodes = el.pipe.querySelectorAll(".pnode"), lines = el.pipe.querySelectorAll(".pline i");
      nodes.forEach((n, i) => { n.classList.toggle("on", i === evt.n); n.classList.toggle("ok", i < evt.n); });
      if (evt.n > 0 && window.gsap) gsap.to(lines[evt.n - 1], { scaleX: 1, duration: .45, ease: "power2.inOut" });
      else if (evt.n > 0) lines[evt.n - 1].style.transform = "scaleX(1)";
    }
    if (evt.type === "ai" && evt.stage === "think") {
      el.aiSum.innerHTML = `<span class="mono small">Leyendo: "${evt.mail.subj}"...</span>`;
      ["aiArea", "aiPri", "aiWho", "aiDue"].forEach(k => el[k].textContent = "...");
      el.aiWhy.textContent = ""; el.aiConf.textContent = "";
    }
    if (evt.type === "ai" && evt.stage === "done") {
      typeInto(el.aiSum, evt.mail.sum);
      const f = [["aiArea", areaOf(evt.mail.area).name], ["aiPri", evt.mail.pri], ["aiWho", evt.who.name], ["aiDue", `${evt.task.due} día${evt.task.due > 1 ? "s" : ""}`]];
      f.forEach(([k, v], i) => setTimeout(() => { el[k].textContent = v; el[k].parentElement.classList.remove("flash"); void el[k].offsetWidth; el[k].parentElement.classList.add("flash"); }, 120 * i));
      el.aiWhy.textContent = `Por qué: ${evt.mail.why} Se asignó a ${first(evt.who.name)} por tener la menor carga del área.`;
      el.aiConf.textContent = `confianza ${92 + (evt.mail.id * 3) % 7}%`;
      el.flowStatus.textContent = "completado";
      el.pipe.querySelectorAll(".pnode").forEach(n => { n.classList.remove("on"); n.classList.add("ok"); });
    }
    if (evt.type === "assigned") {
      lastHit = evt.who.id;
      toast(`<i>✦</i><span>Tarea creada en Odoo y asignada a <b>${evt.who.name}</b>. Se le avisó por correo.</span>`);
    }
    if (evt.type === "day") {
      const a = S.alerts.find(x => x.type !== "ok");
      toast(`<i>⏭</i><span>Día ${S.day}. ${a ? a.text : "Sin pendientes críticos."}</span>`);
    }
  }

  function resetPipe() {
    el.pipe.querySelectorAll(".pnode").forEach(n => n.classList.remove("on", "ok"));
    el.pipe.querySelectorAll(".pline i").forEach(i => { if (window.gsap) gsap.set(i, { scaleX: 0 }); else i.style.transform = "scaleX(0)"; });
  }

  /* ---------- chat ---------- */
  function chatSetup() {
    const body = $("#chatBody"), form = $("#chatForm"), input = $("#chatInput");
    let busy = false;
    async function ask(q) {
      if (busy || !q.trim()) return;
      busy = true;
      const me = document.createElement("div"); me.className = "msg me"; me.textContent = q; body.appendChild(me);
      const bot = document.createElement("div"); bot.className = "msg bot typing"; bot.textContent = ""; body.appendChild(bot);
      body.scrollTop = body.scrollHeight;
      await sleep(450);
      const a = answer(q);
      await new Promise(res => {
        let i = 0;
        const tick = () => { i += 3; bot.textContent = a.slice(0, i); body.scrollTop = body.scrollHeight; if (i < a.length) setTimeout(tick, 12); else res(); };
        tick();
      });
      bot.classList.remove("typing");
      busy = false;
    }
    document.querySelectorAll("#chips button").forEach(b => b.addEventListener("click", () => ask(b.dataset.q)));
    form.addEventListener("submit", e => { e.preventDefault(); const q = input.value; input.value = ""; ask(q); });
  }

  /* ---------- matriz de mejoras ---------- */
  function matrixSetup() {
    const M = $("#matrix"), tip = $("#mtip");
    const pts = [
      ["Asignación automática de tareas", "ope", 18, 14, "Semana 2"],
      ["Recordatorios antes de vencer", "ope", 26, 24, "Semana 2"],
      ["Resumen diario al director", "adm", 34, 18, "Semana 3"],
      ["Solicitudes por correo a tareas", "ven", 40, 30, "Semana 3"],
      ["Alerta de stock bajo", "com", 22, 36, "Candidata semana 4"],
      ["Seguimiento de cobranza", "adm", 30, 42, "Candidata semana 4"],
      ["Cotizaciones desde plantilla", "ven", 62, 22, "Fase siguiente"],
      ["Conciliación bancaria asistida", "adm", 72, 34, "Fase siguiente"],
      ["Órdenes de compra sugeridas", "com", 66, 44, "Fase siguiente"],
      ["Migrar reportes de Excel", "com", 44, 64, "Por evaluar"],
      ["Tablero de rutas de entrega", "ope", 78, 62, "Por evaluar"]
    ];
    pts.forEach(([name, area, x, y, when]) => {
      const d = document.createElement("button");
      d.className = "mdot"; d.style.left = x + "%"; d.style.top = y + "%"; d.style.setProperty("--c", AREAS[area].color);
      d.setAttribute("aria-label", `${name}, ${AREAS[area].name}, ${when}`);
      const show = () => { tip.innerHTML = `<b>${name}</b><span>${AREAS[area].name} · ${when}</span>`; tip.style.left = x + "%"; tip.style.top = y + "%"; tip.classList.add("show"); };
      const hide = () => tip.classList.remove("show");
      d.addEventListener("mouseenter", show); d.addEventListener("focus", show);
      d.addEventListener("mouseleave", hide); d.addEventListener("blur", hide);
      M.appendChild(d);
    });
  }

  /* ---------- controles ---------- */
  let autoTimer = null, autoN = 0;
  function controls() {
    $("#btnNew").addEventListener("click", newRequest);
    $("#btnDay").addEventListener("click", () => { if (!S.busy) passDay(); });
    $("#btnReset").addEventListener("click", () => { if (S.busy) return; resetPipe(); el.aiSum.innerHTML = 'Presione <b>Nueva solicitud</b> para ver cómo el sistema la procesa.'; ["aiArea", "aiPri", "aiWho", "aiDue"].forEach(k => el[k].textContent = "-"); el.aiWhy.textContent = ""; el.aiConf.textContent = ""; el.flowStatus.textContent = "en espera"; reset(); });
    $("#autoToggle").addEventListener("change", e => {
      if (e.target.checked) {
        const step = async () => { autoN++; if (autoN % 4 === 0) passDay(); else await newRequest(); };
        step(); autoTimer = setInterval(step, 4200);
      } else { clearInterval(autoTimer); autoTimer = null; }
    });
  }

  function init() {
    cacheEls();
    listeners.push(onEvent);
    reset();
    controls();
    chatSetup();
    matrixSetup();
  }

  window.Sim = { init, newRequest, isAuto: () => !!autoTimer, stopAuto: () => { const t = $("#autoToggle"); if (t.checked) { t.checked = false; t.dispatchEvent(new Event("change")); } } };
  document.addEventListener("DOMContentLoaded", init);
})();
