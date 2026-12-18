/* MeyGM (Superior Herbs) — app de una sola página, sin dependencias de compilación.
   Datos: localStorage (modo local) y, si se activa, sincronización privada con Supabase. */
(function () {
"use strict";
const C = window.SH; const LIB = window.SH_LIB || { ROLES: [], SOPS: [] }; const AU = window.SH_AUDIT || { lists: {}, statuses: [] };
const KEY = "shmg.v1";
const SB_URL = "https://hzfbcazantfjgugddkwa.supabase.co";
const SB_KEY = "sb_publishable_n9Jwke37B5bsMGahWPyN-A_4c66BSNq";
const STATUSES = ["Pendiente", "En curso", "Bloqueada", "Hecha"];
const PRIOS = ["Alta", "Media", "Baja"];

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = p => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const now = () => new Date().toISOString();
const pad = n => String(n).padStart(2, "0");
const isoD = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = () => isoD(new Date());
const parseD = s => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return isoD(d); };
const addMonths = (s, n) => { if (!s) return ""; const d = parseD(s); d.setMonth(d.getMonth() + Number(n)); return isoD(d); };
const diffDays = (a, b) => Math.round((parseD(a) - parseD(b)) / 864e5);
const fmt = s => { const d = parseD(s); return d ? d.toLocaleDateString("es-US", { day: "numeric", month: "short" }) : "sin fecha"; };
const fmtLong = s => { const d = parseD(s); return d ? d.toLocaleDateString("es-US", { day: "numeric", month: "long", year: "numeric" }) : ""; };
const money = n => (n == null || n === "" || isNaN(n)) ? "Sin datos" : Number(n).toLocaleString("es-US", { style: "currency", currency: "USD" });
const opt = (arr, v) => arr.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}"${String(val) === String(v ?? "") ? " selected" : ""}>${esc(lab)}</option>`; }).join("");
const lines = s => String(s || "").split("\n").map(x => x.trim()).filter(Boolean);
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2600); }

/* ---------- almacenamiento ---------- */
let S;
function blank() { return { v: 1, items: {}, settings: { startDate: "", dayPick: null, syncWanted: false, lastPull: "" }, dirty: {} }; }
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { S = blank(); }
  S.items ||= {}; S.settings ||= blank().settings; S.dirty ||= {};
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("No se pudo guardar en este dispositivo."); } }
const all = kind => Object.values(S.items).filter(r => r.kind === kind && !r.deleted);
const get = id => { const r = S.items[id]; return r && !r.deleted ? r : null; };
function put(rec) {
  rec.updatedAt = now(); rec.createdAt ||= rec.updatedAt;
  S.items[rec.id] = rec;
  if (!rec.demo) S.dirty[rec.id] = true;
  persist(); schedulePush(); return rec;
}
function del(id) { const r = S.items[id]; if (!r) return; r.deleted = true; put(r); }
function setSetting(k, v) { S.settings[k] = v; persist(); }

/* ---------- reglas del plan ---------- */
const start = () => S.settings.startDate;
function dayNumber() { return start() ? diffDays(today(), start()) + 1 : null; }
function currentWeek() { const d = dayNumber(); if (!d || d < 1) return 1; return Math.min(4, Math.ceil(d / 7)); }
function currentPhase() {
  if (!start()) return 1; const t = today();
  for (let i = 4; i >= 1; i--) { if (t >= addMonths(start(), [0, 1, 3, 6, 9][i])) return i + 1; }
  return 1;
}
function weekOf(t) { if (t.week) return Number(t.week); if (!t.due || !start()) return null; const d = diffDays(t.due, start()) + 1; return d >= 1 && d <= 31 ? Math.min(4, Math.ceil(d / 7)) : null; }
function activatePlan() {
  if (!start()) { openStartDate(); return; }
  const have = new Set(all("task").map(t => t.planKey).filter(Boolean));
  let n = 0;
  C.PLAN.forEach(p => {
    if (have.has(p.key)) return;
    put({ id: uid("t"), kind: "task", type: "Tarea", planKey: p.key, title: p.title, area: p.area, phase: 1, week: p.week, owner: "Meybeth", due: addDays(start(), p.dayOffset), priority: p.priority, status: "Pendiente", blocker: "", next: p.steps[0], evidence: "", closeCriteria: p.evidence, purpose: p.purpose, steps: p.steps.map(t => ({ t, done: false })), questions: p.questions, data: p.data, recurring: "", privateNote: "" });
    n++;
  });
  ensureKpis();
  toast(n ? `Plan activado: ${n} tareas nuevas.` : "El plan ya estaba activo. No se duplicó nada.");
  render();
}
function ensureKpis() {
  const have = new Set(all("kpi").map(k => k.key));
  C.KPIS.forEach(k => { if (!have.has(k.key)) { const c = C.KPI_CATALOG.find(x => x.key === (k.key === "kpi-merma" ? "alm-merma" : "log-transporte")); put({ id: uid("k"), kind: "kpi", ...k, area: c ? c.area : "", cat: c ? c.key : "", better: "down", baseline: "", baselinePeriod: "", values: [], validated: false }); } });
}
const isOpen = t => t.status !== "Hecha";
function priorityInfo(t) {
  let s = 0; const why = [];
  const td = today();
  if (t.due) {
    const d = diffDays(t.due, td);
    if (d < 0) { s += 100; why.push(`venció hace ${-d} ${-d === 1 ? "día" : "días"}`); }
    else if (d === 0) { s += 80; why.push("vence hoy"); }
    else if (d <= 3) { s += 50; why.push(`vence en ${d} ${d === 1 ? "día" : "días"}`); }
    else if (d <= 7) { s += 15; }
  }
  if (t.priority === "Alta") { s += 30; why.push("es de prioridad alta"); }
  const w = weekOf(t);
  if (w && start() && w === currentWeek() && (dayNumber() || 0) <= 31) { s += 25; why.push(`es parte de la semana ${w} del plan`); }
  if (t.status === "En curso") { s += 15; why.push("ya está en curso"); }
  if (t.type === "Seguimiento") s -= 5;
  const reason = why.length ? "Aparece porque " + why.slice(0, 2).join(" y ") + "." : "Aparece porque es la siguiente tarea abierta de tu plan.";
  return { s, reason };
}
function dayPriorities() {
  const open = all("task").filter(t => isOpen(t) && t.status !== "Bloqueada" && !(t.type === "Seguimiento"));
  const ranked = open.map(t => ({ t, ...priorityInfo(t) })).sort((a, b) => b.s - a.s || (a.t.due || "9").localeCompare(b.t.due || "9"));
  const pick = S.settings.dayPick && S.settings.dayPick.date === today() ? S.settings.dayPick.ids : null;
  let res = [];
  if (pick) pick.forEach(id => { const r = ranked.find(x => x.t.id === id); if (r) res.push({ ...r, manual: true }); });
  for (const r of ranked) { if (res.length >= 3) break; if (!res.some(x => x.t.id === r.t.id)) res.push(r); }
  return res.slice(0, 3);
}
function firstStep(t) { const s = (t.steps || []).find(x => !x.done); return s ? s.t : (t.next || ""); }
function completeTask(t, evidence) {
  if (evidence != null) t.evidence = evidence;
  t.status = "Hecha"; t.doneAt = today(); put(t);
  if (t.recurring && !t.recurredTo) {
    const base = t.due || today();
    const nd = t.recurring === "Semanal" ? addDays(base, 7) : t.recurring === "Diaria" ? addDays(base, 1) : addMonths(base, 1);
    const n = put({ ...JSON.parse(JSON.stringify(t)), id: uid("t"), status: "Pendiente", doneAt: "", evidence: "", due: nd, recurredTo: "", createdAt: "", planKey: "", steps: (t.steps || []).map(s => ({ t: s.t, done: false })) });
    t.recurredTo = n.id; put(t);
    toast("Hecha. Se programó la siguiente para el " + fmt(nd) + ".");
  } else toast("Tarea completada.");
}

/* ---------- navegación ---------- */
let view = "hoy", sub = {};
function go(v) { view = v; try { sessionStorage.setItem("shmg.view", v); } catch (e) {} render(); $("#view").focus({ preventScroll: true }); window.scrollTo(0, 0); }
function render() {
  document.querySelectorAll("nav.bottom button").forEach(b => b.setAttribute("aria-current", b.dataset.view === view || (["flota","conductores","lotes","buscar","registros","auditoria","productos","biblioteca","indicadores","incidentes","oportunidades","estructura","documentos","informes","datos"].includes(view) && b.dataset.view === "mas") ? "page" : "false"));
  banner();
  const fn = VIEWS[view] || VIEWS.hoy;
  $("#view").innerHTML = fn();
}
function banner() {
  const demo = Object.values(S.items).some(r => r.demo && !r.deleted);
  const msgs = [];
  if (!sync.on) msgs.push("Modo local: tus datos están solo en este dispositivo y no se sincronizan. Descarga un respaldo con frecuencia (Más › Datos).");
  if (demo) msgs.push("Hay datos de demostración cargados. Se distinguen con la etiqueta DEMO y se borran en Más › Datos.");
  $("#banner").innerHTML = msgs.map(m => `<div class="banner">${esc(m)}</div>`).join("");
  const chip = $("#modeChip"); chip.textContent = sync.on ? "Sincronizado" : "Modo local"; chip.classList.toggle("on", sync.on);
  const d = dayNumber();
  $("#subline").textContent = "Superior Herbs · General Manager" + (d && d >= 1 ? ` · Día ${d}` : start() ? ` · Inicio ${fmt(start())}` : "");
}

/* ---------- piezas comunes ---------- */
const demoTag = r => r.demo ? '<span class="pill y">DEMO</span>' : "";
function statusPill(s) { const c = s === "Hecha" ? "g" : s === "Bloqueada" ? "r" : s === "En curso" ? "y" : ""; return `<span class="pill ${c}">${esc(s)}</span>`; }
function taskRow(t, extra = "") {
  const late = isOpen(t) && t.due && t.due < today();
  return `<div class="item ${t.status === "Hecha" ? "done" : ""}">
    <button class="tick ${t.status === "Hecha" ? "on" : ""}" data-act="toggleTask" data-id="${t.id}" aria-label="${t.status === "Hecha" ? "Reabrir" : "Marcar como hecha"}: ${esc(t.title)}">${t.status === "Hecha" ? "✓" : ""}</button>
    <div class="body"><button class="t" data-act="editTask" data-id="${t.id}">${esc(t.title)}</button>
    <div class="tags">${t.type === "Seguimiento" ? '<span class="pill">Seguimiento</span>' : ""}${demoTag(t)}<span class="${late ? "late" : ""}">${late ? "Vencida · " : ""}${esc(fmt(t.due))}</span><span class="tag">${esc(t.area || "Sin área")}</span>${t.owner ? `<span>${esc(t.owner)}</span>` : ""}${t.status !== "Pendiente" ? statusPill(t.status) : ""}${t.recurring ? `<span>↻ ${esc(t.recurring)}</span>` : ""}</div>
    ${t.status === "Bloqueada" && t.blocker ? `<div class="why blk">Bloqueo: ${esc(t.blocker)}</div>` : ""}
    ${extra}</div></div>`;
}
const section = (title, inner, empty) => `<h2>${esc(title)}</h2><div class="card">${inner || `<div class="empty">${esc(empty)}</div>`}</div>`;

/* ---------- vistas ---------- */
const VIEWS = {};
VIEWS.hoy = () => {
  if (!start()) return `<div class="card hl"><h3>Empecemos</h3><p>Dime tu fecha de inicio como General Manager. Con ella calculo las semanas del plan del primer mes.</p><button class="btn" data-act="startDate">Fijar fecha de inicio</button></div>${captureCard()}`;
  const tasks = all("task");
  const noPlan = !tasks.some(t => t.planKey);
  const pr = dayPriorities();
  const td = today();
  const prIds = new Set(pr.map(x => x.t.id));
  const dueList = tasks.filter(t => isOpen(t) && t.due && t.due <= td && !prIds.has(t.id) && t.status !== "Bloqueada" && t.type !== "Seguimiento").sort((a, b) => a.due.localeCompare(b.due));
  const blocked = tasks.filter(t => t.status === "Bloqueada");
  const follow = tasks.filter(t => isOpen(t) && t.type === "Seguimiento" && (!t.due || t.due <= addDays(td, 2))).sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
  const appr = all("approval").filter(a => a.status === "Pendiente").sort((a, b) => (a.followUp || "9").localeCompare(b.followUp || "9"));
  const yesterday = all("daylog").filter(l => l.date < td).sort((a, b) => b.date.localeCompare(a.date))[0];
  const prHtml = pr.map((x, i) => `<div class="item"><div class="mv"><button data-act="moveDay" data-id="${x.t.id}" data-dir="-1" aria-label="Subir" ${i === 0 ? "disabled" : ""}>▲</button><button data-act="moveDay" data-id="${x.t.id}" data-dir="1" aria-label="Bajar" ${i === pr.length - 1 ? "disabled" : ""}>▼</button></div>
    <div class="body"><button class="t" data-act="editTask" data-id="${x.t.id}">${i + 1}. ${esc(x.t.title)}</button>
    <div class="why">${esc(x.manual ? "La ordenaste tú para hoy. " + x.reason : x.reason)}</div>
    ${firstStep(x.t) ? `<div class="small">Siguiente acción: ${esc(firstStep(x.t))}</div>` : ""}
    <div class="tags">${demoTag(x.t)}<span class="tag">${esc(x.t.area)}</span>${statusPill(x.t.status)}</div></div>
    <button class="tick" data-act="toggleTask" data-id="${x.t.id}" aria-label="Marcar como hecha">${""}</button></div>`).join("");
  return `
  ${yesterday && yesterday.firstStep ? `<div class="card"><span class="muted">Primer paso que dejaste para hoy</span><p><b>${esc(yesterday.firstStep)}</b></p></div>` : ""}
  ${noPlan ? `<div class="card hl"><h3>Activa tu plan del primer mes</h3><p class="muted">Carga 15 tareas guiadas en 4 semanas, con propósito, pasos, preguntas, datos y evidencia de cierre. Puedes editarlas todas.</p><button class="btn" data-act="activatePlan">Activar plan</button></div>` : ""}
  <div class="row between"><h2>Mis 3 prioridades de hoy</h2><div class="row"><button class="btn sm" data-act="whereStart">¿Por dónde empiezo?</button><button class="btn sm alt" data-act="go" data-view="asistente">Asistente</button></div></div>
  <div class="card">${prHtml || '<div class="empty">No hay tareas abiertas para priorizar.</div>'}</div>
  ${captureCard()}
  ${(() => { const al = [...regAlerts(), ...trAlerts()]; return al.length ? `<div class="card hl"><h3>Alertas</h3><ul class="list-plain">${al.map(x => `<li>${x}</li>`).join("")}</ul><div class="row"><button class="btn sm" data-act="go" data-view="registros">Registros</button>${trucks().length || drivers().length ? '<button class="btn sm alt" data-act="go" data-view="flota">Camiones</button><button class="btn sm alt" data-act="go" data-view="conductores">Conductores</button>' : ""}</div></div>` : ""; })()}
  ${section("Vencimientos", dueList.map(t => taskRow(t)).join(""), "Nada más vence hoy.")}
  ${section("Bloqueos", blocked.map(t => taskRow(t)).join(""), "Sin bloqueos.")}
  ${section("Seguimientos", follow.map(t => taskRow(t)).join(""), "Sin seguimientos para hoy.")}
  ${section("Decisiones pendientes de los socios", appr.map(approvalRow).join(""), "No hay decisiones pendientes registradas.")}
  <div class="card"><h3>Cerrar el día</h3><p class="muted">Revisa qué avanzaste, qué quedó abierto y deja el primer paso de mañana.</p><button class="btn alt" data-act="closeDay">Cerrar el día</button></div>`;
};
function captureCard() {
  return `<div class="card"><h3>Captura rápida</h3><form data-form="capture" class="mv" style="gap:8px">
  <textarea name="text" rows="2" placeholder="Nota de pasillo: qué viste o qué te dijeron" aria-label="Nota rápida" required></textarea>
  <div class="row"><select name="as" aria-label="Guardar como" style="flex:1">${opt([["Tarea","Tarea"],["Seguimiento","Seguimiento"],["Hallazgo","Preocupación o hallazgo"]], "Tarea")}</select>
  <select name="area" aria-label="Área" style="flex:1">${opt(["", ...C.AREAS].map(a => [a, a || "Área (opcional)"]), "")}</select>
</div><button class="btn" type="submit" style="width:100%">Guardar</button></form></div>`;
}
function approvalRow(a) {
  const late = a.status === "Pendiente" && a.followUp && a.followUp < today();
  return `<div class="item"><div class="body"><button class="t" data-act="editApproval" data-id="${a.id}">${esc(a.decision)}</button>
  <div class="tags">${demoTag(a)}<span>Decide: ${esc(a.decider || "por definir")}</span><span class="${late ? "late" : ""}">Seguimiento: ${esc(fmt(a.followUp))}</span>${statusPill(a.status)}</div></div></div>`;
}

VIEWS.guia = () => {
  if (!start()) return `<div class="card hl"><h3>Fecha de inicio</h3><p>La guía calcula las semanas a partir de tu fecha de inicio.</p><button class="btn" data-act="startDate">Fijar fecha de inicio</button></div>`;
  const tasks = all("task"); const cw = currentWeek(); const d = dayNumber();
  const wk = [1, 2, 3, 4].map(w => { const ts = tasks.filter(t => weekOf(t) === w); const dn = ts.filter(t => !isOpen(t)).length; const pc = ts.length ? Math.round(dn * 100 / ts.length) : 0;
    return `<button class="wk ${w === cw && d <= 31 ? "now" : ""}" data-act="weekSel" data-w="${w}"><b>Semana ${w}</b>${fmt(addDays(start(), (w - 1) * 7))}<br>${dn}/${ts.length} hechas<div class="bar"><i style="width:${pc}%"></i></div></button>`; }).join("");
  const sel = sub.week || cw;
  const wt = tasks.filter(t => weekOf(t) === sel).sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
  const ph = currentPhase();
  return `<div class="row between"><h2>Guía por fases</h2><button class="btn sm" data-act="whereStart">¿Por dónde empiezo?</button></div>
  <div class="card"><div class="row between"><div><b>Inicio: ${esc(fmtLong(start()))}</b><div class="muted">${d >= 1 ? `Día ${d} · fase ${ph}: ${esc(C.PHASES[ph - 1].name)}` : `Faltan ${1 - d} días para tu inicio`}</div></div><button class="btn sm alt" data-act="startDate">Cambiar</button></div></div>
  <h2>Primer mes</h2><div class="weeks">${wk}</div>
  ${!tasks.some(t => t.planKey) ? `<div class="card hl"><p>El plan del primer mes aún no está cargado.</p><button class="btn" data-act="activatePlan">Activar plan</button></div>` : `<div class="row" style="margin-top:8px"><button class="btn sm alt" data-act="activatePlan">Restaurar tareas del plan que falten</button></div>`}
  ${section(`Semana ${sel}`, wt.map(t => taskRow(t, t.purpose ? `<div class="why">${esc(t.purpose)}</div>` : "")).join(""), "No hay tareas en esta semana.")}
  <h2>Fases siguientes</h2><div class="card phases">${C.PHASES.map(p => `<div class="ph"><b>${p.n}. ${esc(p.name)}<br><span class="muted">${esc(p.months)}${start() ? " · desde " + esc(fmt(addMonths(start(), [0, 1, 3, 6, 9][p.n - 1]))) : ""}</span></b><span class="small">${esc(p.focus)}${p.n === ph ? ' <span class="pill g">Fase actual</span>' : ""}</span></div>`).join("")}</div>`;
};

VIEWS.tareas = () => {
  const f = sub.tf || (sub.tf = { area: "", owner: "", when: "", st: "abiertas", q: "" });
  const owners = [...new Set(all("task").map(t => t.owner).filter(Boolean))].sort();
  const td = today(), wkEnd = addDays(td, 7);
  const list = all("task").filter(t =>
    (!f.area || t.area === f.area) && (!f.owner || t.owner === f.owner) &&
    (f.st === "todas" || (f.st === "abiertas" ? isOpen(t) : t.status === f.st)) &&
    (!f.when || (f.when === "vencidas" ? (t.due && t.due < td && isOpen(t)) : f.when === "hoy" ? t.due === td : f.when === "semana" ? (t.due && t.due >= td && t.due <= wkEnd) : f.when === "sin" ? !t.due : true)) &&
    (!f.q || (t.title + " " + (t.next || "") + " " + (t.blocker || "")).toLowerCase().includes(f.q.toLowerCase()))
  ).sort((a, b) => (a.status === "Hecha") - (b.status === "Hecha") || (a.due || "9").localeCompare(b.due || "9"));
  return `<div class="row between"><h2>Tareas</h2><button class="btn sm" data-act="newTask">Nueva tarea</button></div>
  <div class="card grid2" data-filter="tf">
   <label>Buscar<input type="search" name="q" value="${esc(f.q)}"></label>
   <label>Área<select name="area">${opt([["", "Todas"], ...C.AREAS], f.area)}</select></label>
   <label>Persona<select name="owner">${opt([["", "Todas"], ...owners], f.owner)}</select></label>
   <label>Fecha<select name="when">${opt([["", "Todas"], ["vencidas", "Vencidas"], ["hoy", "Hoy"], ["semana", "Próximos 7 días"], ["sin", "Sin fecha"]], f.when)}</select></label>
   <label>Estado<select name="st">${opt([["abiertas", "Abiertas"], ["todas", "Todas"], ...STATUSES], f.st)}</select></label>
  </div>
  <div class="card">${list.map(t => taskRow(t)).join("") || '<div class="empty">No hay tareas con estos filtros.</div>'}</div>
  <p class="muted small">${list.length} tareas.</p>`;
};

VIEWS.acuerdos = () => {
  const tab = sub.at || "reuniones";
  const tabs = [["reuniones", "Reuniones"], ["aprobaciones", "Decisiones y aprobaciones"], ["riesgos", "Riesgos y hallazgos"]].map(([k, l]) => `<button data-act="atab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join("");
  let body = "";
  if (tab === "reuniones") {
    const ms = all("meeting").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    body = `<div class="card"><h3>Nueva reunión</h3><div class="row">${C.MEETING_TEMPLATES.map(t => `<button class="btn sm alt" data-act="newMeeting" data-tpl="${t.id}">${esc(t.name)}</button>`).join("")}</div></div>
    <div class="card">${ms.map(m => { const ag = m.agreements || []; const pend = ag.filter(a => !a.taskId && !a.approvalId).length;
      return `<div class="item"><div class="body"><button class="t" data-act="editMeeting" data-id="${m.id}">${esc(m.title)}</button><div class="tags">${demoTag(m)}<span>${esc(fmt(m.date))}</span><span>${ag.length} acuerdos</span>${pend ? `<span class="late">${pend} sin convertir</span>` : ""}</div></div></div>`; }).join("") || '<div class="empty">Aún no hay reuniones.</div>'}</div>`;
  } else if (tab === "aprobaciones") {
    const as = all("approval").sort((a, b) => (a.status === "Pendiente" ? 0 : 1) - (b.status === "Pendiente" ? 0 : 1) || (a.followUp || "9").localeCompare(b.followUp || "9"));
    body = `<div class="card"><p class="muted">Registra aquí lo que necesitas que decidan los socios. La app solo guarda la solicitud y la evidencia de la decisión: nunca la da por hecha.</p><button class="btn sm" data-act="newApproval">Nueva solicitud de decisión</button></div>
    <div class="card">${as.map(approvalRow).join("") || '<div class="empty">No hay solicitudes registradas.</div>'}</div>`;
  } else {
    const fil = sub.rf || "todos";
    const is = all("issue").filter(i => fil === "todos" || (fil === "verificar" ? i.nature === "Preocupación reportada" : fil === "verificados" ? i.nature === "Hallazgo verificado" : (i.isRisk && i.escalate && i.status !== "Cerrado"))).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    body = `<div class="card"><div class="row"><button class="btn sm" data-act="newIssue">Nuevo registro</button>${[["todos", "Todos"], ["verificar", "Por verificar"], ["verificados", "Verificados"], ["escalar", "Riesgos a escalar"]].map(([k, l]) => `<button class="btn sm ${fil === k ? "" : "alt"}" data-act="rfil" data-k="${k}">${l}</button>`).join("")}</div>
    <p class="muted small">Una preocupación reportada es lo que alguien te dijo. Un hallazgo verificado tiene evidencia.</p></div>
    <div class="card">${is.map(issueRow).join("") || '<div class="empty">Nada registrado aquí.</div>'}</div>`;
  }
  return `<h2>Acuerdos</h2><div class="tabs">${tabs}</div>${body}`;
};
function issueRow(i) {
  const pill = i.nature === "Hallazgo verificado" ? '<span class="pill g">Verificado</span>' : i.nature === "Descartado" ? '<span class="pill">Descartado</span>' : '<span class="pill y">Por verificar</span>';
  return `<div class="item"><div class="body"><button class="t" data-act="editIssue" data-id="${i.id}">${esc(i.title)}</button><div class="tags">${demoTag(i)}${pill}${i.isRisk ? `<span class="pill ${i.severity === "Alta" ? "r" : "y"}">Riesgo ${esc(i.severity || "")}</span>` : ""}${i.isRisk && i.escalate ? '<span class="late">Escalar</span>' : ""}<span class="tag">${esc(i.area || "Sin área")}</span>${i.private ? "<span>Privado</span>" : ""}</div>${i.nextStep ? `<div class="why">Siguiente paso: ${esc(i.nextStep)}</div>` : ""}</div></div>`;
}

VIEWS.mas = () => `<h2>Más</h2><button class="card searchbar" data-act="go" data-view="buscar"><span aria-hidden="true">🔍</span> Buscar en toda la app</button>${MAS_GROUPS.map(([g, its]) => `<h3 class="grp">${esc(g)}</h3><div class="mgrid">${its.map(([v, i, ti, d]) => `<button class="mtile" ${v === "capacitaciones" ? 'data-act="qGo" data-view="registros" data-rt="cap"' : `data-act="go" data-view="${v}"`}><span class="qi" aria-hidden="true">${i}</span><b>${ti}</b><span class="small muted">${d}</span></button>`).join("")}</div>`).join("")}`;

const incLoss = i => (i.credits || []).reduce((s, c) => s + (Number(c.amount) || 0), 0);
VIEWS.incidentes = () => {
  const is = all("incident").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const hasCredits = is.some(i => (i.credits || []).length);
  const total = is.reduce((s, i) => s + incLoss(i), 0);
  return `<div class="row between"><h2>Reclamos y créditos</h2><button class="btn sm" data-act="newIncident">Nuevo incidente</button></div>
  <div class="card"><span class="muted">Pérdida registrada por créditos</span><div class="kpi">${hasCredits ? money(total) : "Sin datos"}</div><p class="muted small">Cada incidente agrupa sus reclamos y sus créditos. La pérdida se cuenta solo por los créditos emitidos, así un reclamo y su crédito no se suman dos veces.</p></div>
  <div class="card">${is.map(i => `<div class="item"><div class="body"><button class="t" data-act="editIncident" data-id="${i.id}">${esc(i.title)}</button><div class="tags">${demoTag(i)}<span>${esc(fmt(i.date))}</span><span>${(i.claims || []).length} reclamos</span><span>${(i.credits || []).length} créditos</span><span>${(i.credits || []).length ? money(incLoss(i)) : "Sin datos"}</span>${statusPill(i.status || "Abierto")}</div></div></div>`).join("") || '<div class="empty">Sin incidentes registrados.</div>'}</div>`;
};
VIEWS.oportunidades = () => {
  const os = all("opp").sort((a, b) => (a.nextDate || "9").localeCompare(b.nextDate || "9"));
  return `<div class="row between"><h2>Oportunidades</h2><button class="btn sm" data-act="newOpp">Nueva oportunidad</button></div>
  <div class="card"><p class="muted small">Una oportunidad no es un compromiso. Se evalúa por margen, capacidad, calidad y confiabilidad, y cualquier acuerdo pasa por los socios. No registres datos confidenciales de antiguos empleadores.</p></div>
  <div class="card">${os.map(o => `<div class="item"><div class="body"><button class="t" data-act="editOpp" data-id="${o.id}">${esc(o.name)}</button><div class="tags">${demoTag(o)}<span class="tag">${esc(o.type)}</span><span>${esc(o.status)}</span><span>Próxima acción: ${esc(o.nextAction || "por definir")} · ${esc(fmt(o.nextDate))}</span></div><div class="why">Margen ${esc(o.margin)} · Capacidad ${esc(o.capacity)} · Calidad ${esc(o.quality)} · Confiabilidad ${esc(o.reliability)}</div></div></div>`).join("") || '<div class="empty">Sin oportunidades registradas.</div>'}</div>`;
};
const scen = p => (p.status || "").startsWith("Propuesta") ? "Propuesta" : "Actual";
const people = sc => all("person").filter(p => scen(p) === sc);
function bossOf(p, list) { if (p.reportsToId === "socios") return "socios"; return list.find(x => x.id === p.reportsToId) ? p.reportsToId : ""; }
function orgAlerts(sc) {
  const list = people(sc); const out = [];
  if (!list.length) return out;
  list.filter(p => !bossOf(p, list)).forEach(p => out.push({ t: `${p.name}${p.role ? " (" + p.role + ")" : ""} no tiene jefe definido.`, id: p.id }));
  C.AREAS.filter(a => a !== "Dirección y socios" && !list.some(p => p.area === a && !p.vacancy)).forEach(a => out.push({ t: `${a}: sin responsable ${list.some(p => p.area === a) ? "cubierto (solo vacante)" : "registrado"}.` }));
  list.forEach(p => { const n = list.filter(x => x.reportsToId === p.id).length; if (n > 7) out.push({ t: `${p.name} tiene ${n} reportes directos; revisar si es manejable.`, id: p.id }); });
  const seen = {}; list.forEach(p => lines(p.duties).forEach(d => { const k = d.toLowerCase().replace(/[^a-záéíóúñ0-9 ]/g, "").trim(); if (k.length < 6) return; (seen[k] ||= new Set()).add(p.name); }));
  Object.entries(seen).filter(([, v]) => v.size > 1).forEach(([k, v]) => out.push({ t: `Función repetida en ${[...v].join(", ")}: “${k}”.` }));
  list.forEach(p => { let cur = p, hops = 0; while (cur && cur.reportsToId && cur.reportsToId !== "socios" && hops < 50) { cur = list.find(x => x.id === cur.reportsToId); hops++; if (cur && cur.id === p.id) { out.push({ t: `Hay un ciclo de reporte que incluye a ${p.name}.`, id: p.id }); break; } } });
  return out;
}
function orgNode(p, list, depth) {
  const kids = depth < 12 ? list.filter(x => x.reportsToId === p.id) : [];
  return `<li><button class="node ${p.vacancy ? "vac" : ""} ${p.demo ? "demo" : ""}" data-act="editPerson" data-id="${p.id}"><b>${esc(p.vacancy ? "Vacante" : p.name)}</b><span>${esc(p.role || "Sin cargo")}</span><small>${esc(p.area || "")}</small></button>${kids.length ? `<ul>${kids.map(k => orgNode(k, list, depth + 1)).join("")}</ul>` : ""}</li>`;
}
function orgChart(sc) {
  const list = people(sc);
  if (!list.length) return `<div class="empty">Sin personas registradas en ${sc === "Actual" ? "el organigrama actual" : "la propuesta"}.</div>`;
  const tops = list.filter(p => bossOf(p, list) === "socios");
  const loose = list.filter(p => !bossOf(p, list));
  return `<div class="org"><ul><li><div class="node top"><b>Socios</b><span>Junta de los cuatro socios</span></div>${tops.length ? `<ul>${tops.map(t => orgNode(t, list, 0)).join("")}</ul>` : ""}</li></ul></div>
  ${loose.length ? `<p class="small late">Sin jefe definido (no aparecen en el gráfico): ${loose.map(p => `<button class="linkbtn" data-act="editPerson" data-id="${p.id}">${esc(p.name)}</button>`).join(", ")}</p>` : ""}`;
}
VIEWS.estructura = () => {
  const mode = sub.om || "grafico";
  const tabs = [["grafico", "Organigrama"], ["comparar", "Actual vs propuesta"], ["lista", "Lista"]].map(([k, l]) => `<button data-act="omode" data-k="${k}" aria-pressed="${mode === k}">${l}</button>`).join("");
  const sc = sub.os || "Actual";
  const alertBox = s2 => { const al = orgAlerts(s2); return al.length ? `<div class="card"><h3>Revisar (${al.length})</h3><ul class="list-plain">${al.slice(0, 12).map(x => `<li class="small">${x.id ? `<button class="linkbtn" data-act="editPerson" data-id="${x.id}">${esc(x.t)}</button>` : esc(x.t)}</li>`).join("")}</ul></div>` : ""; };
  let body;
  if (mode === "lista") {
    const group = st => { const arr = people(st); return C.AREAS.map(a => { const g = arr.filter(p => p.area === a); return g.length ? `<h3 style="margin-top:10px">${esc(a)}</h3>` + g.map(p => { const boss = list => { const b2 = bossOf(p, list); return b2 === "socios" ? "Socios" : b2 ? (get(b2) || {}).name : (p.reportsTo || "por confirmar"); }; return `<div class="item"><div class="body"><button class="t" data-act="editPerson" data-id="${p.id}">${esc(p.vacancy ? "Vacante" : p.name)} · ${esc(p.role)}</button><div class="tags">${demoTag(p)}${p.vacancy ? '<span class="pill y">Vacante</span>' : ""}<span>Reporta a: ${esc(boss(arr))}</span><span>${esc(p.status)}</span></div></div></div>`; }).join("") : ""; }).join("") || '<div class="empty">Sin registros.</div>'; };
    body = `<h2>Organigrama actual</h2><div class="card">${group("Actual")}</div><h2>Propuesta de estructura</h2><div class="card">${group("Propuesta")}</div>`;
  } else if (mode === "comparar") {
    body = `<div class="cmp"><div><h2>Actual</h2><div class="card">${orgChart("Actual")}</div>${alertBox("Actual")}</div><div><h2>Propuesta</h2><div class="card">${orgChart("Propuesta")}</div>${alertBox("Propuesta")}</div></div>`;
  } else {
    body = `<div class="tabs">${["Actual", "Propuesta"].map(k => `<button data-act="oscen" data-k="${k}" aria-pressed="${sc === k}">${k === "Actual" ? "Actual" : "Propuesta"}</button>`).join("")}</div><div class="card">${orgChart(sc)}</div>${alertBox(sc)}`;
  }
  const hasActual = people("Actual").length, hasProp = people("Propuesta").length;
  return `<div class="row between"><h2>Estructura</h2><div class="row"><button class="btn sm" data-act="newPerson">Añadir persona</button><button class="btn sm alt" data-act="newVacancy">Añadir vacante</button></div></div>
  <div class="card"><p class="muted small">El organigrama actual queda “por confirmar” hasta validarlo con cada responsable. La propuesta es un borrador para los socios: crear puestos o contratar requiere su aprobación.</p>
  <div class="row">${hasActual && !hasProp ? '<button class="btn sm alt" data-act="copyToProp">Usar el actual como base de la propuesta</button>' : ""}<button class="btn sm alt" data-act="printOrg">Imprimir o PDF</button></div></div>
  <div class="tabs">${tabs}</div>${body}`;
};
VIEWS.documentos = () => {
  const ds = all("doc").sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  return `<h2>Documentos y plantillas</h2><div class="card"><h3>Crear desde plantilla</h3><div class="row">${C.DOC_TEMPLATES.map(t => `<button class="btn sm alt" data-act="newDoc" data-tpl="${t.id}">${esc(t.name)}</button>`).join("")}<button class="btn sm alt" data-act="newDoc" data-tpl="">En blanco</button></div></div>
  <div class="card">${ds.map(d => `<div class="item"><div class="body"><button class="t" data-act="editDoc" data-id="${d.id}">${esc(d.title)}</button><div class="tags">${demoTag(d)}<span class="tag">${esc(d.area || "Sin área")}</span><span>${esc(d.status)}</span>${d.private ? "<span>Privado</span>" : ""}<span>Editado ${esc(fmt((d.updatedAt || "").slice(0, 10)))}</span></div></div></div>`).join("") || '<div class="empty">Aún no hay documentos.</div>'}</div>`;
};
VIEWS.informes = () => `<h2>Informes</h2>
  <div class="card hl"><h3>Informes de indicadores con gráficos</h3><p class="muted">Indicadores por departamento, comparación con el período anterior, gráficos de los últimos 6 períodos, sugerencias y, si quieres, un análisis escrito por la IA.</p><div class="row">${Object.entries(PT).map(([k, l]) => `<button class="btn sm" data-act="kpiReport" data-k="${k}">${l}</button>`).join("")}</div></div>
  <div class="card"><h3>Resumen semanal</h3><p class="muted">Últimos 7 días: avances, hechos verificados, riesgos, decisiones pendientes y próximos pasos.</p><button class="btn" data-act="report" data-k="semanal">Vista previa</button></div>
  <div class="card"><h3>Informe del día 30</h3><p class="muted">${start() ? `Del ${esc(fmtLong(start()))} al ${esc(fmtLong(addDays(start(), 29)))}.` : "Fija tu fecha de inicio para calcular el período."}</p><button class="btn" data-act="report" data-k="dia30" ${start() ? "" : "disabled"}>Vista previa</button></div>
  <p class="muted small">Las notas privadas quedan fuera por defecto. La app no envía nada: tú decides si imprimes, guardas en PDF o copias el texto.</p>`;
VIEWS.datos = () => `<h2>Datos, respaldo y sincronización</h2>
  <div class="card"><h3>Estado</h3><p>${sync.on ? `Sincronizado con tu cuenta (${esc(sync.email)}). Tus datos reales se guardan en tu base privada y los ves en iPhone y computadora.` : "Modo local. Tus datos están solo en este navegador y no se sincronizan."}</p>
   ${sync.on ? `<button class="btn alt sm" data-act="syncNow">Sincronizar ahora</button> <button class="btn warn sm" data-act="logout">Cerrar sesión</button>` : syncForm()}</div>
  <div class="card"><h3>Respaldo</h3><p class="muted">Descarga un archivo con todos tus datos reales. Guárdalo en un lugar seguro.</p><div class="row"><button class="btn" data-act="backup">Descargar respaldo</button><label class="btn alt" style="display:inline-grid;place-items:center;color:var(--ink)">Restaurar respaldo<input type="file" accept="application/json,.json" data-act="restore" hidden></label></div></div>
  <div class="card"><h3>Exportar a CSV</h3><div class="row">${[["task", "Tareas"], ["meeting", "Acuerdos de reuniones"], ["approval", "Decisiones"], ["issue", "Riesgos y hallazgos"], ["kpi", "Indicadores"], ["incident", "Reclamos y créditos"], ["opp", "Oportunidades"], ["person", "Estructura"]].map(([k, l]) => `<button class="btn sm alt" data-act="csv" data-k="${k}">${l}</button>`).join("")}</div><p class="muted small">Las notas privadas no se incluyen en los CSV.</p></div>
  <div class="card"><h3>Datos de demostración</h3><p class="muted">Ejemplos ficticios para probar la app. Están marcados DEMO, no se sincronizan ni entran en los respaldos.</p><div class="row"><button class="btn sm alt" data-act="demoLoad">Cargar demostración</button><button class="btn sm warn" data-act="demoClear">Borrar demostración</button></div></div>
  <div class="card"><h3>Borrar todo</h3><p class="muted">Elimina los datos de este dispositivo. Descarga antes un respaldo.</p><button class="btn sm warn" data-act="wipe">Borrar todo en este dispositivo</button></div>`;
function syncForm() {
  const su = sub.auth !== "login";
  return `<p class="muted small">Para usar los mismos datos en iPhone y computadora, usa tu cuenta privada. Al entrar, los datos reales de este dispositivo se suben a tu base privada (los de demostración no).</p>
  <div class="tabs"><button data-act="authMode" data-k="signup" aria-pressed="${su}">Primera vez: crear cuenta</button><button data-act="authMode" data-k="login" aria-pressed="${!su}">Ya tengo cuenta: entrar</button></div>
  <form data-form="${su ? "signup" : "login"}" class="mv" style="gap:8px"><input name="email" type="email" autocomplete="username" placeholder="Correo" required aria-label="Correo"><input name="password" type="password" autocomplete="${su ? "new-password" : "current-password"}" minlength="8" placeholder="Contraseña (mínimo 8)" required aria-label="Contraseña">
  <button class="btn" type="submit">${su ? "Crear mi cuenta" : "Entrar"}</button><p class="small" id="loginMsg"></p></form>`;
}



/* ---------- productos y estándares ---------- */
const srcLinks = ids => (ids || []).map(k => C.SOURCES[k]).filter(Boolean).map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>`).join(" · ");
VIEWS.productos = () => {
  const tab = sub.pt || "productos";
  const tabs = [["productos", "Productos"], ["estandares", "Estándares de calidad"]].map(([k, l]) => `<button data-act="ptab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join("");
  let body;
  if (tab === "estandares") body = C.QC_STANDARDS.map(q => `<div class="card"><h3>${esc(q.title)}</h3><p>${esc(q.text)}</p>${q.src.length ? `<p class="small muted">Fuente: ${srcLinks(q.src)}</p>` : ""}</div>`).join("");
  else {
    const groups = [...new Set(C.PRODUCTS.map(p => p.group))];
    body = groups.map(g => `<h2>${esc(g)}</h2>` + C.PRODUCTS.filter(p => p.group === g).map(p => { const n = get("pn-" + p.id);
      return `<details class="card prod" data-pid="${p.id}" ${(sub.op || new Set()).has(p.id) ? "open" : ""}><summary><b>${esc(p.name)}</b><span class="tags"><span class="tag">${esc(p.tempC)}</span><span>${esc(p.tempF)}</span>${n && n.validated ? '<span class="pill g">Estándar interno validado</span>' : ""}</span></summary>
      <dl class="kv"><dt>Temperatura</dt><dd>${esc(p.tempC)} · ${esc(p.tempF)}</dd><dt>Humedad relativa</dt><dd>${esc(p.rh)}</dd><dt>Vida en almacenamiento</dt><dd>${esc(p.life)}</dd><dt>Etileno</dt><dd>${esc(p.ethylene)}</dd><dt>Riesgos</dt><dd>${esc(p.risks)}</dd><dt>Cuidados</dt><dd>${esc(p.care)}</dd><dt>Trazabilidad FDA</dt><dd>${p.ftl ? "En la lista de trazabilidad (FSMA 204)" : "No"}${p.ftlNote ? ". " + esc(p.ftlNote) : ""}</dd></dl>
      <p class="small muted">Fuente: ${srcLinks(p.src)}</p>
      <div class="card" style="margin:8px 0 0"><b>Estándar interno de Superior</b>${n ? `<p class="small">Temperatura: ${esc(n.internalTemp || "por definir")} · Vida útil empacado: ${esc(n.packedLife || "por validar")}${n.notes ? "<br>" + esc(n.notes) : ""}</p>` : '<p class="small muted">Sin definir. La vida útil del producto empacado debe validarse con pruebas propias.</p>'}
      <div class="row"><button class="btn sm alt" data-act="editProdNote" data-pid="${p.id}">${n ? "Editar" : "Definir"} estándar interno</button><button class="btn sm alt" data-act="prodTask" data-pid="${p.id}">Crear tarea: prueba de vida útil</button></div></div></details>`; }).join("")).join("");
  }
  return `<h2>Productos y calidad</h2><div class="card"><p class="muted small">Referencias públicas para condiciones óptimas de almacenamiento. No son la vida útil garantizada del producto empacado de Superior: tu estándar interno se valida con pruebas propias y lo aprueba quien corresponda.</p></div><div class="tabs">${tabs}</div>${body}`;
};
function prodNoteForm(pid) {
  const p = C.PRODUCTS.find(x => x.id === pid); const n = get("pn-" + pid) || { id: "pn-" + pid, kind: "prodnote", pid, internalTemp: "", packedLife: "", notes: "", validated: false };
  openSheet(`${sheetHead("Estándar interno: " + p.name)}<form data-form="prodnote" data-id="${n.id}" class="mv" style="gap:10px">
   <p class="small muted">Referencia: ${esc(p.tempC)} · ${esc(p.rh)} · ${esc(p.life)}</p>
   <label>Temperatura objetivo en Superior<input name="internalTemp" value="${esc(n.internalTemp)}" placeholder="Ej.: 0 a 2 °C (32 a 36 °F)"></label>
   <label>Vida útil del producto empacado (validada)<input name="packedLife" value="${esc(n.packedLife)}" placeholder="Ej.: 10 días, según prueba del (fecha)"></label>
   <label>Notas: empaque, cámara, criterios de rechazo<textarea name="notes" rows="3">${esc(n.notes)}</textarea></label>
   <label class="row" style="color:var(--ink)"><input type="checkbox" name="validated" ${n.validated ? "checked" : ""}> Validado con pruebas y aprobado por quien corresponde</label>
   <button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = n;
}



/* ---------- preparación de auditoría ---------- */
const auL = () => AU.lists[sub.ak] || AU.lists.primus; const auAll = () => Object.values(AU.lists).flatMap(l => l.modules.flatMap(m => m.items));
const auRec = itemId => get("au-" + itemId);
const auStatus = itemId => (auRec(itemId) || {}).status || "Pendiente";
function auProgress(items) { const app = items.filter(i => auStatus(i.id) !== "No aplica"); const done = app.filter(i => auStatus(i.id) === "Listo").length; return { done, total: app.length, pct: app.length ? Math.round(done * 100 / app.length) : 0 }; }
const auPill = s => `<span class="pill ${s === "Listo" ? "g" : s === "En proceso" ? "y" : s === "No aplica" ? "" : "r"}">${esc(s)}</span>`;
const auInfo = () => get("au-info") || { id: "au-info", kind: "auditinfo", date: "", certifier: "", scope: "", previous: "", notes: "" };
VIEWS.auditoria = () => {
  const L2 = auL(); const isP = L2 === AU.lists.primus; const all2 = L2.modules.flatMap(m => m.items); const tot = auProgress(all2); const info = auInfo(); const f = sub.af || "todos";
  const days = info.date ? diffDays(info.date, today()) : null;
  const filt = i => f === "todos" || (f === "pendientes" ? ["Pendiente", "En proceso"].includes(auStatus(i.id)) : auStatus(i.id) === "Listo");
  const tabs = [["todos", "Todos"], ["pendientes", "Por hacer"], ["listos", "Listos"]].map(([k, l]) => `<button data-act="aftab" data-k="${k}" aria-pressed="${f === k}">${l}</button>`).join("");
  const lt = Object.entries(AU.lists).map(([k, l]) => `<button data-act="aktab" data-k="${k}" aria-pressed="${l === L2}">${esc(l.title)}</button>`).join("");
  return `<h2>Preparación de auditoría</h2><div class="tabs">${lt}</div>
  <div class="card"><div class="row between"><b>Avance general: ${tot.pct}%</b><span class="small muted">${tot.done} de ${tot.total} listos</span></div><div class="bar"><i style="width:${tot.pct}%"></i></div>
  ${isP ? `<p class="small" style="margin-top:8px">${info.date ? `Auditoría: <b>${esc(fmtLong(info.date))}</b>${days >= 0 ? ` · faltan ${days} días` : ""}` : "Fecha de auditoría: sin definir"}${info.certifier ? ` · ${esc(info.certifier)}` : ""}${info.scope ? `<br>Alcance: ${esc(info.scope)}` : ""}</p>` : ""}
  <div class="row">${isP ? '<button class="btn sm alt" data-act="auInfo">Datos de la auditoría</button>' : ""}<button class="btn sm alt" data-act="auPrint">Imprimir o PDF</button></div>
  <p class="muted small">${esc(L2.note)}</p></div>
  <div class="tabs">${tabs}</div>
  ${L2.modules.map(m => { const pr = auProgress(m.items); const its = m.items.filter(filt); return `<h2>${esc(m.name)}</h2><div class="row between small muted"><span>${pr.done} de ${pr.total} listos</span><span>${pr.pct}%</span></div><div class="bar"><i style="width:${pr.pct}%"></i></div>` + (its.length ? its.map(i => { const r = auRec(i.id) || {}; const s = auStatus(i.id); const sop = i.sop && LIB.SOPS.find(x => x.id === i.sop);
    return `<details class="card prod" data-au="${i.id}" ${(sub.ao || new Set()).has(i.id) ? "open" : ""}><summary><b>${esc(i.text)}</b><span class="tags">${auPill(s)}${r.owner ? `<span>${esc(r.owner)}</span>` : ""}${r.due ? `<span>${esc(fmt(r.due))}</span>` : ""}</span></summary>
    <dl class="kv"><dt>Evidencia que suelen pedir</dt><dd>${esc(i.evidence)}</dd><dt>Nuestro documento</dt><dd>${esc(r.doc || "Sin anotar")}</dd>${r.notes ? `<dt>Notas</dt><dd>${esc(r.notes)}</dd>` : ""}</dl>
    <div class="row"><button class="btn sm" data-act="auEdit" data-aid="${i.id}">Actualizar</button>${r.taskId && get(r.taskId) && !get(r.taskId).deleted ? '<span class="pill g">Tarea creada</span>' : `<button class="btn sm alt" data-act="auTask" data-aid="${i.id}">Crear tarea</button>`}${sop ? `<button class="btn sm alt" data-act="btab" data-k="manual" data-open="${sop.id}" data-go="biblioteca">Ver ${esc(sop.code)}</button>` : ""}</div></details>`; }).join("") : '<p class="small muted">Nada en este filtro.</p>'); }).join("")}`;
};
function auForm(aid) {
  const it = auAll().find(x => x.id === aid); const r = auRec(aid) || { id: "au-" + aid, kind: "audit", aid, status: "Pendiente", doc: "", owner: "", due: "", notes: "" };
  openSheet(`${sheetHead("Requisito de auditoría")}<form data-form="audit" data-id="${r.id}" class="mv" style="gap:10px"><p><b>${esc(it.text)}</b></p><p class="small muted">Evidencia que suelen pedir: ${esc(it.evidence)}</p>
  <label>Estado<select name="status">${AU.statuses.map(s => `<option ${s === r.status ? "selected" : ""}>${s}</option>`).join("")}</select></label>
  <label>Documento o registro que lo respalda<input name="doc" value="${esc(r.doc)}" placeholder="Ej.: Programa de limpieza v2, carpeta Calidad"></label>
  <label>Responsable<input name="owner" value="${esc(r.owner)}"></label>
  <label>Fecha límite<input type="date" name="due" value="${esc(r.due)}"></label>
  <label>Notas (si marcas “No aplica”, escribe por qué)<textarea name="notes" rows="3">${esc(r.notes)}</textarea></label>
  <p class="small" id="auMsg" style="color:var(--warn)"></p><button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = r;
}
function auInfoForm() {
  const r = auInfo();
  openSheet(`${sheetHead("Datos de la auditoría")}<form data-form="auditinfo" data-id="au-info" class="mv" style="gap:10px">
  <label>Fecha de la auditoría<input type="date" name="date" value="${esc(r.date)}"></label>
  <label>Organismo certificador<input name="certifier" value="${esc(r.certifier)}" placeholder="Por confirmar"></label>
  <label>Alcance (instalación, productos, módulos)<input name="scope" value="${esc(r.scope)}"></label>
  <label>Auditoría anterior (fecha, resultado)<input name="previous" value="${esc(r.previous)}" placeholder="Solo con documento que lo respalde"></label>
  <label>Notas<textarea name="notes" rows="3">${esc(r.notes)}</textarea></label><button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = r;
}
function auPrint() {
  const L2 = auL(); const isP = L2 === AU.lists.primus; const info = auInfo(); const tot = auProgress(L2.modules.flatMap(m => m.items));
  openSheet(`${sheetHead("Estado de preparación", '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Superior Herbs · ${esc(L2.title)}</h2><p class="small">Fecha: ${esc(fmtLong(today()))}${isP && info.date ? ` · Auditoría: ${esc(fmtLong(info.date))}` : ""}${isP && info.certifier ? ` · ${esc(info.certifier)}` : ""}</p><p><b>Avance general: ${tot.pct}%</b> (${tot.done} de ${tot.total} requisitos listos; no se cuentan los marcados “No aplica”).</p><p class="small">${esc(L2.note)}</p>
  ${L2.modules.map(m => { const pr = auProgress(m.items); return `<h3>${esc(m.name)} · ${pr.pct}%</h3><table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th align="left">Requisito</th><th align="left">Estado</th><th align="left">Documento</th><th align="left">Responsable</th><th align="left">Fecha</th></tr>${m.items.map(i => { const r = auRec(i.id) || {}; return `<tr style="border-top:1px solid #ccc"><td>${esc(i.text)}</td><td>${esc(auStatus(i.id))}</td><td>${esc(r.doc || "")}</td><td>${esc(r.owner || "")}</td><td>${esc(r.due ? fmt(r.due) : "")}</td></tr>`; }).join("")}</table>`; }).join("")}</div>`);
}

/* ---------- registros: temperatura, inspecciones, capacitaciones ---------- */
const r1 = n => (Math.round(n * 10) / 10).toString();
const cToF = c => c * 9 / 5 + 32, fToC = f => (f - 32) * 5 / 9;
const fmtT = c => c === "" || c == null || isNaN(c) ? "—" : `${r1(c)} °C (${r1(cToF(c))} °F)`;
const rangeTxt = r => r.minC !== "" && r.maxC !== "" ? `${fmtT(r.minC)} a ${fmtT(r.maxC)}` : r.minC !== "" ? `mínimo ${fmtT(r.minC)}` : r.maxC !== "" ? `máximo ${fmtT(r.maxC)}` : "rango sin definir";
const outRange = (room, c) => room && ((room.minC !== "" && c < room.minC) || (room.maxC !== "" && c > room.maxC));
const nowHM = () => new Date().toTimeString().slice(0, 5);
const rooms = () => all("room").sort((a, b) => a.name.localeCompare(b.name));
const readings = () => all("temp").sort((a, b) => (b.date + b.time + b.createdAt).localeCompare(a.date + a.time + a.createdAt));
const fmtY = s => { const d = parseD(s); return d ? d.toLocaleDateString("es-US", { day: "numeric", month: "short", year: "numeric" }) : "sin fecha"; };
const trainExp = t => t.expires || "";
function regAlerts() {
  const td = today(); const out = [];
  const rs = rooms(); const rd = readings();
  const miss = rs.filter(r => !rd.some(x => x.roomId === r.id && x.date === td));
  if (miss.length) out.push(`Faltan lecturas de temperatura hoy: ${miss.map(r => esc(r.name)).join(", ")}`);
  const bad = rd.filter(x => x.out && x.date >= addDays(td, -1));
  if (bad.length) out.push(`${bad.length} lectura${bad.length > 1 ? "s" : ""} fuera de rango en las últimas 24 horas`);
  const tr = all("training"); const venc = tr.filter(t => trainExp(t) && trainExp(t) < td).length; const pronto = tr.filter(t => trainExp(t) && trainExp(t) >= td && trainExp(t) <= addDays(td, 60)).length;
  if (venc) out.push(`${venc} capacitación${venc > 1 ? "es vencidas" : " vencida"}`);
  if (pronto) out.push(`${pronto} capacitación${pronto > 1 ? "es vencen" : " vence"} en los próximos 60 días`);
  return out;
}
VIEWS.registros = () => {
  const tab = sub.rt || "temp";
  const tabs = [["temp", "Temperaturas"], ["insp", "Inspecciones"], ["cap", "Capacitaciones"]].map(([k, l]) => `<button data-act="rtab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join("");
  let body = "";
  if (tab === "temp") {
    const rs = rooms(), rd = readings(), td = today();
    body = `<div class="card"><p class="muted small">Registra la lectura de cada cámara al inicio, a mitad y al final del turno (o según el procedimiento OP-02). Puedes escribirla en °F o en °C: la app guarda las dos. Si sale del rango, anota la acción que tomaste.</p>
    <div class="row"><button class="btn sm" data-act="tempNew" ${rs.length ? "" : "disabled"}>Registrar lectura</button><button class="btn sm alt" data-act="roomNew">Agregar cámara</button>${rd.length ? '<button class="btn sm alt" data-act="tempPrint">Imprimir o PDF</button>' : ""}</div></div>
    ${rs.length ? rs.map(r => { const last = rd.find(x => x.roomId === r.id); const n = rd.filter(x => x.roomId === r.id && x.date === td).length;
      return `<div class="card"><div class="row between"><b>${esc(r.name)}</b><button class="btn sm alt" data-act="roomEdit" data-id="${r.id}">Editar</button></div><p class="small muted">Rango: ${rangeTxt(r)}</p>
      <p>${last ? `Última: <b>${fmtT(last.valueC)}</b> · ${esc(fmt(last.date))} ${esc(last.time)} ${last.out ? '<span class="pill r">Fuera de rango</span>' : '<span class="pill g">En rango</span>'}` : '<span class="muted">Sin lecturas</span>'}</p>
      <div class="row between"><span class="small ${n ? "" : "muted"}">${n} lectura${n === 1 ? "" : "s"} hoy</span><button class="btn sm" data-act="tempNew" data-room="${r.id}">Registrar</button></div></div>`; }).join("") : '<div class="empty">Primero agrega tus cámaras con su rango de temperatura. El rango lo define calidad según la ficha de cada producto.</div>'}
    ${rd.length ? `<h2>Últimas lecturas</h2><div class="card">${rd.slice(0, 30).map(x => { const r = get(x.roomId); return `<div class="item"><div class="body"><b>${esc(r ? r.name : "Cámara borrada")}</b> · ${fmtT(x.valueC)} ${x.out ? '<span class="pill r">Fuera de rango</span>' : ""}<div class="small muted">${esc(fmt(x.date))} ${esc(x.time)}${x.by ? " · " + esc(x.by) : ""}${x.entered ? " · anotado como " + esc(x.entered) : ""}</div>${x.action ? `<div class="small">Acción: ${esc(x.action)}</div>` : ""}</div></div>`; }).join("")}</div>` : ""}`;
  } else if (tab === "insp") {
    const ins = all("insp").sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
    body = `<div class="card"><p class="muted small">Recorridos rápidos desde el teléfono. Cada respuesta “No” se convierte en una tarea para corregirla.</p><div class="row">${AU.inspections.map(t => `<button class="btn sm" data-act="inspNew" data-tpl="${t.id}">Nuevo: ${esc(t.name)}</button>`).join("")}</div></div>
    ${ins.length ? `<h2>Recorridos hechos</h2><div class="card">${ins.map(x => `<div class="item"><div class="body"><button class="t" data-act="inspView" data-id="${x.id}">${esc(x.name)}</button><div class="tags"><span>${esc(fmt(x.date))}</span><span class="pill ${x.score >= 90 ? "g" : x.score >= 70 ? "y" : "r"}">${x.score}% cumple</span>${x.noCount ? `<span>${x.noCount} por corregir</span>` : ""}${x.by ? `<span>${esc(x.by)}</span>` : ""}</div></div></div>`).join("")}</div>` : '<div class="empty">Aún no hay recorridos.</div>'}`;
  } else {
    const td = today(); const tr = all("training").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const venc = tr.filter(t => trainExp(t) && trainExp(t) < td), pronto = tr.filter(t => trainExp(t) && trainExp(t) >= td && trainExp(t) <= addDays(td, 60));
    const row = t => `<div class="item"><div class="body"><button class="t" data-act="capEdit" data-id="${t.id}">${esc(t.person)} · ${esc(t.topic)}</button><div class="tags"><span>${esc(fmtY(t.date))}</span>${trainExp(t) ? `<span class="pill ${trainExp(t) < td ? "r" : trainExp(t) <= addDays(td, 60) ? "y" : "g"}">Vence ${esc(fmtY(trainExp(t)))}</span>` : ""}${t.trainer ? `<span>${esc(t.trainer)}</span>` : ""}</div></div></div>`;
    body = `<div class="card"><p class="muted small">Quién recibió qué capacitación, cuándo y cuándo vence. Puedes registrar a varias personas de una vez, una por línea. Las vigencias sugeridas se pueden cambiar.</p><div class="row"><button class="btn sm" data-act="capNew">Registrar capacitación</button>${tr.length ? '<button class="btn sm alt" data-act="capPrint">Imprimir o PDF</button>' : ""}</div></div>
    ${venc.length ? section("Vencidas", venc.map(row).join(""), "") : ""}${pronto.length ? section("Vencen en los próximos 60 días", pronto.map(row).join(""), "") : ""}
    ${section("Todas", tr.map(row).join(""), "Aún no hay capacitaciones registradas.")}`;
  }
  return `<h2>Registros</h2><div class="tabs">${tabs}</div>${body}`;
};
function roomForm(r) {
  r = r || { id: uid("rm"), kind: "room", name: "", minC: "", maxC: "" };
  openSheet(`${sheetHead(r.name ? "Editar cámara" : "Agregar cámara")}<form data-form="room" data-id="${r.id}" class="mv" style="gap:10px">
  <label>Nombre<input name="name" value="${esc(r.name)}" placeholder="Ej.: Cámara 1 hierbas" required></label>
  <label>Unidad del rango<select name="unit"><option value="F">°F</option><option value="C">°C</option></select></label>
  <div class="row"><label style="flex:1">Mínimo<input name="min" type="number" step="0.1" inputmode="decimal" value="${r.minC === "" ? "" : r1(cToF(r.minC))}"></label><label style="flex:1">Máximo<input name="max" type="number" step="0.1" inputmode="decimal" value="${r.maxC === "" ? "" : r1(cToF(r.maxC))}"></label></div>
  <p class="small muted">Referencia de la base de productos: la mayoría de hierbas y hojas verdes a 0 °C (32 °F); albahaca por encima de 10 °C (50 °F). El rango final lo define y aprueba calidad.</p>
  <button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = r;
}
function tempForm(roomId) {
  const rs = rooms(); const r = { id: uid("tp"), kind: "temp", roomId: roomId || (rs[0] && rs[0].id), date: today(), time: nowHM(), valueC: "", entered: "", by: S.settings.tempBy || "", action: "", out: false };
  openSheet(`${sheetHead("Registrar lectura")}<form data-form="temp" data-id="${r.id}" class="mv" style="gap:10px">
  <label>Cámara<select name="roomId">${rs.map(x => `<option value="${x.id}" ${x.id === r.roomId ? "selected" : ""}>${esc(x.name)} · ${rangeTxt(x)}</option>`).join("")}</select></label>
  <div class="row"><label style="flex:2">Lectura<input name="value" type="number" step="0.1" inputmode="decimal" required></label><label style="flex:1">Unidad<select name="unit"><option value="F" ${S.settings.tempUnit !== "C" ? "selected" : ""}>°F</option><option value="C" ${S.settings.tempUnit === "C" ? "selected" : ""}>°C</option></select></label></div>
  <div class="row"><label style="flex:1">Fecha<input type="date" name="date" value="${r.date}"></label><label style="flex:1">Hora<input type="time" name="time" value="${r.time}"></label></div>
  <label>Quién la tomó<input name="by" value="${esc(r.by)}"></label>
  <label>Acción si está fuera de rango<textarea name="action" rows="2" placeholder="Ej.: se cerró la puerta, se avisó a mantenimiento, se revisó el producto"></textarea></label>
  <p class="small" id="tempMsg" style="color:var(--warn)"></p><button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = r;
}
function tempReport() {
  const from = addDays(today(), -30); const rd = readings().filter(x => x.date >= from);
  openSheet(`${sheetHead("Registro de temperaturas", '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Superior Herbs · Registro de temperatura de cámaras</h2><p class="small">Del ${esc(fmtLong(from))} al ${esc(fmtLong(today()))}</p>
  ${rooms().map(r => { const xs = rd.filter(x => x.roomId === r.id); return `<h3>${esc(r.name)} · rango ${rangeTxt(r)}</h3>${xs.length ? `<table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th align="left">Fecha</th><th align="left">Hora</th><th align="left">°C</th><th align="left">°F</th><th align="left">Estado</th><th align="left">Tomó</th><th align="left">Acción</th></tr>${xs.map(x => `<tr style="border-top:1px solid #ccc"><td>${esc(fmt(x.date))}</td><td>${esc(x.time)}</td><td>${r1(x.valueC)}</td><td>${r1(cToF(x.valueC))}</td><td>${x.out ? "FUERA DE RANGO" : "En rango"}</td><td>${esc(x.by || "")}</td><td>${esc(x.action || "")}</td></tr>`).join("")}</table>` : "<p>Sin lecturas en el periodo.</p>"}`; }).join("")}<p class="small">Revisó: ____________  Fecha: ________</p></div>`);
}
function inspForm(tplId) {
  const tpl = AU.inspections.find(x => x.id === tplId); const r = { id: uid("in"), kind: "insp", tpl: tplId, name: tpl.name, date: today(), by: "", answers: [], score: 0, noCount: 0 };
  openSheet(`${sheetHead(tpl.name)}<form data-form="insp" data-id="${r.id}" class="mv" style="gap:10px">
  <div class="row"><label style="flex:1">Fecha<input type="date" name="date" value="${r.date}"></label><label style="flex:1">Hizo el recorrido<input name="by"></label></div>
  ${tpl.items.map((q, i) => `<div class="card" style="margin:0"><p style="margin:0 0 6px">${i + 1}. ${esc(q)}</p><div class="yn">${["Sí", "No", "No aplica"].map(v => `<label><input type="radio" name="q${i}" value="${v}"><span>${v}</span></label>`).join("")}</div><input name="n${i}" placeholder="Nota (obligatoria si es No)" aria-label="Nota"></div>`).join("")}
  <p class="small" id="inspMsg" style="color:var(--warn)"></p><button class="btn" type="submit">Guardar recorrido</button></form>`);
  $("#sheetBody form")._draft = r;
}
function inspView(x) {
  openSheet(`${sheetHead(x.name, '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Superior Herbs · ${esc(x.name)}</h2><p class="small">Fecha: ${esc(fmtLong(x.date))}${x.by ? " · Hizo el recorrido: " + esc(x.by) : ""} · Cumplimiento: ${x.score}%</p>
  <table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th align="left">Punto</th><th align="left">Resultado</th><th align="left">Nota</th></tr>${x.answers.map(a => `<tr style="border-top:1px solid #ccc"><td>${esc(a.q)}</td><td>${esc(a.a)}</td><td>${esc(a.note || "")}</td></tr>`).join("")}</table><p class="small">Firma: ____________</p></div>`);
}
function capForm(t) {
  const isNew = !t; t = t || { id: uid("cp"), kind: "training", person: "", topic: "", date: today(), trainer: "", months: "", expires: "", evidence: "" };
  const topics = AU.trainings.map(x => x.name); const other = t.topic && !topics.includes(t.topic);
  openSheet(`${sheetHead(isNew ? "Registrar capacitación" : "Editar capacitación")}<form data-form="training" data-id="${t.id}" class="mv" style="gap:10px">
  <label>${isNew ? "Personas (una por línea)" : "Persona"}<textarea name="person" rows="${isNew ? 3 : 1}" required>${esc(t.person)}</textarea></label>
  <label>Tema<select name="topicSel" data-act="capTopic"><option value="">Elige un tema</option>${topics.map(x => `<option ${x === t.topic ? "selected" : ""}>${esc(x)}</option>`).join("")}<option value="otro" ${other ? "selected" : ""}>Otro</option></select></label>
  <label>Otro tema<input name="topicOther" value="${other ? esc(t.topic) : ""}" placeholder="Solo si elegiste Otro"></label>
  <div class="row"><label style="flex:1">Fecha<input type="date" name="date" value="${esc(t.date)}"></label><label style="flex:1">Vigencia (meses)<input name="months" type="number" min="0" inputmode="numeric" value="${esc(t.months)}" placeholder="Sin vencimiento"></label></div>
  <label>Quién la dio<input name="trainer" value="${esc(t.trainer)}"></label>
  <label>Evidencia<input name="evidence" value="${esc(t.evidence)}" placeholder="Ej.: lista firmada en carpeta Capacitación"></label>
  <p class="small muted">Vigencias sugeridas: montacargas, reevaluación cada 3 años (OSHA 1910.178); extintores, cada año (OSHA 1910.157); primeros auxilios y RCP, según el certificado (normalmente 2 años). Las demás las defines tú o calidad.</p>
  <p class="small" id="capMsg" style="color:var(--warn)"></p><div class="row"><button class="btn" type="submit">Guardar</button>${isNew ? "" : `<button class="btn alt warn" type="button" data-act="capDel" data-id="${t.id}">Borrar</button>`}</div></form>`);
  $("#sheetBody form")._draft = t;
}
function capReport() {
  const td = today(); const tr = all("training").sort((a, b) => a.person.localeCompare(b.person) || (b.date || "").localeCompare(a.date || ""));
  openSheet(`${sheetHead("Capacitaciones", '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Superior Herbs · Registro de capacitaciones</h2><p class="small">Fecha: ${esc(fmtLong(td))}</p><table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th align="left">Persona</th><th align="left">Tema</th><th align="left">Fecha</th><th align="left">Vence</th><th align="left">Dio</th><th align="left">Evidencia</th></tr>${tr.map(t => `<tr style="border-top:1px solid #ccc"><td>${esc(t.person)}</td><td>${esc(t.topic)}</td><td>${esc(fmtY(t.date))}</td><td>${trainExp(t) ? esc(fmtY(trainExp(t))) + (trainExp(t) < td ? " (VENCIDA)" : "") : "—"}</td><td>${esc(t.trainer || "")}</td><td>${esc(t.evidence || "")}</td></tr>`).join("")}</table></div>`);
}

/* ---------- facilidad de uso: acción rápida, buscador, menú ---------- */
function quickSheet() {
  const acts = [
    ["🌡️", "Registrar temperatura", rooms().length ? 'data-act="tempNew"' : 'data-act="qGo" data-view="registros" data-rt="temp"'],
    ["✅", "Recorrido de inocuidad", 'data-act="inspNew" data-tpl="bpm"'],
    ["🦺", "Recorrido de seguridad", 'data-act="inspNew" data-tpl="seg"'],
    ["🚚", "Inspección de camión", trucks().length ? 'data-act="tinspNew"' : 'data-act="qGo" data-view="flota"'],
    ["📥", "Recepción de lote", 'data-act="lotInNew"'],
    ["📤", "Despacho de lote", 'data-act="lotOutNew"'],
    ["📝", "Nueva tarea", 'data-act="newTask"'],
    ["🎓", "Registrar capacitación", 'data-act="capNew"'],
    ["⚠️", "Reclamo de cliente", 'data-act="newIncident"'],
    ["🤖", "Preguntar a la IA", 'data-act="qGo" data-view="asistente"'],
    ["🔍", "Buscar", 'data-act="qGo" data-view="buscar"']
  ];
  openSheet(`${sheetHead("¿Qué quieres hacer?")}<div class="qgrid">${acts.map(([i, t, a]) => `<button class="qtile" ${a}><span class="qi" aria-hidden="true">${i}</span>${t}</button>`).join("")}</div>`);
}
const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function searchHtml(q) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return '<div class="empty">Escribe una palabra: un producto, una persona, un tema o un documento.</div>';
  const hit = (...fs) => { const s = norm(fs.join(" ")); return words.every(w => s.includes(w)); };
  const G = [];
  const add = (title, rows) => { if (rows.length) G.push(`<h2>${esc(title)} <span class="muted small">(${rows.length})</span></h2><div class="card">${rows.slice(0, 12).join("")}${rows.length > 12 ? `<p class="small muted">y ${rows.length - 12} más; escribe otra palabra para afinar.</p>` : ""}</div>`); };
  const row = (attrs, title, sub2) => `<div class="item"><div class="body"><button class="t" ${attrs}>${esc(title)}</button>${sub2 ? `<div class="small muted">${esc(sub2)}</div>` : ""}</div></div>`;
  add("Tareas", all("task").filter(t => hit(t.title, t.next, t.area, t.owner, t.evidence)).map(t => row(`data-act="editTask" data-id="${t.id}"`, t.title, `${t.status} · ${t.area || "Sin área"}`)));
  add("Productos", C.PRODUCTS.filter(p => hit(p.name, p.group, p.risks, p.care)).map(p => row(`data-act="goProd" data-pid="${p.id}"`, p.name, `${p.tempC} · ${p.tempF} · ${p.life}`)));
  add("Capacitaciones", all("training").filter(t => hit(t.person, t.topic, t.trainer)).map(t => row(`data-act="capEdit" data-id="${t.id}"`, `${t.person} · ${t.topic}`, `${fmtY(t.date)}${t.expires ? " · vence " + fmtY(t.expires) : ""}`)));
  add("Personas y estructura", all("person").filter(p => hit(p.name, p.role, p.area, p.duties)).map(p => row(`data-act="editPerson" data-id="${p.id}"`, `${p.name} · ${p.role || ""}`, `${p.status || ""} · ${p.area || ""}`)));
  const auHits = []; Object.entries(AU.lists).forEach(([k, l]) => l.modules.forEach(m => m.items.forEach(i => { if (hit(i.text, i.evidence, m.name, (auRec(i.id) || {}).doc)) auHits.push(row(`data-act="goAudit" data-k="${k}" data-aid="${i.id}"`, i.text, `${l.title} · ${auStatus(i.id)}`)); })));
  add("Requisitos de auditoría y seguridad", auHits);
  add("Procedimientos", LIB.SOPS.filter(x => hit(x.code, x.title, x.objective, x.steps.join(" "))).map(x => row(`data-act="btab" data-go="biblioteca" data-k="manual" data-open="${x.id}"`, `${x.code} · ${x.title}`, x.area)));
  add("Cargos", LIB.ROLES.filter(r => hit(r.name, r.area, r.duties.join(" "))).map(r => row(`data-act="btab" data-go="biblioteca" data-k="cargos"`, r.name, r.area)));
  add("Documentos", all("doc").filter(d => hit(d.title, d.content)).map(d => row(`data-act="editDoc" data-id="${d.id}"`, d.title, `${d.status || ""}${d.private ? " · privado" : ""}`)));
  add("Reuniones", all("meeting").filter(m => hit(m.title, m.notes, m.attendees)).map(m => row(`data-act="editMeeting" data-id="${m.id}"`, m.title, fmtY(m.date))));
  add("Decisiones y aprobaciones", all("approval").filter(a => hit(a.decision, a.context, a.decider)).map(a => row(`data-act="editApproval" data-id="${a.id}"`, a.decision, a.status)));
  add("Riesgos y hallazgos", all("issue").filter(i => hit(i.title, i.nextStep, i.area)).map(i => row(`data-act="editIssue" data-id="${i.id}"`, i.title, i.status)));
  add("Reclamos y créditos", all("incident").filter(i => hit(i.title, i.customer, i.product, i.cause)).map(i => row(`data-act="editIncident" data-id="${i.id}"`, i.title, `${i.customer || ""} ${i.product || ""}`)));
  add("Oportunidades", all("opp").filter(o => hit(o.name, o.party, o.notes)).map(o => row(`data-act="editOpp" data-id="${o.id}"`, o.name, o.status)));
  add("Camiones", trucks().filter(x => hit(x.unit, x.plate, x.model, x.notes)).map(x => row(`data-act="truckEdit" data-id="${x.id}"`, x.unit + (x.plate ? " · " + x.plate : ""), x.status || "Activo")));
  add("Conductores", drivers().filter(x => hit(x.name, x.licClass, x.notes)).map(x => row(`data-act="drvFile" data-id="${x.id}"`, x.name, `${x.status}${x.cdl ? " · CDL" : ""}`)));
  add("Lotes recibidos", lotIns().filter(x => hit(x.tlc, x.product, x.source, x.doc)).map(x => row(`data-act="lotInEdit" data-id="${x.id}"`, `${x.tlc} · ${x.product}`, `${fmtY(x.date)} · de ${x.source}`)));
  add("Despachos", lotOuts().filter(x => hit(x.tlc, x.product, x.customer, x.doc)).map(x => row(`data-act="lotOutEdit" data-id="${x.id}"`, `${x.customer} · ${x.product}`, `${fmtY(x.date)} · ${x.tlc}`)));
  add("Cámaras", rooms().filter(r => hit(r.name)).map(r => row(`data-act="roomEdit" data-id="${r.id}"`, r.name, rangeTxt(r))));
  add("Recorridos", all("insp").filter(x => hit(x.name, x.by, x.answers.map(a => a.note).join(" "))).map(x => row(`data-act="inspView" data-id="${x.id}"`, x.name, `${fmtY(x.date)} · ${x.score}%`)));
  return G.length ? G.join("") : '<div class="empty">No encontré nada con esas palabras.</div>';
}
VIEWS.buscar = () => `<h2>Buscar</h2><div class="card"><input id="searchQ" type="search" value="${esc(sub.sq || "")}" placeholder="Ej.: albahaca, Pedro, plagas, montacargas" aria-label="Buscar" autocomplete="off"></div><div id="searchRes">${searchHtml(sub.sq || "")}</div>`;
const MAS_GROUPS = [
  ["Asistente", [["asistente", "🤖", "Asistente (IA)", "Pregúntale, pídele borradores e ideas"], ["buscar", "🔍", "Buscar", "Encuentra cualquier cosa en la app"]]],
  ["Calidad e inocuidad", [["registros", "🌡️", "Registros", "Temperaturas, recorridos y capacitaciones"], ["auditoria", "✅", "Auditoría", "PrimusGFS, FDA y OSHA con avance"], ["productos", "🌿", "Productos y calidad", "Temperatura y vida útil por producto"], ["biblioteca", "📘", "Cargos y manual", "Funciones y 17 procedimientos"]]],
  ["Logística y transporte", [["flota", "🚚", "Camiones", "Inspecciones, mantenimiento y vencimientos"], ["conductores", "🪪", "Conductores", "Contratación y expediente DOT"], ["lotes", "📦", "Trazabilidad por lote", "Recepción, despacho y simulacro de retiro"]]],
  ["Gente y estructura", [["estructura", "🏢", "Estructura", "Organigrama actual y propuesto"], ["capacitaciones", "🎓", "Capacitaciones", "Quién tiene qué y cuándo vence"]]],
  ["Negocio", [["indicadores", "📊", "Indicadores", "Fórmula, fuente y valores"], ["incidentes", "⚠️", "Reclamos y créditos", "Incidentes de clientes"], ["oportunidades", "💡", "Oportunidades", "Comerciales y de abastecimiento"]]],
  ["Reportes y documentos", [["informes", "📄", "Informes", "Semanal y día 30, sin notas privadas"], ["documentos", "📁", "Documentos y plantillas", "Borradores y plantillas"]]],
  ["Configuración", [["datos", "⚙️", "Datos y respaldo", "Respaldo, sincronización y cuenta"]]]
];

/* ---------- transporte: camiones, conductores ---------- */
const TR = window.SH_TR || { truckCheck: [], driverItems: [], maintTypes: [], units: [], docTypes: [] };
const safeUrl = u => /^https:\/\/[^\s"<>]+$/i.test(String(u || "").trim()) ? String(u).trim() : "";
const fleetCfg = () => get("fleet-cfg") || { id: "fleet-cfg", kind: "fleetcfg", provider: "", portal: "", notes: "" };
const trucks = () => all("truck").sort((a, b) => (a.unit || "").localeCompare(b.unit || ""));
const drivers = () => all("driver").sort((a, b) => (a.name || "").localeCompare(b.name || ""));
const dueTag = (label, d) => { if (!d) return ""; const td = today(); const c = d < td ? "r" : d <= addDays(td, 30) ? "y" : "g"; return `<span class="pill ${c}">${esc(label)} ${d < td ? "venció" : "vence"} ${esc(fmtY(d))}</span>`; };
function truckDues(t) { return [["Registro", t.regExp], ["Seguro", t.insExp], ["Inspección anual", addMonths(t.annualInsp, 12)], ["Mantenimiento", t.nextPm]].filter(x => x[1]); }
function driverDues(d) { const o = [["Licencia", d.licExp], ["Certificado médico", d.medExp], ["MVR anual", addMonths(d.mvrDate, 12)], ["Revisión anual", addMonths(d.reviewDate, 12)]]; if (d.cdl) o.push(["Consulta anual Clearinghouse", addMonths(d.chqDate, 12)]); return o.filter(x => x[1]); }
const drvItems = d => TR.driverItems.filter(i => !i.cdl || d.cdl);
const drvDone = d => drvItems(d).filter(i => ((d.items || {})[i.id] || {}).done).length;
function trAlerts() {
  const td = today(), lim = addDays(td, 30), out = [];
  trucks().forEach(t => { if (t.status === "Fuera de servicio") out.push(`Camión ${esc(t.unit)} fuera de servicio`); else if (t.status === "Con defectos") out.push(`Camión ${esc(t.unit)} con defectos por reparar`); truckDues(t).forEach(([l, d]) => { if (d <= lim) out.push(`Camión ${esc(t.unit)}: ${esc(l)} ${d < td ? "vencido" : "vence " + esc(fmtY(d))}`); }); });
  drivers().filter(d => d.status === "Activo").forEach(d => { driverDues(d).forEach(([l, x]) => { if (x <= lim) out.push(`${esc(d.name)}: ${esc(l)} ${x < td ? "vencido" : "vence " + esc(fmtY(x))}`); }); const n = drvItems(d).length - drvDone(d); if (n) out.push(`${esc(d.name)}: ${n} documento${n > 1 ? "s" : ""} del expediente pendiente${n > 1 ? "s" : ""}`); });
  return out;
}
VIEWS.flota = () => {
  const tab = sub.ft || "camiones";
  const tabs = [["camiones", "Camiones"], ["insp", "Inspecciones"], ["mant", "Mantenimiento"]].map(([k, l]) => `<button data-act="ftab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join("");
  const ts = trucks(); let body;
  const fc = fleetCfg(); const gps = safeUrl(fc.portal) ? `<a class="btn sm" href="${esc(safeUrl(fc.portal))}" target="_blank" rel="noopener noreferrer">📍 Ver flota en vivo${fc.provider ? " · " + esc(fc.provider) : ""}</a><button class="btn sm alt" data-act="gpsCfg">Configurar GPS</button>` : '<button class="btn sm alt" data-act="gpsCfg">📍 Conectar rastreo GPS</button>';
  if (tab === "camiones") body = `<div class="card"><div class="row">${gps}</div></div><div class="row"><button class="btn sm" data-act="truckNew">Agregar camión</button>${ts.length ? '<button class="btn sm alt" data-act="tinspNew">Inspección de camión</button>' : ""}</div>` + (ts.length ? ts.map(t => { const li = all("tinsp").filter(x => x.truckId === t.id).sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt))[0];
    return `<div class="card"><div class="row between"><b>${esc(t.unit)}${t.plate ? " · " + esc(t.plate) : ""}</b><span class="pill ${t.status === "Fuera de servicio" ? "r" : t.status === "Con defectos" ? "y" : "g"}">${esc(t.status || "Activo")}</span></div>
    <p class="small muted">${esc([t.model, t.gvwr ? t.gvwr + " lb GVWR" : "", t.reefer ? "Refrigerado" : ""].filter(Boolean).join(" · "))}</p>
    <div class="tags">${truckDues(t).map(([l, d]) => dueTag(l, d)).join("")}</div>
    <p class="small">${li ? `Última inspección: ${esc(fmtY(li.date))} (${esc(li.type)})${li.defects ? ` · <b>${li.defects} defecto${li.defects > 1 ? "s" : ""}</b>` : " · sin defectos"}` : '<span class="muted">Sin inspecciones</span>'}</p>
    <div class="row">${safeUrl(t.gps) ? `<a class="btn sm alt" href="${esc(safeUrl(t.gps))}" target="_blank" rel="noopener noreferrer">📍 Ver en el mapa</a>` : ""}<button class="btn sm" data-act="tinspNew" data-truck="${t.id}">Inspeccionar</button><button class="btn sm alt" data-act="maintNew" data-truck="${t.id}">Mantenimiento</button><button class="btn sm alt" data-act="truckEdit" data-id="${t.id}">Editar</button></div></div>`; }).join("") : '<div class="empty">Agrega cada camión con sus fechas de registro, seguro e inspección anual. La app te avisa 30 días antes de que venzan.</div>');
  else if (tab === "insp") { const xs = all("tinsp").sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
    body = `<div class="row"><button class="btn sm" data-act="tinspNew" ${ts.length ? "" : "disabled"}>Nueva inspección</button></div>` + (xs.length ? `<div class="card">${xs.slice(0, 40).map(x => { const t = get(x.truckId); return `<div class="item"><div class="body"><button class="t" data-act="tinspView" data-id="${x.id}">${esc(t ? t.unit : "Camión borrado")} · ${esc(x.type)}</button><div class="tags"><span>${esc(fmtY(x.date))} ${esc(x.time || "")}</span>${x.driver ? `<span>${esc(x.driver)}</span>` : ""}${x.defects ? `<span class="pill r">${x.defects} defecto${x.defects > 1 ? "s" : ""}</span>` : '<span class="pill g">Sin defectos</span>'}${x.boxC !== "" && x.boxC != null ? `<span>Caja ${fmtT(x.boxC)}</span>` : ""}</div></div></div>`; }).join("")}</div>` : '<div class="empty">Aún no hay inspecciones.</div>'); }
  else { const ms = all("maint").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    body = `<div class="row"><button class="btn sm" data-act="maintNew" ${ts.length ? "" : "disabled"}>Registrar mantenimiento</button>${ms.length ? '<button class="btn sm alt" data-act="maintPrint">Imprimir o PDF</button>' : ""}</div>` + (ms.length ? `<div class="card">${ms.map(m => { const t = get(m.truckId); return `<div class="item"><div class="body"><button class="t" data-act="maintEdit" data-id="${m.id}">${esc(t ? t.unit : "Camión borrado")} · ${esc(m.type)}</button><div class="small muted">${esc(fmtY(m.date))}${m.odo ? " · " + esc(m.odo) + " mi" : ""}${m.vendor ? " · " + esc(m.vendor) : ""}</div>${m.desc ? `<div class="small">${esc(m.desc)}</div>` : ""}</div></div>`; }).join("")}</div>` : '<div class="empty">Aún no hay mantenimientos registrados. La FMCSA pide guardar estos registros mientras el camión esté en la empresa y 18 meses después.</div>'); }
  return `<h2>Camiones</h2><div class="tabs">${tabs}</div>${body}<div class="card"><p class="muted small">${esc(TR.fleetNote)}</p></div>`;
};
function truckForm(t) {
  t = t || { id: uid("tk"), kind: "truck", unit: "", plate: "", model: "", vin6: "", gvwr: "", reefer: true, regExp: "", insExp: "", annualInsp: "", nextPm: "", status: "Activo", notes: "" };
  openSheet(`${sheetHead(t.unit ? "Camión " + t.unit : "Agregar camión")}<form data-form="truck" data-id="${t.id}" class="mv" style="gap:10px">
  <div class="row"><label style="flex:1">Número de unidad<input name="unit" value="${esc(t.unit)}" required placeholder="Ej.: T-01"></label><label style="flex:1">Placa<input name="plate" value="${esc(t.plate)}"></label></div>
  <label>Año, marca y modelo<input name="model" value="${esc(t.model)}"></label>
  <div class="row"><label style="flex:1">Últimos 6 del VIN<input name="vin6" value="${esc(t.vin6)}" maxlength="6"></label><label style="flex:1">GVWR (lb)<input name="gvwr" type="number" inputmode="numeric" value="${esc(t.gvwr)}"></label></div>
  <label class="row" style="color:var(--ink)"><input type="checkbox" name="reefer" ${t.reefer ? "checked" : ""}> Caja refrigerada</label>
  <div class="row"><label style="flex:1">Registro vence<input type="date" name="regExp" value="${esc(t.regExp)}"></label><label style="flex:1">Seguro vence<input type="date" name="insExp" value="${esc(t.insExp)}"></label></div>
  <div class="row"><label style="flex:1">Última inspección anual DOT<input type="date" name="annualInsp" value="${esc(t.annualInsp)}"></label><label style="flex:1">Próximo mantenimiento<input type="date" name="nextPm" value="${esc(t.nextPm)}"></label></div>
  <label>Enlace de rastreo GPS de este camión (opcional)<input name="gps" type="url" inputmode="url" value="${esc(t.gps || "")}" placeholder="https://… (enlace del proveedor de GPS)"></label>
  <label>Estado<select name="status">${["Activo", "Con defectos", "Fuera de servicio", "Vendido o retirado"].map(s => `<option ${s === t.status ? "selected" : ""}>${s}</option>`).join("")}</select></label>
  <label>Notas<textarea name="notes" rows="2">${esc(t.notes)}</textarea></label><button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = t;
}
function tinspForm(truckId) {
  const ts = trucks().filter(t => t.status !== "Vendido o retirado"); const r = { id: uid("ti"), kind: "tinsp", truckId: truckId || (ts[0] && ts[0].id), date: today(), time: nowHM(), type: "Antes del viaje", driver: "", odo: "", boxC: "", answers: [], defects: 0 };
  openSheet(`${sheetHead("Inspección de camión")}<form data-form="tinsp" data-id="${r.id}" class="mv" style="gap:10px">
  <label>Camión<select name="truckId">${ts.map(t => `<option value="${t.id}" ${t.id === r.truckId ? "selected" : ""}>${esc(t.unit)}${t.plate ? " · " + esc(t.plate) : ""}</option>`).join("")}</select></label>
  <div class="yn">${["Antes del viaje", "Después del viaje"].map((v, i) => `<label><input type="radio" name="type" value="${v}" ${i ? "" : "checked"}><span>${v}</span></label>`).join("")}</div>
  <div class="row"><label style="flex:1">Conductor<input name="driver" list="drvList" value="${esc(S.settings.lastDriver || "")}"></label><label style="flex:1">Millaje<input name="odo" type="number" inputmode="numeric"></label></div><datalist id="drvList">${drivers().map(d => `<option value="${esc(d.name)}">`).join("")}</datalist>
  <div class="row"><label style="flex:2">Temperatura de la caja<input name="box" type="number" step="0.1" inputmode="decimal"></label><label style="flex:1">Unidad<select name="unit"><option value="F">°F</option><option value="C">°C</option></select></label></div>
  ${TR.truckCheck.map((q, i) => `<div class="card" style="margin:0"><p style="margin:0 0 6px">${i + 1}. ${esc(q.t)}${q.crit ? ' <span class="small muted">(seguridad)</span>' : ""}</p><div class="yn">${["Bien", "Defecto", "No aplica"].map(v => `<label><input type="radio" name="q${i}" value="${v}"><span>${v}</span></label>`).join("")}</div><input name="n${i}" placeholder="Nota (obligatoria si hay defecto)" aria-label="Nota"></div>`).join("")}
  <p class="small" id="tiMsg" style="color:var(--warn)"></p><button class="btn" type="submit">Guardar inspección</button></form>`);
  $("#sheetBody form")._draft = r;
}
function tinspView(x) {
  const t = get(x.truckId);
  openSheet(`${sheetHead("Inspección de camión", '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Superior Herbs · Inspección de camión ${esc(t ? t.unit : "")}</h2><p class="small">${esc(x.type)} · ${esc(fmtLong(x.date))} ${esc(x.time || "")}${x.driver ? " · Conductor: " + esc(x.driver) : ""}${x.odo ? " · Millaje: " + esc(x.odo) : ""}${x.boxC !== "" && x.boxC != null ? " · Caja: " + fmtT(x.boxC) : ""}</p>
  <table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th align="left">Punto</th><th align="left">Resultado</th><th align="left">Nota</th></tr>${x.answers.map(a => `<tr style="border-top:1px solid #ccc"><td>${esc(a.q)}</td><td>${esc(a.a)}</td><td>${esc(a.note || "")}</td></tr>`).join("")}</table>
  <p class="small">${x.defects ? "Hay defectos: la reparación debe quedar certificada antes del siguiente viaje (49 CFR 396.11)." : "Sin defectos."}</p><p class="small">Firma del conductor: ____________  Reparación certificada por: ____________  Fecha: ______</p></div>`);
}
function maintForm(m, truckId) {
  m = m || { id: uid("mt"), kind: "maint", truckId: truckId || (trucks()[0] || {}).id, date: today(), type: TR.maintTypes[0], odo: "", vendor: "", cost: "", desc: "", nextDate: "" };
  openSheet(`${sheetHead("Mantenimiento")}<form data-form="maint" data-id="${m.id}" class="mv" style="gap:10px">
  <label>Camión<select name="truckId">${trucks().map(t => `<option value="${t.id}" ${t.id === m.truckId ? "selected" : ""}>${esc(t.unit)}</option>`).join("")}</select></label>
  <div class="row"><label style="flex:1">Fecha<input type="date" name="date" value="${esc(m.date)}"></label><label style="flex:1">Tipo<select name="type">${TR.maintTypes.map(s => `<option ${s === m.type ? "selected" : ""}>${s}</option>`).join("")}</select></label></div>
  <div class="row"><label style="flex:1">Millaje<input name="odo" type="number" inputmode="numeric" value="${esc(m.odo)}"></label><label style="flex:1">Costo (USD)<input name="cost" type="number" step="0.01" inputmode="decimal" value="${esc(m.cost)}"></label></div>
  <label>Taller o proveedor<input name="vendor" value="${esc(m.vendor)}"></label>
  <label>Qué se hizo<textarea name="desc" rows="3">${esc(m.desc)}</textarea></label>
  <label>Próximo mantenimiento (fecha)<input type="date" name="nextDate" value="${esc(m.nextDate)}"></label>
  <label class="row" style="color:var(--ink)"><input type="checkbox" name="fixed"> Esta reparación corrige los defectos: volver a poner el camión como Activo</label>
  <button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = m;
}
function maintReport() {
  const ms = all("maint").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  openSheet(`${sheetHead("Mantenimiento de la flota", '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Superior Herbs · Registro de mantenimiento</h2><p class="small">Fecha: ${esc(fmtLong(today()))}</p>${trucks().map(t => { const xs = ms.filter(m => m.truckId === t.id); return `<h3>${esc(t.unit)}${t.plate ? " · " + esc(t.plate) : ""}${t.vin6 ? " · VIN …" + esc(t.vin6) : ""}</h3>${xs.length ? `<table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th align="left">Fecha</th><th align="left">Tipo</th><th align="left">Millaje</th><th align="left">Taller</th><th align="left">Detalle</th></tr>${xs.map(m => `<tr style="border-top:1px solid #ccc"><td>${esc(fmtY(m.date))}</td><td>${esc(m.type)}</td><td>${esc(m.odo || "")}</td><td>${esc(m.vendor || "")}</td><td>${esc(m.desc || "")}</td></tr>`).join("")}</table>` : "<p>Sin registros.</p>"}`; }).join("")}</div>`);
}
VIEWS.conductores = () => {
  const ds = drivers(); const f = sub.df || "Activo";
  const tabs = [["Activo", "Activos"], ["proceso", "En contratación"], ["Inactivo", "Inactivos"]].map(([k, l]) => `<button data-act="dftab" data-k="${k}" aria-pressed="${f === k}">${l}</button>`).join("");
  const list = ds.filter(d => f === "proceso" ? ["Candidato", "En proceso"].includes(d.status) : d.status === f);
  return `<h2>Conductores</h2><div class="row"><button class="btn sm" data-act="drvNew">Nuevo conductor o candidato</button>${ds.length ? '<button class="btn sm alt" data-act="drvPrint">Imprimir o PDF</button>' : ""}</div><div class="tabs">${tabs}</div>
  ${list.length ? list.map(d => { const tot = drvItems(d).length, dn = drvDone(d), pct = tot ? Math.round(dn * 100 / tot) : 0; return `<div class="card"><div class="row between"><b>${esc(d.name)}</b><span class="pill">${esc(d.status)}${d.cdl ? " · CDL" : ""}</span></div>
    <div class="row between small muted"><span>Expediente: ${dn} de ${tot}</span><span>${pct}%</span></div><div class="bar"><i style="width:${pct}%"></i></div>
    <div class="tags" style="margin-top:6px">${driverDues(d).map(([l, x]) => dueTag(l, x)).join("")}</div>
    <div class="row"><button class="btn sm" data-act="drvFile" data-id="${d.id}">Expediente</button><button class="btn sm alt" data-act="drvEdit" data-id="${d.id}">Datos y fechas</button></div></div>`; }).join("") : '<div class="empty">Nadie en esta lista.</div>'}
  <div class="card"><p class="muted small">${esc(TR.driverNote)}</p></div>`;
};
function drvForm(d) {
  const isNew = !d; d = d || { id: uid("dr"), kind: "driver", name: "", status: "Candidato", cdl: false, licClass: "", licExp: "", medExp: "", hireDate: "", mvrDate: "", reviewDate: "", chqDate: "", items: {}, notes: "" };
  openSheet(`${sheetHead(isNew ? "Nuevo conductor o candidato" : d.name)}<form data-form="driver" data-id="${d.id}" class="mv" style="gap:10px">
  <label>Nombre<input name="name" value="${esc(d.name)}" required></label>
  <div class="row"><label style="flex:1">Estado<select name="status">${["Candidato", "En proceso", "Activo", "Inactivo"].map(s => `<option ${s === d.status ? "selected" : ""}>${s}</option>`).join("")}</select></label><label style="flex:1">Clase de licencia<input name="licClass" value="${esc(d.licClass)}" placeholder="Ej.: CDL B, E"></label></div>
  ${isNew ? '<p class="small muted">Conductor nuevo: elige “Candidato” y la app registra la decisión de contratación como pendiente para los socios. Si ya trabaja en la empresa, elige “Activo” y completa su expediente.</p>' : ""}
  <label class="row" style="color:var(--ink)"><input type="checkbox" name="cdl" ${d.cdl ? "checked" : ""}> Maneja con CDL (activa las pruebas de drogas y alcohol)</label>
  <div class="row"><label style="flex:1">Licencia vence<input type="date" name="licExp" value="${esc(d.licExp)}"></label><label style="flex:1">Certificado médico vence<input type="date" name="medExp" value="${esc(d.medExp)}"></label></div>
  <div class="row"><label style="flex:1">Fecha de contratación<input type="date" name="hireDate" value="${esc(d.hireDate)}"></label><label style="flex:1">Último MVR anual<input type="date" name="mvrDate" value="${esc(d.mvrDate)}"></label></div>
  <div class="row"><label style="flex:1">Última revisión anual<input type="date" name="reviewDate" value="${esc(d.reviewDate)}"></label><label style="flex:1">Última consulta Clearinghouse<input type="date" name="chqDate" value="${esc(d.chqDate)}"></label></div>
  <label>Notas (sin datos médicos ni números personales)<textarea name="notes" rows="2">${esc(d.notes)}</textarea></label>
  <p class="small" id="drvMsg" style="color:var(--warn)"></p><button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = d;
}
function drvFile(d) {
  const groups = [...new Set(drvItems(d).map(i => i.when))];
  openSheet(`${sheetHead("Expediente: " + d.name)}<form data-form="drvitems" data-id="${d.id}" class="mv" style="gap:10px"><p class="small muted">Marca cada documento cuando esté en el expediente físico o digital. Anota la fecha y dónde está.</p>
  ${groups.map(g => `<h3 class="grp">${esc(g)}</h3>` + drvItems(d).filter(i => i.when === g).map(i => { const v = (d.items || {})[i.id] || {}; return `<div class="card" style="margin:0"><label class="row" style="color:var(--ink);align-items:flex-start"><input type="checkbox" name="c_${i.id}" ${v.done ? "checked" : ""}> <span>${esc(i.t)}<br><span class="small muted">${esc(i.ref)}</span></span></label><div class="row"><input type="date" name="d_${i.id}" value="${esc(v.date || "")}" aria-label="Fecha" style="flex:1"><input name="n_${i.id}" value="${esc(v.note || "")}" placeholder="Dónde está" aria-label="Dónde está" style="flex:2"></div></div>`; }).join("")).join("")}
  <button class="btn" type="submit">Guardar expediente</button></form>`);
}
function drvReport() {
  const td = today();
  openSheet(`${sheetHead("Conductores", '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Superior Herbs · Expedientes de conductores</h2><p class="small">Fecha: ${esc(fmtLong(td))}</p>${drivers().filter(d => d.status !== "Inactivo").map(d => `<h3>${esc(d.name)} · ${esc(d.status)}${d.cdl ? " · CDL" : ""}</h3><p class="small">${driverDues(d).map(([l, x]) => `${esc(l)}: ${esc(fmtY(x))}${x < td ? " (VENCIDO)" : ""}`).join(" · ") || "Sin fechas registradas"}</p><table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th align="left">Documento</th><th align="left">Estado</th><th align="left">Fecha</th><th align="left">Dónde está</th></tr>${drvItems(d).map(i => { const v = (d.items || {})[i.id] || {}; return `<tr style="border-top:1px solid #ccc"><td>${esc(i.t)} <span style="color:#666">(${esc(i.ref)})</span></td><td>${v.done ? "En expediente" : "PENDIENTE"}</td><td>${esc(v.date ? fmtY(v.date) : "")}</td><td>${esc(v.note || "")}</td></tr>`; }).join("")}</table>`).join("")}</div>`);
}

/* ---------- trazabilidad por lote ---------- */
const lotIns = () => all("lotin").sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
const lotOuts = () => all("lotout").sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
const uniq = xs => [...new Set(xs.filter(Boolean))].sort();
function newTlc(date) { const d = (date || today()).replace(/-/g, "").slice(2); const n = all("lotin").filter(x => (x.tlc || "").startsWith("SH-" + d)).length + 1; return `SH-${d}-${String(n).padStart(2, "0")}`; }
VIEWS.lotes = () => {
  const tab = sub.lt || "rec";
  const tabs = [["rec", "Recepción"], ["desp", "Despacho"], ["rastrear", "Rastrear y simulacro"]].map(([k, l]) => `<button data-act="ltab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join("");
  let body;
  if (tab === "rec") { const xs = lotIns(); body = `<div class="row"><button class="btn sm" data-act="lotInNew">Registrar recepción</button>${xs.length ? '<button class="btn sm alt" data-act="lotCsv">Hoja para la FDA (CSV)</button>' : ""}</div>` + (xs.length ? `<div class="card">${xs.slice(0, 40).map(x => `<div class="item"><div class="body"><button class="t" data-act="lotInEdit" data-id="${x.id}">${esc(x.product)} · ${esc(x.qty)} ${esc(x.unit)}</button><div class="tags"><span class="tag">${esc(x.tlc)}</span><span>${esc(fmtY(x.date))}</span><span>${esc(x.source)}</span>${x.tempC !== "" && x.tempC != null ? `<span>${fmtT(x.tempC)}</span>` : ""}${x.ok === false ? '<span class="pill r">Rechazado o con observaciones</span>' : ""}</div></div></div>`).join("")}</div>` : '<div class="empty">Aún no hay recepciones.</div>'); }
  else if (tab === "desp") { const xs = lotOuts(); body = `<div class="row"><button class="btn sm" data-act="lotOutNew">Registrar despacho</button>${xs.length ? '<button class="btn sm alt" data-act="lotCsv">Hoja para la FDA (CSV)</button>' : ""}</div>` + (xs.length ? `<div class="card">${xs.slice(0, 40).map(x => `<div class="item"><div class="body"><button class="t" data-act="lotOutEdit" data-id="${x.id}">${esc(x.product)} · ${esc(x.qty)} ${esc(x.unit)} → ${esc(x.customer)}</button><div class="tags"><span class="tag">${esc(x.tlc)}</span><span>${esc(fmtY(x.date))}</span>${x.truck ? `<span>${esc(x.truck)}</span>` : ""}${x.doc ? `<span>${esc(x.docType)} ${esc(x.doc)}</span>` : ""}</div></div></div>`).join("")}</div>` : '<div class="empty">Aún no hay despachos.</div>'); }
  else { const q = sub.lq || ""; const recs = all("recall").sort((a, b) => b.date.localeCompare(a.date));
    body = `<div class="card"><label>Código de lote o producto<input id="lotQ" list="tlcList" value="${esc(q)}" placeholder="Ej.: SH-261218-01 o cilantro"></label><datalist id="tlcList">${uniq(lotIns().map(x => x.tlc)).map(x => `<option value="${esc(x)}">`).join("")}</datalist>
    <div class="row"><button class="btn sm" data-act="lotFind">Rastrear</button>${sub.mock ? `<button class="btn sm warn" data-act="mockEnd">Terminar simulacro</button><span class="small">Simulacro en curso desde ${esc(new Date(sub.mock).toLocaleTimeString("es-US", { hour: "2-digit", minute: "2-digit" }))}</span>` : '<button class="btn sm alt" data-act="mockStart">Iniciar simulacro de retiro</button>'}</div></div>
    <div id="lotRes">${q ? lotTrace(q) : '<p class="small muted">Escribe un código de lote para ver de quién llegó y a qué clientes salió. Para un simulacro, toca “Iniciar simulacro”, rastrea el lote y luego “Terminar”: la app guarda cuánto tardaste y qué porcentaje ubicaste.</p>'}</div>
    ${recs.length ? section("Simulacros hechos", recs.map(r => `<div class="item"><div class="body"><b>${esc(r.lot)}</b><div class="tags"><span>${esc(fmtY(r.date))}</span><span>${r.minutes} min</span><span class="pill ${r.pct >= 100 ? "g" : "y"}">${r.pct}% ubicado</span></div>${r.notes ? `<div class="small">${esc(r.notes)}</div>` : ""}</div></div>`).join(""), "") : ""}`; }
  return `<h2>Trazabilidad por lote</h2><div class="tabs">${tabs}</div>${body}<div class="card"><p class="muted small">${esc(TR.lotNote)}</p></div>`;
};
function lotMatch(q) { const n = norm(q).trim(); const ins = lotIns().filter(x => norm(x.tlc) === n); if (ins.length) return { ins, outs: lotOuts().filter(x => norm(x.tlc) === n), exact: true }; const ins2 = lotIns().filter(x => norm(x.product).includes(n) || norm(x.tlc).includes(n)); const tl = new Set(ins2.map(x => x.tlc)); return { ins: ins2, outs: lotOuts().filter(x => tl.has(x.tlc) || norm(x.product).includes(n)), exact: false }; }
function lotTrace(q) {
  const { ins, outs } = lotMatch(q); if (!ins.length && !outs.length) return '<div class="empty">No encontré ese lote.</div>';
  const sum = (xs, u) => xs.filter(x => x.unit === u).reduce((a, x) => a + (Number(x.qty) || 0), 0); const units = uniq(ins.map(x => x.unit));
  return `<h2>De dónde llegó</h2><div class="card">${ins.map(x => `<div class="item"><div class="body"><b>${esc(x.tlc)} · ${esc(x.product)}</b><div class="small">${esc(fmtY(x.date))} · ${esc(x.qty)} ${esc(x.unit)} · de ${esc(x.source)}${x.sourceLoc ? " (" + esc(x.sourceLoc) + ")" : ""} · ${esc(x.docType)} ${esc(x.doc || "")}</div></div></div>`).join("") || '<div class="empty">Sin recepción registrada.</div>'}</div>
  <h2>A quién salió</h2><div class="card">${outs.map(x => `<div class="item"><div class="body"><b>${esc(x.customer)}</b>${x.customerLoc ? ` <span class="small muted">${esc(x.customerLoc)}</span>` : ""}<div class="small">${esc(fmtY(x.date))} · ${esc(x.qty)} ${esc(x.unit)} · ${esc(x.tlc)} · ${esc(x.docType)} ${esc(x.doc || "")}${x.truck ? " · " + esc(x.truck) : ""}</div></div></div>`).join("") || '<div class="empty">Sin despachos registrados.</div>'}</div>
  <div class="card">${units.map(u => { const a = sum(ins, u), b = sum(outs, u); return `<p>Recibido: <b>${r1(a)} ${esc(u)}</b> · Despachado: <b>${r1(b)} ${esc(u)}</b>${a ? ` · ${Math.round(b * 100 / a)}% despachado; el resto debería estar en inventario o como merma` : ""}</p>`; }).join("")}<p class="small muted">Clientes a contactar si fuera un retiro real: ${uniq(outs.map(x => x.customer)).map(esc).join(", ") || "ninguno"}. La app no contacta a nadie.</p></div>`;
}
function lotInForm(x) {
  x = x || { id: uid("li"), kind: "lotin", date: today(), product: "", qty: "", unit: "cajas", source: "", sourceLoc: "", tlc: "", tlcSource: "", docType: TR.docTypes[0], doc: "", tempC: "", ok: true, notes: "", loc: "Superior Herbs, Doral FL" };
  openSheet(`${sheetHead("Recepción de producto")}<form data-form="lotin" data-id="${x.id}" class="mv" style="gap:10px">
  <div class="row"><label style="flex:1">Fecha<input type="date" name="date" value="${esc(x.date)}"></label><label style="flex:2">Producto<input name="product" list="prodList" value="${esc(x.product)}" required></label></div>
  <datalist id="prodList">${C.PRODUCTS.map(p => `<option value="${esc(p.name)}">`).join("")}</datalist>
  <div class="row"><label style="flex:1">Cantidad<input name="qty" type="number" step="0.01" inputmode="decimal" value="${esc(x.qty)}" required></label><label style="flex:1">Unidad<select name="unit">${TR.units.map(u => `<option ${u === x.unit ? "selected" : ""}>${u}</option>`).join("")}</select></label></div>
  <label>Proveedor (de quién lo recibimos)<input name="source" list="srcList" value="${esc(x.source)}" required></label><datalist id="srcList">${uniq(lotIns().map(y => y.source)).map(s => `<option value="${esc(s)}">`).join("")}</datalist>
  <label>Ubicación del proveedor (ciudad, país o dirección)<input name="sourceLoc" value="${esc(x.sourceLoc)}"></label>
  <label>Código de lote del proveedor<input name="tlc" value="${esc(x.tlc)}" placeholder="Déjalo vacío si no trae: la app asigna uno"></label>
  <label>Quién asignó el código (empacador o finca)<input name="tlcSource" value="${esc(x.tlcSource)}" placeholder="Nombre y ubicación"></label>
  <div class="row"><label style="flex:1">Documento<select name="docType">${TR.docTypes.map(s => `<option ${s === x.docType ? "selected" : ""}>${s}</option>`).join("")}</select></label><label style="flex:1">Número<input name="doc" value="${esc(x.doc)}"></label></div>
  <div class="row"><label style="flex:2">Temperatura al recibir<input name="temp" type="number" step="0.1" inputmode="decimal" value="${x.tempC === "" ? "" : r1(cToF(x.tempC))}"></label><label style="flex:1">Unidad<select name="tunit"><option value="F">°F</option><option value="C">°C</option></select></label></div>
  <label class="row" style="color:var(--ink)"><input type="checkbox" name="ok" ${x.ok !== false ? "checked" : ""}> Aceptado en la inspección de recepción</label>
  <label>Notas<textarea name="notes" rows="2">${esc(x.notes)}</textarea></label><button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = x;
}
function lotOutForm(x) {
  x = x || { id: uid("lo"), kind: "lotout", date: today(), product: "", qty: "", unit: "cajas", tlc: "", tlcSource: "", customer: "", customerLoc: "", docType: TR.docTypes[0], doc: "", truck: "", driver: "", tempC: "", notes: "", loc: "Superior Herbs, Doral FL" };
  openSheet(`${sheetHead("Despacho de producto")}<form data-form="lotout" data-id="${x.id}" class="mv" style="gap:10px">
  <label>Código de lote<input name="tlc" list="tlcList2" value="${esc(x.tlc)}" required data-act="tlcPick"></label><datalist id="tlcList2">${lotIns().slice(0, 200).map(y => `<option value="${esc(y.tlc)}">${esc(y.product)} · ${esc(fmtY(y.date))}</option>`).join("")}</datalist>
  <div class="row"><label style="flex:1">Fecha<input type="date" name="date" value="${esc(x.date)}"></label><label style="flex:2">Producto<input name="product" list="prodList" value="${esc(x.product)}" required></label></div>
  <datalist id="prodList">${C.PRODUCTS.map(p => `<option value="${esc(p.name)}">`).join("")}</datalist>
  <div class="row"><label style="flex:1">Cantidad<input name="qty" type="number" step="0.01" inputmode="decimal" value="${esc(x.qty)}" required></label><label style="flex:1">Unidad<select name="unit">${TR.units.map(u => `<option ${u === x.unit ? "selected" : ""}>${u}</option>`).join("")}</select></label></div>
  <label>Cliente (a quién se envía)<input name="customer" list="custList" value="${esc(x.customer)}" required></label><datalist id="custList">${uniq(lotOuts().map(y => y.customer)).map(s => `<option value="${esc(s)}">`).join("")}</datalist>
  <label>Dirección de entrega<input name="customerLoc" value="${esc(x.customerLoc)}"></label>
  <div class="row"><label style="flex:1">Documento<select name="docType">${TR.docTypes.map(s => `<option ${s === x.docType ? "selected" : ""}>${s}</option>`).join("")}</select></label><label style="flex:1">Número<input name="doc" value="${esc(x.doc)}"></label></div>
  <div class="row"><label style="flex:1">Camión<select name="truck"><option value="">—</option>${trucks().map(t => `<option ${t.unit === x.truck ? "selected" : ""}>${esc(t.unit)}</option>`).join("")}</select></label><label style="flex:1">Conductor<input name="driver" list="drvList2" value="${esc(x.driver)}"></label></div><datalist id="drvList2">${drivers().map(d => `<option value="${esc(d.name)}">`).join("")}</datalist>
  <div class="row"><label style="flex:2">Temperatura al cargar<input name="temp" type="number" step="0.1" inputmode="decimal" value="${x.tempC === "" ? "" : r1(cToF(x.tempC))}"></label><label style="flex:1">Unidad<select name="tunit"><option value="F">°F</option><option value="C">°C</option></select></label></div>
  <label>Notas<textarea name="notes" rows="2">${esc(x.notes)}</textarea></label><button class="btn" type="submit">Guardar</button></form>`);
  $("#sheetBody form")._draft = x;
}
function lotCsv() {
  const esc2 = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const head = ["Evento", "Fecha", "Código de lote (TLC)", "Producto", "Cantidad", "Unidad", "Origen inmediato o destino inmediato", "Ubicación origen/destino", "Ubicación de Superior", "Fuente del código de lote", "Tipo de documento", "Número de documento"];
  const rows = [...lotIns().map(x => ["Recepción", x.date, x.tlc, x.product, x.qty, x.unit, x.source, x.sourceLoc, x.loc, x.tlcSource, x.docType, x.doc]), ...lotOuts().map(x => ["Despacho", x.date, x.tlc, x.product, x.qty, x.unit, x.customer, x.customerLoc, x.loc, x.tlcSource, x.docType, x.doc])].sort((a, b) => a[1].localeCompare(b[1]));
  download(`superior-herbs-trazabilidad-${today()}.csv`, "\ufeff" + [head, ...rows].map(r => r.map(esc2).join(",")).join("\n"), "text/csv;charset=utf-8");
}

/* ---------- KPI: períodos, cálculo automático, gráficos e informes ---------- */
const PT = { W: "Semanal", M: "Mensual", Q: "Trimestral" };
function periodRange(type, off = 0) {
  const t0 = parseD(today());
  if (type === "W") { const d = new Date(t0); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd + 7 * off); const from = isoD(d), to = addDays(from, 6); return { from, to, key: "S " + from, short: d.toLocaleDateString("es-US", { day: "numeric", month: "short" }), label: "Semana del " + fmtY(from) }; }
  if (type === "M") { const d = new Date(t0.getFullYear(), t0.getMonth() + off, 1); const e = new Date(d.getFullYear(), d.getMonth() + 1, 0); return { from: isoD(d), to: isoD(e), key: isoD(d).slice(0, 7), short: d.toLocaleDateString("es-US", { month: "short" }), label: d.toLocaleDateString("es-US", { month: "long", year: "numeric" }) }; }
  const q = Math.floor(t0.getMonth() / 3) + off; const y = t0.getFullYear() + Math.floor(q / 4); const qq = ((q % 4) + 4) % 4; const d = new Date(y, qq * 3, 1), e = new Date(y, qq * 3 + 3, 0);
  return { from: isoD(d), to: isoD(e), key: `${y}-T${qq + 1}`, short: `T${qq + 1}`, label: `Trimestre ${qq + 1} de ${y}` };
}
const inR = (d, r) => d && d >= r.from && d <= r.to;
const pct = (a, b) => b ? Math.round(a * 1000 / b) / 10 : null;
const SNAPSHOT = new Set(["truckAvail", "drvFiles", "auditP", "auditO", "capVig", "apprOld"]);
const AUTO = {
  tasksOnTime: r => { const xs = all("task").filter(t => t.status === "Hecha" && inR(t.doneAt, r) && t.due); return pct(xs.filter(t => t.doneAt <= t.due).length, xs.length); },
  apprOld: () => all("approval").filter(a => a.status === "Pendiente" && a.createdAt && diffDays(today(), a.createdAt.slice(0, 10)) > 14).length,
  complaints: r => all("incident").filter(i => inR(i.date, r)).length,
  credits: r => Math.round(all("incident").filter(i => inR(i.date, r)).reduce((s, i) => s + incLoss(i), 0) * 100) / 100,
  rejRec: r => { const xs = all("lotin").filter(x => inR(x.date, r)); return pct(xs.filter(x => x.ok === false).length, xs.length); },
  tempIn: r => { const xs = all("temp").filter(x => inR(x.date, r)); return pct(xs.filter(x => !x.out).length, xs.length); },
  truckAvail: () => { const ts = trucks().filter(t => t.status !== "Vendido o retirado"); return pct(ts.filter(t => (t.status || "Activo") === "Activo").length, ts.length); },
  truckOk: r => { const xs = all("tinsp").filter(x => inR(x.date, r)); return pct(xs.filter(x => !x.defects).length, xs.length); },
  drvFiles: () => { const ds = drivers().filter(d => d.status === "Activo"); return pct(ds.filter(d => drvDone(d) === drvItems(d).length).length, ds.length); },
  inspScore: r => { const xs = all("insp").filter(x => inR(x.date, r)); return xs.length ? Math.round(xs.reduce((s, x) => s + x.score, 0) / xs.length * 10) / 10 : null; },
  auditP: () => { const p = auProgress(AU.lists.primus.modules.flatMap(m => m.items)); return p.total ? p.pct : null; },
  auditO: () => { const p = auProgress(AU.lists.osha.modules.flatMap(m => m.items)); return p.total ? p.pct : null; },
  recallMin: r => { const x = all("recall").filter(y => inR(y.date, r)).sort((a, b) => b.date.localeCompare(a.date))[0]; return x ? x.minutes : null; },
  recallPct: r => { const x = all("recall").filter(y => inR(y.date, r)).sort((a, b) => b.date.localeCompare(a.date))[0]; return x ? x.pct : null; },
  capVig: () => { const tr = all("training"); return pct(tr.filter(t => !t.expires || t.expires >= today()).length, tr.length); }
};
const ptOf = k => ({ Semanal: "W", Mensual: "M", Trimestral: "Q" })[k.period] || "M";
function kpiValue(k, r) {
  if (k.auto && AUTO[k.auto]) { if (SNAPSHOT.has(k.auto)) { if (r.to >= today()) return AUTO[k.auto](r); const v = (k.values || []).find(v => v.period === r.key); return v && v.value !== "" ? Number(v.value) : null; } return AUTO[k.auto](r); }
  const v = (k.values || []).find(v => v.period === r.key); return v && v.value !== "" && !isNaN(Number(v.value)) ? Number(v.value) : null;
}
function kpiSeries(k, type, n = 6) { const out = []; for (let i = n - 1; i >= 0; i--) { const r = periodRange(type, -i); out.push({ r, v: kpiValue(k, r) }); } return out; }
const fmtV = (v, u) => v == null ? "Sin datos" : `${Number.isInteger(v) ? v : r1(v)}${u === "%" ? "%" : " " + u}`;
function svgBars(series, unit) {
  const W = 300, H = 110, pl = 4, pr = 4, pt = 18, pb = 20, n = series.length, gap = 8, bw = (W - pl - pr - gap * (n - 1)) / n;
  const vals = series.map(s => s.v).filter(v => v != null); const max = Math.max(unit === "%" ? 100 : 0, ...vals, 1);
  const y = v => pt + (H - pt - pb) * (1 - v / max); const base = H - pb;
  const bars = series.map((s, i) => { const x = pl + i * (bw + gap); const last = i === n - 1; const lab = `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle" class="ax">${esc(s.r.short)}</text>`;
    if (s.v == null) return `<g><title>${esc(s.r.label)}: sin datos</title><line x1="${x + 2}" x2="${x + bw - 2}" y1="${base}" y2="${base}" class="nd"/>${lab}</g>`;
    const top = y(s.v), h = Math.max(base - top, 1), rr = Math.min(4, bw / 2, h);
    return `<g><title>${esc(s.r.label)}: ${esc(fmtV(s.v, unit))}</title><rect x="${x}" y="${pt - 18}" width="${bw}" height="${H - pt + 18}" fill="transparent"/><path d="M${x},${base}V${top + rr}q0,-${rr} ${rr},-${rr}h${bw - 2 * rr}q${rr},0 ${rr},${rr}V${base}Z" class="${last ? "bar cur" : "bar"}"/>${last ? `<text x="${x + bw / 2}" y="${top - 5}" text-anchor="middle" class="vl">${esc((Number.isInteger(s.v) ? String(s.v) : r1(s.v)) + (unit === "%" ? "%" : ""))}</text>` : ""}${lab}</g>`; }).join("");
  return `<svg class="kchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Últimos ${n} períodos"><line x1="0" x2="${W}" y1="${base}" y2="${base}" class="bl"/>${bars}</svg>`;
}
function trendTxt(k, cur, prev) { if (cur == null || prev == null) return ""; const d = cur - prev; if (Math.abs(d) < 0.05) return "igual"; const good = (d > 0) === (k.better !== "down"); return `${d > 0 ? "▲" : "▼"} ${r1(Math.abs(d))}${k.unit === "%" ? " pts" : ""} · ${good ? "mejor" : "peor"}`; }
function catKpi(c) { return { id: uid("k"), kind: "kpi", cat: c.key, area: c.area, name: c.name, formula: c.formula, unit: c.unit, source: c.source, period: c.period, owner: "", baseline: "", baselinePeriod: "", target: "", values: [], validated: false, auto: c.auto || "", better: c.better || "up" }; }
function snapshotKpis(type) { const r = periodRange(type, 0); all("kpi").filter(k => k.auto && SNAPSHOT.has(k.auto)).forEach(k => { const v = AUTO[k.auto](r); if (v == null) return; k.values ||= []; const ex = k.values.find(x => x.period === r.key); if (ex) { if (ex.value !== v) { ex.value = v; put(k); } } else { k.values.push({ period: r.key, value: v, note: "Automático" }); put(k); } }); }
function kpiSuggestions(type) {
  const r = periodRange(type, 0), S2 = [], ks = all("kpi"); const v = key => { const k = ks.find(x => x.auto === key); return k ? kpiValue(k, r) : (AUTO[key] ? AUTO[key](r) : null); };
  const t = v("tempIn"); if (t != null && t < 95) { const bad = readings().filter(x => x.out && inR(x.date, r)); const rooms2 = uniq(bad.map(x => (get(x.roomId) || {}).name)); S2.push(`Temperatura: ${t}% de lecturas en rango. Revisa ${rooms2.join(", ") || "las cámaras"}: puertas, cortinas, carga de la cámara y mantenimiento del equipo. Evalúa el producto afectado.`); }
  if (rooms().length && !readings().some(x => inR(x.date, r))) S2.push("No hay lecturas de temperatura en el período. Define quién las toma y a qué horas (procedimiento OP-02).");
  const ins = v("inspScore"); if (ins != null && ins < 90) S2.push(`Recorridos: ${ins}% de cumplimiento. Revisa las tareas “Corregir:” abiertas y repite el recorrido en las áreas con más fallas.`);
  if (!all("insp").some(x => inR(x.date, r))) S2.push("No se hizo ningún recorrido de inocuidad o seguridad en el período. Programa al menos uno por semana.");
  const tk = v("truckOk"); if (tk != null && tk < 100) S2.push(`Camiones: ${tk}% de inspecciones sin defectos. Confirma que cada defecto se reparó y quedó registrado en Mantenimiento antes del siguiente viaje.`);
  trucks().forEach(x => truckDues(x).forEach(([l, d]) => { if (d <= addDays(today(), 30)) S2.push(`Camión ${x.unit}: ${l.toLowerCase()} ${d < today() ? "vencido" : "vence el " + fmtY(d)}. Agéndalo.`); }));
  const df = v("drvFiles"); if (df != null && df < 100) S2.push(`Conductores: ${df}% de expedientes completos. Completa primero los documentos que se necesitan antes de manejar.`);
  const cv = v("capVig"); if (cv != null && cv < 100) S2.push(`Capacitaciones: ${cv}% vigentes. Programa las recertificaciones vencidas (por ejemplo, montacargas).`);
  const ap = v("auditP"); const info = auInfo(); if (ap != null && ap < 100) S2.push(`PrimusGFS: ${ap}% listo${info.date ? `, faltan ${diffDays(info.date, today())} días para la auditoría` : ", sin fecha de auditoría registrada"}. Prioriza los requisitos de los módulos 1 y 5 que siguen pendientes.`);
  if (!all("recall").length) S2.push("Aún no hay simulacros de retiro registrados. Haz uno con un lote reciente y mide cuánto tardas.");
  const rj = v("rejRec"); if (rj != null && rj > 5) S2.push(`Recepción: ${rj}% de recepciones con rechazo u observaciones. Revisa con Compras qué proveedores concentran los problemas.`);
  const cp = ks.find(x => x.auto === "complaints"); if (cp) { const a = kpiValue(cp, r), b = kpiValue(cp, periodRange(type, -1)); if (a != null && b != null && a > b) S2.push(`Reclamos: subieron de ${b} a ${a}. Busca la causa que más se repite en Reclamos y créditos.`); }
  const nod = ks.filter(k => !k.auto && kpiValue(k, r) == null); if (nod.length) S2.push(`${nod.length} indicador${nod.length > 1 ? "es" : ""} sin datos en el período (${nod.slice(0, 4).map(k => k.name).join(", ")}${nod.length > 4 ? "…" : ""}). Define quién los reporta y de qué fuente.`);
  const nv = ks.filter(k => !k.validated); if (nv.length) S2.push(`${nv.length} indicador${nv.length > 1 ? "es" : ""} sin fórmula validada con los socios. Valídalos antes de usarlos para decidir.`);
  const nt = ks.filter(k => k.target === "" || k.target == null); if (nt.length && ks.length) S2.push(`${nt.length} indicador${nt.length > 1 ? "es" : ""} sin meta. Propón metas y regístralas cuando los socios las aprueben.`);
  return S2;
}
VIEWS.indicadores = () => {
  const tab = sub.kt || "tablero", type = sub.kp || "W"; const ks = all("kpi");
  const tabs = [["tablero", "Tablero"], ["catalogo", "Catálogo por departamento"]].map(([k, l]) => `<button data-act="kttab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join("");
  let body;
  if (tab === "catalogo") { const have = new Set(ks.map(k => k.cat).filter(Boolean)); const left = C.KPI_CATALOG.filter(c => !have.has(c.key)).length;
    body = `<div class="card"><p class="small muted">Indicadores típicos de una empresa de hierbas frescas, por departamento. Los marcados “Se calcula solo” usan datos que ya registras en MeyGM. Las metas quedan por definir con los socios.</p>${left ? `<button class="btn sm" data-act="kpiAddAll">Agregar los ${left} que faltan</button>` : '<span class="pill g">Ya tienes todo el catálogo</span>'}</div>` +
    C.AREAS.map(a => { const cs = C.KPI_CATALOG.filter(c => c.area === a); const lf = cs.filter(c => !have.has(c.key)).length; return `<h2>${esc(a)}</h2><div class="card">${cs.map(c => `<div class="item"><div class="body"><b>${esc(c.name)}</b>${c.auto ? ' <span class="pill g">Se calcula solo</span>' : ""}<div class="small muted">${esc(c.formula)} · ${esc(c.period)} · Fuente: ${esc(c.source)}</div></div>${have.has(c.key) ? '<span class="pill">Agregado</span>' : `<button class="btn sm alt" data-act="kpiAdd" data-k="${c.key}">Agregar</button>`}</div>`).join("")}${lf > 1 ? `<button class="btn sm alt" data-act="kpiAddArea" data-area="${esc(a)}">Agregar los ${lf} de esta área</button>` : ""}</div>`; }).join(""); }
  else { const ptabs = Object.entries(PT).map(([k, l]) => `<button data-act="kptab" data-k="${k}" aria-pressed="${type === k}">${l}</button>`).join(""); const r = periodRange(type, 0), rp = periodRange(type, -1);
    const areas = [...C.AREAS, ""].filter(a => ks.some(k => (k.area || "") === a));
    body = ks.length ? `<div class="tabs">${ptabs}</div><p class="small muted">${esc(r.label)}, comparado con el período anterior. Toca un indicador para registrar valores, meta o responsable.</p>` + areas.map(a => { const inA = ks.filter(k => (k.area || "") === a).map(k => ({ k, se: kpiSeries(k, type) })); const withD = inA.filter(x => x.se.some(s2 => s2.v != null)), noD = inA.filter(x => !x.se.some(s2 => s2.v != null)); return `<h2>${esc(a || "Sin departamento")}</h2>` + withD.map(({ k, se }) => { const cur = se[se.length - 1].v, prev = se[se.length - 2].v;
      return `<button class="card kcard" data-act="editKpi" data-id="${k.id}"><div class="row between"><b>${esc(k.name)}</b>${k.auto ? '<span class="pill g">Automático</span>' : k.validated ? '<span class="pill g">Validado</span>' : '<span class="pill y">Por validar</span>'}</div>
      <div class="row between"><span class="kpi">${esc(fmtV(cur, k.unit))}</span><span class="small">${esc(trendTxt(k, cur, prev))}</span></div>${k.target !== "" && k.target != null ? `<div class="small muted">Meta: ${esc(k.target)}</div>` : ""}${svgBars(se, k.unit)}</button>`; }).join("") + (noD.length ? `<div class="card"><p class="small muted" style="margin:0 0 6px">Sin datos todavía (tócalos para registrar valores):</p>${noD.map(({ k }) => `<button class="linkbtn" data-act="editKpi" data-id="${k.id}">${esc(k.name)}</button>`).join(" · ")}</div>` : ""); }).join("")
      : `<div class="card"><p>Aún no tienes indicadores. Empieza con el catálogo por departamento.</p><button class="btn sm" data-act="kttab" data-k="catalogo">Ver catálogo</button> <button class="btn sm alt" data-act="kpiAddAll">Agregar todo el catálogo</button></div>`; }
  return `<div class="row between"><h2>Indicadores</h2><div class="row"><button class="btn sm" data-act="go" data-view="informes">Informes</button><button class="btn sm alt" data-act="newKpi">Nuevo</button></div></div><div class="tabs">${tabs}</div>${body}`;
};
function kpiReport(type) {
  snapshotKpis(type); const r = periodRange(type, 0), ks = all("kpi"); sub.kr = type;
  const rows = ks.map(k => { const se = kpiSeries(k, type); return { k, se, cur: se[se.length - 1].v, prev: se[se.length - 2].v }; });
  const better = rows.filter(x => /mejor/.test(trendTxt(x.k, x.cur, x.prev))).length, worse = rows.filter(x => /peor/.test(trendTxt(x.k, x.cur, x.prev))).length, nod = rows.filter(x => x.cur == null).length;
  const sug = kpiSuggestions(type); const areas = [...C.AREAS, ""].filter(a => rows.some(x => (x.k.area || "") === a));
  const ai = (S.settings.kpiAi || {})[r.key + type];
  openSheet(`${sheetHead("Informe " + PT[type].toLowerCase(), `<button class="btn sm" data-act="printReport">Imprimir o PDF</button><button class="btn sm alt" data-act="kpiAi" data-k="${type}" ${sync.on ? "" : "disabled title=\"Entra con tu cuenta para usar la IA\""}>${ai ? "Rehacer análisis IA" : "Análisis escrito por la IA"}</button>`)}
  <div class="report" id="reportBox"><h2>Superior Herbs · Informe ${PT[type].toLowerCase()} de indicadores</h2><p class="small">${esc(r.label)} (del ${esc(fmtY(r.from))} al ${esc(fmtY(r.to))}) · Preparado por: General Manager · ${esc(fmtLong(today()))}</p>
  ${ks.length ? `<p><b>Resumen:</b> ${ks.length} indicadores. ${better} mejoraron, ${worse} empeoraron y ${nod} no tienen datos en el período.</p>` : "<p>Aún no hay indicadores registrados. Agrégalos desde Indicadores › Catálogo.</p>"}
  ${ai ? `<h3>Análisis</h3><div class="aitext">${esc(ai.text)}</div><p class="small" style="color:#666">Redactado por la IA el ${esc(fmtY(ai.date))} con los datos de este informe. Revísalo antes de compartirlo.</p>` : ""}
  <h3>Sugerencias</h3>${sug.length ? `<ol>${sug.map(s2 => `<li>${esc(s2)}</li>`).join("")}</ol>` : "<p>Sin sugerencias para este período.</p>"}<p class="small" style="color:#666">Generadas por reglas de la app a partir de tus registros. Son propuestas: las decisiones las toman quienes corresponda.</p>
  ${areas.map(a => { const ra = rows.filter(x => (x.k.area || "") === a), wd = ra.filter(x => x.se.some(s2 => s2.v != null)), nd = ra.filter(x => !x.se.some(s2 => s2.v != null)); return `<h3>${esc(a || "Sin departamento")}</h3>${wd.length ? `<div class="kgrid">${wd.map(x => `<div class="kbox"><b>${esc(x.k.name)}</b><div class="small">${esc(fmtV(x.cur, x.k.unit))}${x.prev != null ? ` · anterior ${esc(fmtV(x.prev, x.k.unit))}` : ""}${trendTxt(x.k, x.cur, x.prev) ? ` · ${esc(trendTxt(x.k, x.cur, x.prev))}` : ""}${x.k.target ? ` · meta ${esc(x.k.target)}` : ""}</div>${svgBars(x.se, x.k.unit)}</div>`).join("")}</div>` : ""}${nd.length ? `<p class="small">Sin datos todavía: ${nd.map(x => esc(x.k.name)).join(", ")}.</p>` : ""}`; }).join("")}
  ${rows.some(x => x.se.some(s2 => s2.v != null)) ? `<h3>Tabla de valores</h3><table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th align="left">Indicador</th>${rows.find(x => x.se.some(s2 => s2.v != null)).se.map(s2 => `<th align="right">${esc(s2.r.short)}</th>`).join("")}</tr>${rows.filter(x => x.se.some(s2 => s2.v != null)).map(x => `<tr style="border-top:1px solid #ccc"><td>${esc(x.k.name)} (${esc(x.k.unit)})</td>${x.se.map(s2 => `<td align="right">${s2.v == null ? "—" : esc(Number.isInteger(s2.v) ? String(s2.v) : r1(s2.v))}</td>`).join("")}</tr>`).join("")}</table>` : ""}
  <p class="small" style="color:#666">“Sin datos” significa que no hay registros para ese período; no es cero. La app no envía este informe: tú decides si lo imprimes, guardas en PDF o compartes.</p></div><p class="small" id="kaiMsg"></p>`);
}
async function kpiAi(type) {
  const r = periodRange(type, 0); const m = $("#kaiMsg"); if (m) m.textContent = "La IA está escribiendo el análisis… (unos segundos)";
  const box = $("#reportBox"); const txt = box ? box.innerText.slice(0, 12000) : "";
  try {
    const { data, error } = await sync.client.functions.invoke("assistant", { body: { web: false, context: aiContext(), messages: [{ role: "user", content: `Escribe el análisis del informe ${PT[type].toLowerCase()} de indicadores de Superior Herbs (${r.label}) para presentarlo a los socios. Usa solo los datos de abajo, no inventes cifras. Estructura: 1) Lo más importante en 3 a 5 líneas, 2) Qué mejoró y qué empeoró, 3) Riesgos, 4) Recomendaciones concretas para el próximo período con responsable sugerido, 5) Datos que faltan. Separa hechos de hipótesis. No incluyas líneas PROPUESTA_TAREA. Texto plano, sin markdown.\n\n${txt}` }] } });
    let out = data; if (error) { try { out = await error.context.json(); } catch (e) { out = null; } }
    if (!out || !out.text) { if (m) m.textContent = (out && out.message) || "No se pudo obtener el análisis."; return; }
    S.settings.kpiAi ||= {}; S.settings.kpiAi[r.key + type] = { text: out.text.replace(/^\s*PROPUESTA_TAREA:.*$/gm, "").replace(/[*#]+/g, "").trim(), date: today() }; persist(); kpiReport(type);
  } catch (e) { if (m) m.textContent = "Sin conexión. Intenta de nuevo."; }
}

/* ---------- biblioteca: cargos y manual ---------- */
const sopText = x => `${x.code} · ${x.title}\nÁrea: ${x.area}\nResponsable: ${x.owner}\nEstado: BORRADOR DE REFERENCIA, adaptar a Superior y validar con calidad y el responsable del área. Cambios técnicos de inocuidad requieren aprobación.\n\n1. Objetivo\n${x.objective}\n\n2. Alcance\nAplica a: (definir productos, áreas y turnos)\n\n3. Procedimiento\n${x.steps.map((s2, i) => `${i + 1}. ${s2}`).join("\n")}\n\n4. Límites y criterios\n${x.limits}\n\n5. Registros\n${x.records.map(r => "- " + r).join("\n")}\n\n6. Acciones correctivas\n${x.corrective}\n\n7. Revisión\nElaboró: ____  Revisó: ____  Aprobó: ____  Fecha: ____  Versión: 1`;
const roleText = r => `Descripción de cargo: ${r.name}\nÁrea: ${r.area}\nReporta a: ${r.reportsTo}\n\nPropósito del puesto\n${r.purpose}\n\nFunciones principales\n${r.duties.map(d => "- " + d).join("\n")}\n\nIndicadores de desempeño\n${r.kpis.map(d => "- " + d).join("\n")}\n\nRequisitos y competencias\n${r.reqs.map(d => "- " + d).join("\n")}\n\nProcedimientos que aplica o supervisa\n${r.sops.map(id => { const x = LIB.SOPS.find(s2 => s2.id === id); return x ? `- ${x.code} ${x.title}` : ""; }).filter(Boolean).join("\n")}\n\nEstado: BORRADOR DE REFERENCIA. Adaptar a Superior, validar con la persona y el área; crear o cambiar puestos requiere aprobación de los socios.`;
VIEWS.biblioteca = () => {
  const tab = sub.bt || "cargos";
  const tabs = [["cargos", "Cargos y funciones"], ["manual", "Manual de procedimientos"]].map(([k, l]) => `<button data-act="btab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join("");
  let body;
  if (tab === "cargos") {
    body = C.AREAS.map(a => { const rs = LIB.ROLES.filter(r => r.area === a); return rs.length ? `<h2>${esc(a)}</h2>` + rs.map(r => `<details class="card prod"><summary><b>${esc(r.name)}</b><span class="small muted">Reporta a: ${esc(r.reportsTo)}</span></summary>
      <p><i>${esc(r.purpose)}</i></p><b>Funciones</b><ul class="list-plain">${r.duties.map(d => `<li>${esc(d)}</li>`).join("")}</ul>
      <b>Indicadores</b><p class="small">${esc(r.kpis.join(" · "))}</p><b>Requisitos</b><p class="small">${esc(r.reqs.join(" · "))}</p>
      <b>Procedimientos</b><p class="small">${r.sops.map(id => { const x = LIB.SOPS.find(s2 => s2.id === id); return x ? `<button class="linkbtn" data-act="btab" data-k="manual" data-open="${x.id}">${esc(x.code + " " + x.title)}</button>` : ""; }).join(" · ")}</p>
      <div class="row"><button class="btn sm alt" data-act="roleDoc" data-rid="${r.id}">Crear descripción de cargo</button><button class="btn sm alt" data-act="roleProp" data-rid="${r.id}">Añadir a la estructura propuesta</button></div></details>`).join("") : ""; }).join("");
  } else {
    body = `<div class="card"><div class="row"><button class="btn sm" data-act="manualDoc">Crear el manual completo en Documentos</button><button class="btn sm alt" data-act="manualPrint">Imprimir o PDF</button></div></div>` + LIB.SOPS.map(x => `<details class="card prod" data-sop="${x.id}" ${sub.sopOpen === x.id ? "open" : ""}><summary><b>${esc(x.code)} · ${esc(x.title)}</b><span class="small muted">${esc(x.area)} · Responsable: ${esc(x.owner)}</span></summary>
      <p><b>Objetivo:</b> ${esc(x.objective)}</p><b>Procedimiento</b><ol>${x.steps.map(s2 => `<li>${esc(s2)}</li>`).join("")}</ol>
      <p><b>Límites y criterios:</b> ${esc(x.limits)}</p><b>Registros</b><ul class="list-plain">${x.records.map(r => `<li>${esc(r)}</li>`).join("")}</ul><p><b>Acciones correctivas:</b> ${esc(x.corrective)}</p>
      <div class="row"><button class="btn sm alt" data-act="sopDoc" data-sid="${x.id}">Copiar a mis documentos para adaptar</button></div></details>`).join("");
  }
  return `<h2>Cargos y manual de procedimientos</h2><div class="card"><p class="muted small">Referencias de práctica común en empresas que importan, empacan y distribuyen hierbas frescas. Son borradores: se adaptan a Superior, se validan con cada responsable y con calidad. Crear o cambiar puestos y los cambios técnicos de inocuidad los aprueban los socios.</p></div><div class="tabs">${tabs}</div>${body}`;
};

/* ---------- asistente (IA) ---------- */
const chatLog = () => (S.settings.chat ||= []);
VIEWS.asistente = () => {
  const msgs = chatLog();
  const body = msgs.map((m, i) => {
    if (m.role === "user") return `<div class="msg me">${esc(m.content)}</div>`;
    const props = [];
    const txt = m.content.split("\n").filter(l => { const mm = l.match(/^\s*PROPUESTA_TAREA:\s*(.+?)\s*(?:\|\s*(.+))?$/); if (mm) { props.push({ title: mm[1], area: C.AREAS.includes((mm[2] || "").trim()) ? mm[2].trim() : "" }); return false; } return true; }).join("\n").trim();
    return `<div class="msg ai">${esc(txt)}${props.map((p, j) => `<div class="prop"><span>${esc(p.title)}${p.area ? ` · <span class="muted">${esc(p.area)}</span>` : ""}</span>${(m.added || []).includes(j) ? '<span class="pill g">Añadida</span>' : `<button class="btn sm alt" data-act="aiAdd" data-i="${i}" data-j="${j}" data-title="${esc(p.title)}" data-area="${esc(p.area)}">Añadir como tarea</button>`}</div>`).join("")}<div class="prop"><span class="muted small">¿Te sirve este texto?</span>${m.savedDoc ? '<span class="pill g">Guardado en Documentos</span>' : `<button class="btn sm alt" data-act="aiDoc" data-i="${i}">Guardar como documento</button>`}</div></div>`;
  }).join("");
  const off = !sync.on;
  return `<div class="row between"><h2>Asistente</h2>${msgs.length ? '<button class="btn sm alt" data-act="aiClear">Borrar conversación</button>' : ""}</div>
  <div class="card"><p class="muted small">Usa Claude Haiku 5.5 y conoce la base de productos de la app. Recibe tus tareas abiertas, decisiones pendientes y riesgos no privados para darte contexto; nunca tus notas privadas. Solo propone: no guarda, no envía y no da nada por aprobado.</p>
  ${off ? '<p><b>Para usarlo, entra con tu cuenta en Más › Datos.</b></p><button class="btn sm" data-act="go" data-view="datos">Ir a Datos</button>' : ""}</div>
  <div class="chat">${body || '<div class="empty">Ejemplos: “¿Qué debería priorizar esta semana?”, “Hazme un borrador de procedimiento de recepción de producto”, “Prepárame preguntas para la reunión de mermas”.</div>'}</div>
  <form data-form="ai" class="mv" style="gap:8px"><textarea name="q" rows="3" placeholder="Escribe tu pregunta" aria-label="Pregunta" required ${off ? "disabled" : ""}></textarea><label class="row small" style="color:var(--ink)"><input type="checkbox" name="web" ${off ? "disabled" : ""}> Buscar en internet (unos centavos más; cita las fuentes)</label><button class="btn" type="submit" ${off ? "disabled" : ""}>Preguntar</button><p class="small muted" id="aiMsg"></p></form>`;
};
function aiContext() {
  const td = today();
  const tasks = all("task").filter(isOpen).sort((a, b) => (a.due || "9").localeCompare(b.due || "9")).slice(0, 40);
  const L = [`Hoy: ${td}. Inicio como General Manager: ${start() || "sin fijar"}${dayNumber() >= 1 ? ` (día ${dayNumber()}, semana ${currentWeek()}, fase ${currentPhase()})` : ""}.`, "Tareas abiertas:"];
  tasks.forEach(t => L.push(`- ${t.title} [${t.area || "sin área"}; ${t.status}; vence ${t.due || "sin fecha"}; responsable ${t.owner || "-"}]${t.blocker ? " Bloqueo: " + t.blocker : ""}`));
  L.push("Decisiones pendientes de los socios:"); all("approval").filter(a => a.status === "Pendiente").forEach(a => L.push(`- ${a.decision} (decide: ${a.decider || "por definir"})`));
  L.push("Riesgos y hallazgos abiertos (no privados):"); all("issue").filter(i => !i.private && i.status !== "Cerrado").slice(0, 20).forEach(i => L.push(`- ${i.title} [${i.nature}${i.isRisk ? ", riesgo " + (i.severity || "") : ""}]`));
  L.push("Indicadores:"); all("kpi").forEach(k => { const se = kpiSeries(k, ptOf(k), 2); L.push(`- [${k.area || "Sin departamento"}] ${k.name} (${k.period}): actual ${fmtV(se[1].v, k.unit)}, anterior ${fmtV(se[0].v, k.unit)}${k.target ? ", meta " + k.target : ""}; línea base ${k.baseline === "" || k.baseline == null ? "sin datos" : k.baseline + " " + k.unit}`); });
  L.push("Biblioteca de la app: cargos típicos (" + LIB.ROLES.map(r => r.name).join(", ") + ") y procedimientos base (" + LIB.SOPS.map(x => x.code + " " + x.title).join(", ") + ").");
  { const al = regAlerts(); if (al.length) L.push("Alertas de registros: " + al.join("; ").replace(/<[^>]+>/g, "")); const rs = rooms(); if (rs.length) L.push("Cámaras: " + rs.map(r => { const last = readings().find(x => x.roomId === r.id); return `${r.name} (rango ${rangeTxt(r)}; última ${last ? fmtT(last.valueC) + " el " + last.date + (last.out ? " FUERA DE RANGO" : "") : "sin lecturas"})`; }).join("; ")); const ins = all("insp").sort((a, b) => b.date.localeCompare(a.date))[0]; if (ins) L.push(`Último recorrido: ${ins.name} el ${ins.date}, ${ins.score}% cumple.`); }
  { const ta = trAlerts(); if (ta.length) L.push("Alertas de transporte: " + ta.join("; ").replace(/<[^>]+>/g, "")); if (trucks().length) L.push(`Flota: ${trucks().map(t => t.unit + " (" + (t.status || "Activo") + ")").join(", ")}.`); if (drivers().length) L.push(`Conductores: ${drivers().map(d => d.name + " (" + d.status + (d.cdl ? ", CDL" : "") + ", expediente " + drvDone(d) + "/" + drvItems(d).length + ")").join(", ")}.`); const li = lotIns().length, lo = lotOuts().length; if (li || lo) L.push(`Trazabilidad: ${li} recepciones y ${lo} despachos registrados; ${all("recall").length} simulacros de retiro.`); }
  Object.values(AU.lists).forEach(l => { const its = l.modules.flatMap(m => m.items); const pr = auProgress(its); const info = auInfo(); L.push(`Lista de preparación ${l.title}: ${pr.pct}% listo (${pr.done} de ${pr.total})${l === AU.lists.primus ? (info.date ? ", auditoría el " + info.date : ", fecha de auditoría sin definir") + (info.certifier ? ", " + info.certifier : "") : ""}. Pendientes: ${its.filter(i => auStatus(i.id) !== "Listo" && auStatus(i.id) !== "No aplica").map(i => i.text + " [" + auStatus(i.id) + "]").join("; ")}`); });
  L.push("Base de productos (referencias públicas de almacenamiento óptimo):"); C.PRODUCTS.forEach(p => { const n = get("pn-" + p.id); L.push(`- ${p.name}: ${p.tempC}; HR ${p.rh}; vida ${p.life}; etileno: ${p.ethylene}${n ? `; estándar interno: ${n.internalTemp || "-"}, vida empacado ${n.packedLife || "por validar"}${n.validated ? " (validado)" : ""}` : ""}`); });
  return L.join("\n");
}
async function askAi(q, web) {
  const log = chatLog(); log.push({ role: "user", content: q }); if (log.length > 40) log.splice(0, log.length - 40); persist(); render();
  const m = $("#aiMsg"); if (m) m.textContent = "Pensando…";
  try {
    const { data, error } = await sync.client.functions.invoke("assistant", { body: { web: !!web, context: aiContext(), messages: log.map(x => ({ role: x.role, content: x.content })) } });
    let out = data;
    if (error) { try { out = await error.context.json(); } catch (e) { out = { message: "No se pudo conectar con el asistente." }; } }
    if (!out || !out.text) { log.pop(); persist(); render(); const mm = $("#aiMsg"); if (mm) mm.textContent = (out && out.message) || "No se pudo obtener respuesta."; const ta = $('form[data-form=ai] textarea'); if (ta) ta.value = q; return; }
    log.push({ role: "assistant", content: out.text }); persist(); render();
  } catch (e) { log.pop(); persist(); render(); const mm = $("#aiMsg"); if (mm) mm.textContent = "Sin conexión. Intenta de nuevo."; }
}

/* ---------- hojas (editores) ---------- */
function openSheet(html) { $("#sheetBody").innerHTML = html; $("#sheet").hidden = false; const f = $("#sheetBody input:not([type=hidden]),#sheetBody textarea,#sheetBody select,#sheetBody button"); f && f.focus({ preventScroll: true }); }
function closeSheet() { $("#sheet").hidden = true; $("#sheetBody").innerHTML = ""; document.body.classList.remove("printing"); }
function confirmSheet(msg, yes) { openSheet(`<h2>¿Confirmas?</h2><p>${esc(msg)}</p><div class="row"><button class="btn warn" data-act="confirmYes">Sí, continuar</button><button class="btn alt" data-act="close">Cancelar</button></div>`); confirmSheet.cb = yes; }
const sheetHead = (t, extra = "") => `<div class="row between noprint"><h2>${esc(t)}</h2><div class="row">${extra}<button class="btn sm alt" data-act="close">Cerrar</button></div></div>`;

function openStartDate() {
  openSheet(`${sheetHead("Fecha de inicio")}<form data-form="startDate" class="mv" style="gap:10px"><label>¿Cuándo empiezas (o empezaste) como General Manager?<input type="date" name="d" value="${esc(start() || "2026-12-21")}" required></label><p class="muted small">Las semanas del plan se calculan desde esta fecha. Si ya activaste el plan, las fechas de sus tareas pendientes se ajustan.</p><button class="btn" type="submit">Guardar</button></form>`);
}
function taskForm(t) {
  const steps = (t.steps || []).map((s, i) => `<label class="row" style="color:var(--ink);font-size:15px"><input type="checkbox" data-step="${i}" ${s.done ? "checked" : ""}> ${esc(s.t)}</label>`).join("");
  openSheet(`${sheetHead(t.createdAt ? "Tarea" : "Nueva tarea")}
  <form data-form="task" data-id="${t.id}" class="mv" style="gap:10px">
   ${t.demo ? '<span class="pill y">DEMO</span>' : ""}
   <label>Título<input name="title" value="${esc(t.title)}" required></label>
   ${t.purpose ? `<div class="card" style="margin:0"><b>Propósito</b><p>${esc(t.purpose)}</p>${steps ? `<b>Pasos</b><div class="mv" style="gap:4px">${steps}</div>` : ""}${(t.questions || []).length ? `<b>Preguntas útiles</b><ul class="list-plain">${t.questions.map(q => `<li>${esc(q)}</li>`).join("")}</ul>` : ""}${(t.data || []).length ? `<b>Datos que necesito</b><ul class="list-plain">${t.data.map(q => `<li>${esc(q)}</li>`).join("")}</ul>` : ""}</div>` : ""}
   <div class="grid2">
    <label>Tipo<select name="type">${opt(["Tarea", "Seguimiento"], t.type)}</select></label>
    <label>Área<select name="area">${opt(["", ...C.AREAS], t.area)}</select></label>
    <label>Fase<select name="phase">${opt(C.PHASES.map(p => [p.n, p.n + ". " + p.name]), t.phase || 1)}</select></label>
    <label>Semana (mes 1)<select name="week">${opt([["", "Según fecha"], 1, 2, 3, 4], t.week || "")}</select></label>
    <label>Responsable o persona<input name="owner" value="${esc(t.owner)}" list="people"></label>
    <label>Fecha<input type="date" name="due" value="${esc(t.due)}"></label>
    <label>Prioridad<select name="priority">${opt(PRIOS, t.priority || "Media")}</select></label>
    <label>Estado<select name="status">${opt(STATUSES, t.status || "Pendiente")}</select></label>
    <label>Se repite<select name="recurring">${opt([["", "No"], "Diaria", "Semanal", "Mensual"], t.recurring)}</select></label>
   </div>
   <datalist id="people">${[...new Set(all("task").map(x => x.owner).concat(all("person").map(p => p.name)).filter(Boolean))].map(n => `<option value="${esc(n)}">`).join("")}</datalist>
   <label>Bloqueo (qué lo frena y quién puede destrabarlo)<input name="blocker" value="${esc(t.blocker)}"></label>
   <label>Próxima acción<input name="next" value="${esc(t.next)}"></label>
   <label>Criterio de cierre (cómo sé que terminé bien)<input name="closeCriteria" value="${esc(t.closeCriteria)}"></label>
   <label>Evidencia de cierre (qué quedó hecho, dónde está, quién lo validó)<textarea name="evidence" rows="2">${esc(t.evidence)}</textarea></label>
   <label>Nota privada (no aparece en informes)<textarea name="privateNote" rows="2">${esc(t.privateNote)}</textarea></label>
   ${t.sourceMeeting && get(t.sourceMeeting) ? `<p class="muted small">Viene del acuerdo de la reunión “${esc(get(t.sourceMeeting).title)}”.</p>` : ""}
   <p id="taskMsg" class="late small"></p>
   <div class="row"><button class="btn" type="submit">Guardar</button>${t.createdAt && isOpen(t) ? '<button class="btn alt" type="button" data-act="finishTask">Guardar y marcar hecha</button>' : ""}${t.createdAt ? '<button class="btn warn sm" type="button" data-act="deleteRec" data-id="' + t.id + '">Eliminar</button>' : ""}</div>
  </form>`);
}
function newTask(o = {}) { return { id: uid("t"), kind: "task", type: "Tarea", title: "", area: "", phase: currentPhase(), week: "", owner: "Meybeth", due: "", priority: "Media", status: "Pendiente", blocker: "", next: "", evidence: "", closeCriteria: "", steps: [], questions: [], data: [], recurring: "", privateNote: "", ...o }; }

function meetingForm(m) {
  const ag = (m.agreements || []).map((a, i) => `<div class="item"><div class="body"><b>${esc(a.text)}</b><div class="tags"><span>${esc(a.owner || "Sin responsable")}</span><span>${esc(fmt(a.due))}</span>${a.taskId ? '<span class="pill g">Convertido en tarea</span>' : ""}${a.approvalId ? '<span class="pill y">Enviado a decisión</span>' : ""}</div>
   ${!a.taskId && !a.approvalId ? `<div class="row" style="margin-top:6px"><button type="button" class="btn sm" data-act="agToTask" data-i="${i}">Convertir en tarea</button><button type="button" class="btn sm alt" data-act="agToApproval" data-i="${i}">Requiere decisión de socios</button><button type="button" class="btn sm warn" data-act="agDel" data-i="${i}">Quitar</button></div>` : ""}</div></div>`).join("");
  openSheet(`${sheetHead("Reunión")}
  <form data-form="meeting" data-id="${m.id}" class="mv" style="gap:10px">
   ${m.demo ? '<span class="pill y">DEMO</span>' : ""}
   <label>Título<input name="title" value="${esc(m.title)}" required></label>
   <div class="grid2"><label>Fecha<input type="date" name="date" value="${esc(m.date)}"></label><label>Participantes<input name="attendees" value="${esc(m.attendees)}"></label><label>Área<select name="area">${opt(["", ...C.AREAS], m.area)}</select></label></div>
   ${(m.agenda || []).length ? `<div class="card" style="margin:0"><b>Agenda</b><ul class="list-plain">${m.agenda.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
   <label>Notas de la reunión<textarea name="notes" rows="4">${esc(m.notes)}</textarea></label>
   <label>Nota privada (no aparece en informes)<textarea name="privateNote" rows="2">${esc(m.privateNote)}</textarea></label>
   <h3>Acuerdos</h3><div>${ag || '<div class="empty">Sin acuerdos todavía.</div>'}</div>
   <div class="card" style="margin:0"><b>Añadir acuerdo</b><div class="grid2" style="margin-top:6px"><label>Acuerdo<input name="agText" placeholder="Qué se acordó"></label><label>Responsable<input name="agOwner"></label><label>Fecha<input type="date" name="agDue"></label></div><button type="button" class="btn sm alt" data-act="agAdd" style="margin-top:6px">Añadir acuerdo</button></div>
   <div class="row"><button class="btn" type="submit">Guardar reunión</button>${m.createdAt ? '<button class="btn warn sm" type="button" data-act="deleteRec" data-id="' + m.id + '">Eliminar</button>' : ""}</div>
  </form>`);
}
function approvalForm(a) {
  openSheet(`${sheetHead("Decisión y aprobación")}
  <form data-form="approval" data-id="${a.id}" class="mv" style="gap:10px">
   ${a.demo ? '<span class="pill y">DEMO</span>' : ""}
   <label>Decisión que se solicita<input name="decision" value="${esc(a.decision)}" required></label>
   <label>Opciones (una por línea)<textarea name="options" rows="3">${esc((a.options || []).join("\n"))}</textarea></label>
   <div class="grid2">
    <label>Quién debe decidir<input name="decider" value="${esc(a.decider)}" list="deciders" placeholder="Ej.: los cuatro socios"></label>
    <label>Área<select name="area">${opt(["", ...C.AREAS], a.area)}</select></label>
    <label>Fecha de seguimiento<input type="date" name="followUp" value="${esc(a.followUp)}"></label>
    <label>Estado<select name="status">${opt(["Pendiente", "Aprobada", "Aprobada con cambios", "Rechazada", "Aplazada"], a.status || "Pendiente")}</select></label>
   </div>
   <datalist id="deciders"><option value="Los cuatro socios"><option value="David"><option value="Socio por definir"></datalist>
   <label>Decisión tomada y evidencia (quién decidió, cuándo, dónde consta)<textarea name="evidence" rows="3">${esc(a.evidence)}</textarea></label>
   <label>Contexto o justificación<textarea name="context" rows="3">${esc(a.context)}</textarea></label>
   <label>Nota privada<textarea name="privateNote" rows="2">${esc(a.privateNote)}</textarea></label>
   <p class="muted small">Marca una decisión como aprobada solo cuando la hayan tomado quienes corresponde y registres la evidencia.</p>
   <p id="apMsg" class="late small"></p>
   <div class="row"><button class="btn" type="submit">Guardar</button>${a.createdAt ? '<button class="btn alt" type="button" data-act="apToTask">Crear tarea de seguimiento</button><button class="btn warn sm" type="button" data-act="deleteRec" data-id="' + a.id + '">Eliminar</button>' : ""}</div>
  </form>`);
}
function issueForm(i) {
  openSheet(`${sheetHead("Riesgo o hallazgo")}
  <form data-form="issue" data-id="${i.id}" class="mv" style="gap:10px">
   ${i.demo ? '<span class="pill y">DEMO</span>' : ""}
   <label>Descripción<input name="title" value="${esc(i.title)}" required></label>
   <div class="grid2">
    <label>Naturaleza<select name="nature">${opt(["Preocupación reportada", "Hallazgo verificado", "Descartado"], i.nature || "Preocupación reportada")}</select></label>
    <label>Área<select name="area">${opt(["", ...C.AREAS], i.area)}</select></label>
    <label>Responsable del área<input name="owner" value="${esc(i.owner)}"></label>
    <label>Estado<select name="status">${opt(["Abierto", "En atención", "Cerrado"], i.status || "Abierto")}</select></label>
   </div>
   <label>Fuente (quién lo reportó o cómo lo viste)<input name="source" value="${esc(i.source)}"></label>
   <label>Evidencia (necesaria para marcarlo como verificado)<textarea name="evidence" rows="2">${esc(i.evidence)}</textarea></label>
   <div class="grid2"><label class="row" style="color:var(--ink)"><input type="checkbox" name="isRisk" ${i.isRisk ? "checked" : ""}> Es un riesgo</label>
    <label>Severidad<select name="severity">${opt(["", "Alta", "Media", "Baja"], i.severity)}</select></label>
    <label class="row" style="color:var(--ink)"><input type="checkbox" name="escalate" ${i.escalate ? "checked" : ""}> Requiere escalarse a los socios</label>
    <label class="row" style="color:var(--ink)"><input type="checkbox" name="private" ${i.private ? "checked" : ""}> Privado (fuera de informes)</label></div>
   <label>Siguiente paso<input name="nextStep" value="${esc(i.nextStep)}"></label>
   <p id="isMsg" class="late small"></p>
   <div class="row"><button class="btn" type="submit">Guardar</button>${i.createdAt ? '<button class="btn alt" type="button" data-act="issueToTask">Crear tarea del siguiente paso</button><button class="btn warn sm" type="button" data-act="deleteRec" data-id="' + i.id + '">Eliminar</button>' : ""}</div>
  </form>`);
}
function kpiForm(k) {
  const vals = (k.values || []).slice().sort((a, b) => (b.period || "").localeCompare(a.period || ""));
  openSheet(`${sheetHead("Indicador")}
  <form data-form="kpi" data-id="${k.id}" class="mv" style="gap:10px">
   <label>Nombre<input name="name" value="${esc(k.name)}" required></label>
   <label>Fórmula<input name="formula" value="${esc(k.formula)}"></label>
   <label>Departamento<select name="area"><option value="">Sin departamento</option>${C.AREAS.map(a => `<option ${a === k.area ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></label>
   <label>Meta (la aprueban los socios)<input name="target" value="${esc(k.target || "")}" placeholder="Por definir"></label>
   ${k.auto ? '<p class="small muted">Este indicador se calcula solo con los datos de MeyGM. Los valores de abajo son los que quedaron guardados por período.</p>' : '<p class="small muted">Registra el valor de cada período con la misma clave que usa el tablero: semana “S AAAA-MM-DD” (lunes), mes “AAAA-MM” o trimestre “AAAA-T1”.</p>'}
   <div class="grid2"><label>Unidad<input name="unit" value="${esc(k.unit)}"></label><label>Fuente<input name="source" value="${esc(k.source)}"></label><label>Período<select name="period">${opt(["Semanal", "Mensual", "Trimestral"], k.period)}</select></label><label>Responsable<input name="owner" value="${esc(k.owner)}"></label>
   <label>Línea base (vacío = Sin datos)<input name="baseline" inputmode="decimal" value="${esc(k.baseline)}"></label><label>Período de la línea base<input name="baselinePeriod" value="${esc(k.baselinePeriod)}" placeholder="Ej.: dic 2026"></label></div>
   <label class="row" style="color:var(--ink)"><input type="checkbox" name="validated" ${k.validated ? "checked" : ""}> Fórmula validada con los socios</label>
   <h3>Valores registrados</h3>
   <table><thead><tr><th>Período</th><th>Valor</th><th>Nota</th><th></th></tr></thead><tbody>${vals.map(v => `<tr><td>${esc(v.period)}</td><td>${v.value === "" ? "Sin datos" : esc(v.value)}</td><td>${esc(v.note)}</td><td><button type="button" class="btn sm warn" data-act="kvDel" data-vid="${v.id}">Quitar</button></td></tr>`).join("") || '<tr><td colspan="4" class="muted">Sin datos</td></tr>'}</tbody></table>
   <div class="grid2"><label>Período<input name="vPeriod" placeholder="Ej.: 2027-01"></label><label>Valor<input name="vValue" inputmode="decimal"></label><label>Nota<input name="vNote"></label></div>
   <button type="button" class="btn sm alt" data-act="kvAdd">Añadir valor</button>
   <div class="row"><button class="btn" type="submit">Guardar</button>${k.createdAt ? '<button class="btn warn sm" type="button" data-act="deleteRec" data-id="' + k.id + '">Eliminar</button>' : ""}</div>
  </form>`);
}
function incidentForm(i) {
  const cl = (i.claims || []).map(c => `<tr><td>${esc(fmt(c.date))}</td><td>${esc(c.desc)}</td><td><button type="button" class="btn sm warn" data-act="subDel" data-list="claims" data-sid="${c.id}">Quitar</button></td></tr>`).join("");
  const cr = (i.credits || []).map(c => `<tr><td>${esc(fmt(c.date))}</td><td>${money(c.amount)}</td><td>${esc(c.ref)}</td><td><button type="button" class="btn sm warn" data-act="subDel" data-list="credits" data-sid="${c.id}">Quitar</button></td></tr>`).join("");
  openSheet(`${sheetHead("Incidente")}
  <form data-form="incident" data-id="${i.id}" class="mv" style="gap:10px">
   ${i.demo ? '<span class="pill y">DEMO</span>' : ""}
   <label>Descripción<input name="title" value="${esc(i.title)}" required></label>
   <div class="grid2"><label>Fecha<input type="date" name="date" value="${esc(i.date)}"></label><label>Cliente<input name="customer" value="${esc(i.customer)}"></label><label>Producto<input name="product" value="${esc(i.product)}"></label>
   <label>Causa<select name="cause">${opt(["", "Origen", "Recepción", "Producción o empaque", "Transporte", "Cliente", "Por determinar"], i.cause)}</select></label><label>Área<select name="area">${opt(["", ...C.AREAS], i.area)}</select></label><label>Estado<select name="status">${opt(["Abierto", "Cerrado"], i.status || "Abierto")}</select></label></div>
   <h3>Reclamos</h3><table><tbody>${cl || '<tr><td class="muted">Sin reclamos</td></tr>'}</tbody></table>
   <div class="grid2"><label>Fecha<input type="date" name="cDate"></label><label>Qué reclamó el cliente<input name="cDesc"></label></div><button type="button" class="btn sm alt" data-act="subAdd" data-list="claims">Añadir reclamo</button>
   <h3>Créditos</h3><table><tbody>${cr || '<tr><td class="muted">Sin créditos</td></tr>'}</tbody></table>
   <div class="grid2"><label>Fecha<input type="date" name="kDate"></label><label>Monto (USD)<input name="kAmount" inputmode="decimal"></label><label>Referencia<input name="kRef"></label></div><button type="button" class="btn sm alt" data-act="subAdd" data-list="credits">Añadir crédito</button>
   <p class="muted small">Pérdida del incidente: ${(i.credits || []).length ? money(incLoss(i)) : "Sin datos"} (solo créditos).</p>
   <div class="row"><button class="btn" type="submit">Guardar</button>${i.createdAt ? '<button class="btn warn sm" type="button" data-act="deleteRec" data-id="' + i.id + '">Eliminar</button>' : ""}</div>
  </form>`);
}
function oppForm(o) {
  const lv = ["Sin evaluar", "Baja", "Media", "Alta"];
  openSheet(`${sheetHead("Oportunidad")}
  <form data-form="opp" data-id="${o.id}" class="mv" style="gap:10px">
   ${o.demo ? '<span class="pill y">DEMO</span>' : ""}
   <label>Nombre o descripción<input name="name" value="${esc(o.name)}" required></label>
   <div class="grid2"><label>Tipo<select name="type">${opt(["Comercial", "Abastecimiento", "Transporte"], o.type)}</select></label><label>Contraparte<select name="party">${opt(["Productor", "Importador", "Distribuidor", "Comprador", "Transportista", "Otro"], o.party)}</select></label><label>Estado<select name="status">${opt(["Idea", "En evaluación", "Presentada a socios", "Descartada"], o.status)}</select></label>
   <label>Margen<select name="margin">${opt(lv, o.margin)}</select></label><label>Capacidad<select name="capacity">${opt(lv, o.capacity)}</select></label><label>Calidad<select name="quality">${opt(lv, o.quality)}</select></label><label>Confiabilidad<select name="reliability">${opt(lv, o.reliability)}</select></label></div>
   <div class="grid2"><label>Próxima acción<input name="nextAction" value="${esc(o.nextAction)}"></label><label>Fecha<input type="date" name="nextDate" value="${esc(o.nextDate)}"></label></div>
   <label>Notas<textarea name="notes" rows="3">${esc(o.notes)}</textarea></label>
   <div class="row"><button class="btn" type="submit">Guardar</button>${o.createdAt ? '<button class="btn warn sm" type="button" data-act="deleteRec" data-id="' + o.id + '">Eliminar</button>' : ""}</div>
  </form>`);
}
function personForm(p) {
  const sc = scen(p);
  const others = people(sc).filter(x => x.id !== p.id);
  const bossOpts = [["", "Por definir"], ["socios", "Socios (reporta directo a la junta)"], ...others.map(x => [x.id, (x.vacancy ? "Vacante" : x.name) + (x.role ? " · " + x.role : "")])];
  openSheet(`${sheetHead(p.vacancy ? "Vacante" : "Persona")}
  <form data-form="person" data-id="${p.id}" class="mv" style="gap:10px">
   ${p.demo ? '<span class="pill y">DEMO</span>' : ""}
   <div class="grid2"><label>${p.vacancy ? "Nombre del puesto" : "Nombre"}<input name="name" value="${esc(p.name)}" required></label><label>Cargo<input name="role" value="${esc(p.role)}"></label><label>Área<select name="area">${opt(C.AREAS, p.area)}</select></label>
   <label>Estado<select name="status">${opt(["Actual, por confirmar", "Actual, confirmado", "Propuesta"], p.status)}</select></label>
   <label>Reporta a<select name="reportsToId">${opt(bossOpts, p.reportsToId || "")}</select></label>
   <label class="row" style="color:var(--ink)"><input type="checkbox" name="vacancy" ${p.vacancy ? "checked" : ""}> Es una vacante (puesto por cubrir)</label></div>
   ${p.reportsTo && !p.reportsToId ? `<p class="small muted">Anotado antes: reporta a “${esc(p.reportsTo)}”. Elige a la persona en la lista.</p>` : ""}
   <p class="small muted">Si cambias el estado entre Actual y Propuesta, vuelve a elegir a quién reporta.</p>
   <div class="row"><select name="catRole" aria-label="Cargo del catálogo" style="flex:1">${opt([["", "Tomar funciones de un cargo típico…"], ...LIB.ROLES.map(r => [r.id, r.name])], "")}</select></div><button class="btn sm alt" type="button" data-act="roleFill">Copiar funciones del cargo</button>
   <label>Responsabilidades (una por línea)<textarea name="duties" rows="4">${esc(p.duties)}</textarea></label>
   <div class="row"><button class="btn" type="submit">Guardar</button>${p.createdAt ? `<button class="btn alt sm" type="button" data-act="personDoc" data-id="${p.id}">Crear descripción de cargo</button>${p.vacancy ? `<button class="btn alt sm" type="button" data-act="startHiring" data-id="${p.id}">Iniciar contratación</button>` : ""}<button class="btn warn sm" type="button" data-act="deleteRec" data-id="${p.id}">Eliminar</button>` : ""}</div>
  </form>`);
}
function docForm(d) {
  openSheet(`${sheetHead("Documento", '<button class="btn sm alt" type="button" data-act="copyDoc">Copiar texto</button>')}
  <form data-form="doc" data-id="${d.id}" class="mv" style="gap:10px">
   <label>Título<input name="title" value="${esc(d.title)}" required></label>
   <div class="grid2"><label>Área<select name="area">${opt(["", ...C.AREAS], d.area)}</select></label><label>Estado<select name="status">${opt(["Borrador", "En revisión", "Pendiente de aprobación", "Aprobado (ver evidencia)"], d.status)}</select></label><label class="row" style="color:var(--ink)"><input type="checkbox" name="private" ${d.private ? "checked" : ""}> Privado</label></div>
   <label>Contenido<textarea name="content" rows="14">${esc(d.content)}</textarea></label>
   <div class="row"><button class="btn" type="submit">Guardar</button>${d.createdAt ? '<button class="btn warn sm" type="button" data-act="deleteRec" data-id="' + d.id + '">Eliminar</button>' : ""}</div>
  </form>`);
}

function whereStart() {
  if (!start()) { openStartDate(); return; }
  if (!all("task").some(t => t.planKey)) { openSheet(`${sheetHead("¿Por dónde empiezo?")}<p>Activa el plan del primer mes. Te dejo 15 tareas guiadas por semana.</p><button class="btn" data-act="activatePlan">Activar plan</button>`); return; }
  const blockedMine = all("task").filter(t => t.status === "Bloqueada");
  const pr = dayPriorities()[0];
  const ap = all("approval").filter(a => a.status === "Pendiente" && a.followUp && a.followUp <= today())[0];
  let html = "";
  if (pr) {
    const t = pr.t;
    html += `<div class="card hl"><span class="muted">Empieza por</span><h3>${esc(t.title)}</h3><p class="why">${esc(pr.reason)}</p>
     ${firstStep(t) ? `<p><b>Paso concreto ahora:</b> ${esc(firstStep(t))}</p>` : ""}
     ${(t.data || []).length ? `<p class="small"><b>Ten a mano:</b> ${esc(t.data.join("; "))}</p>` : ""}
     ${(t.questions || []).length ? `<p class="small"><b>Pregunta clave:</b> ${esc(t.questions[0])}</p>` : ""}
     ${t.closeCriteria ? `<p class="small"><b>Sabrás que terminaste cuando:</b> ${esc(t.closeCriteria)}</p>` : ""}
     <button class="btn sm" data-act="editTask" data-id="${t.id}">Abrir tarea</button></div>`;
  } else html += `<p>No hay tareas abiertas. Revisa la guía o crea una tarea.</p>`;
  if (ap) html += `<div class="card"><b>Seguimiento con los socios:</b> ${esc(ap.decision)} (decide ${esc(ap.decider || "por definir")}).</div>`;
  if (blockedMine.length) html += `<div class="card"><b>Destraba primero si puedes:</b> ${esc(blockedMine[0].title)}. ${esc(blockedMine[0].blocker || "")}</div>`;
  openSheet(sheetHead("¿Por dónde empiezo?") + html);
}
function closeDay() {
  const td = today();
  const done = all("task").filter(t => t.doneAt === td);
  const open = dayPriorities();
  const sug = open[0] ? (firstStep(open[0].t) ? `${open[0].t.title}: ${firstStep(open[0].t)}` : open[0].t.title) : "";
  const log = all("daylog").find(l => l.date === td);
  openSheet(`${sheetHead("Cerrar el día")}
   <h3>Qué avancé hoy</h3>${done.map(t => `<p>✓ ${esc(t.title)}</p>`).join("") || '<p class="empty">No marcaste tareas como hechas hoy.</p>'}
   <h3>Qué quedó abierto</h3>${open.map(x => `<p>• ${esc(x.t.title)} <span class="muted small">(${esc(x.t.status)})</span></p>`).join("") || '<p class="empty">Nada abierto en tus prioridades.</p>'}
   <form data-form="daylog" class="mv" style="gap:10px"><label>Primer paso de mañana<input name="firstStep" value="${esc(log ? log.firstStep : sug)}"></label><label>Nota privada del día<textarea name="note" rows="3">${esc(log ? log.note : "")}</textarea></label><button class="btn" type="submit">Cerrar el día</button></form>`);
}

/* ---------- informes ---------- */
function buildReport(kind, inclPrivate) {
  const td = today();
  const [from, to, title] = kind === "dia30" ? [start(), addDays(start(), 29), "Informe del día 30"] : [addDays(td, -6), td, "Resumen semanal"];
  const inP = d => d && d >= from && d <= to;
  const tasks = all("task").filter(t => !t.demo || true);
  const done = tasks.filter(t => t.status === "Hecha" && inP(t.doneAt));
  const issues = all("issue").filter(i => inclPrivate || !i.private);
  const verified = issues.filter(i => i.nature === "Hallazgo verificado" && (kind === "dia30" || inP((i.updatedAt || "").slice(0, 10))));
  const toVerify = issues.filter(i => i.nature === "Preocupación reportada");
  const risks = issues.filter(i => i.isRisk && i.status !== "Cerrado");
  const pend = all("approval").filter(a => a.status === "Pendiente");
  const decided = all("approval").filter(a => a.status !== "Pendiente" && inP((a.updatedAt || "").slice(0, 10)));
  const nextSteps = tasks.filter(t => isOpen(t) && t.priority === "Alta" && (!t.due || t.due <= addDays(to, 14))).sort((a, b) => (a.due || "9").localeCompare(b.due || "9")).slice(0, 8);
  const blocked = tasks.filter(t => t.status === "Bloqueada");
  const kpis = all("kpi");
  const inc = all("incident").filter(i => kind === "dia30" ? true : inP(i.date));
  const li = (arr, f) => arr.length ? `<ul class="list-plain">${arr.map(x => `<li>${f(x)}</li>`).join("")}</ul>` : '<p class="empty">Sin registros.</p>';
  const demoNote = [...done, ...verified, ...risks, ...pend].some(x => x.demo) ? '<p><b>Aviso:</b> este informe incluye datos de demostración (marcados DEMO).</p>' : "";
  let html = `<div class="report" id="reportBox"><h2>Superior Herbs · ${title}</h2><p>Período: ${esc(fmtLong(from))} al ${esc(fmtLong(to))}<br>Preparado por: General Manager</p>${demoNote}
   <h3>Avances</h3>${li(done, t => `${t.demo ? "[DEMO] " : ""}${esc(t.title)}${t.evidence ? ` — <i>Evidencia:</i> ${esc(t.evidence)}` : ""}`)}
   <h3>Hechos verificados</h3>${li(verified, i => `${i.demo ? "[DEMO] " : ""}${esc(i.title)}${i.evidence ? ` — <i>Evidencia:</i> ${esc(i.evidence)}` : ""}`)}
   ${toVerify.length ? `<p class="small">Hay ${toVerify.length} preocupaciones reportadas pendientes de verificar; no se incluyen como hechos.</p>` : ""}
   <h3>Indicadores</h3>${kpis.length ? `<table><thead><tr><th>Indicador</th><th>Línea base</th><th>Último valor</th><th>Estado</th></tr></thead><tbody>${kpis.map(k => { const l = (k.values || []).slice().sort((a, b) => (b.period || "").localeCompare(a.period || ""))[0]; return `<tr><td>${esc(k.name)}<br><span class="small">${esc(k.formula)}</span></td><td>${k.baseline === "" || k.baseline == null ? "Sin datos" : esc(k.baseline + " " + k.unit)}</td><td>${l && l.value !== "" ? esc(l.value + " " + k.unit + " (" + l.period + ")") : "Sin datos"}</td><td>${k.validated ? "Validado" : "Por validar"}</td></tr>`; }).join("")}</tbody></table>` : '<p class="empty">Sin indicadores.</p>'}
   <h3>Reclamos y créditos</h3>${inc.length ? `<p>${inc.length} incidentes · ${inc.reduce((s, i) => s + (i.claims || []).length, 0)} reclamos · pérdida por créditos: ${inc.some(i => (i.credits || []).length) ? money(inc.reduce((s, i) => s + incLoss(i), 0)) : "Sin datos"}</p>` : '<p class="empty">Sin registros.</p>'}
   <h3>Riesgos</h3>${li(risks, i => `${i.demo ? "[DEMO] " : ""}${esc(i.title)} (${esc(i.severity || "sin severidad")})${i.escalate ? " — <b>requiere escalarse</b>" : ""}${i.nextStep ? ` — Siguiente paso: ${esc(i.nextStep)}` : ""}`)}
   <h3>Bloqueos</h3>${li(blocked, t => `${esc(t.title)}${t.blocker ? " — " + esc(t.blocker) : ""}`)}
   <h3>Decisiones pendientes de los socios</h3>${li(pend, a => `${a.demo ? "[DEMO] " : ""}${esc(a.decision)} — decide: ${esc(a.decider || "por definir")}${a.followUp ? ", seguimiento " + esc(fmt(a.followUp)) : ""}`)}
   <h3>Decisiones registradas en el período</h3>${li(decided, a => `${esc(a.decision)}: ${esc(a.status)}${a.evidence ? " — " + esc(a.evidence) : ""}`)}
   <h3>Próximos pasos</h3>${li(nextSteps, t => `${esc(t.title)}${t.due ? " (" + esc(fmt(t.due)) + ")" : ""}${t.owner ? " — " + esc(t.owner) : ""}`)}`;
  if (inclPrivate) {
    const pn = [...all("task").filter(t => t.privateNote).map(t => `${t.title}: ${t.privateNote}`), ...all("meeting").filter(m => m.privateNote).map(m => `${m.title}: ${m.privateNote}`), ...all("approval").filter(a => a.privateNote).map(a => `${a.decision}: ${a.privateNote}`), ...all("daylog").filter(l => l.note && inP(l.date)).map(l => `${fmt(l.date)}: ${l.note}`), ...all("issue").filter(i => i.private).map(i => `${i.title}`)];
    html += `<h3>Notas privadas (solo para ti)</h3>${li(pn, x => esc(x))}`;
  }
  return html + "</div>";
}
function openReport(kind, inclPrivate = false) {
  openSheet(`${sheetHead("Vista previa", `<button class="btn sm" data-act="printReport">Imprimir o PDF</button><button class="btn sm alt" data-act="copyReport">Copiar texto</button>`)}
   <label class="row noprint" style="color:var(--ink);margin:8px 0"><input type="checkbox" data-act="togglePrivate" data-k="${kind}" ${inclPrivate ? "checked" : ""}> Incluir mis notas privadas (desactivado por defecto)</label>
   ${inclPrivate ? '<p class="late small noprint">Atención: esta vista incluye tus notas privadas. No la compartas con los socios.</p>' : ""}
   ${buildReport(kind, inclPrivate)}`);
}

/* ---------- CSV y respaldo ---------- */
function download(name, text, type) {
  const blob = new Blob([text], { type }); const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
const csvCell = v => { const s = Array.isArray(v) ? v.map(x => typeof x === "object" ? (x.t || x.text || JSON.stringify(x)) : x).join(" | ") : (v ?? ""); return /[",\n;]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s); };
const CSV_COLS = {
  task: ["title", "type", "area", "phase", "week", "owner", "due", "priority", "status", "blocker", "next", "closeCriteria", "evidence", "recurring", "doneAt"],
  approval: ["decision", "options", "decider", "area", "followUp", "status", "evidence", "context"],
  issue: ["title", "nature", "area", "owner", "status", "source", "evidence", "isRisk", "severity", "escalate", "nextStep"],
  kpi: ["name", "formula", "unit", "source", "period", "owner", "baseline", "baselinePeriod", "validated", "area", "target"],
  opp: ["name", "type", "party", "status", "margin", "capacity", "quality", "reliability", "nextAction", "nextDate"],
  person: ["name", "role", "area", "reportsToName", "status", "vacancy", "duties"]
};
function exportCsv(kind) {
  let rows, cols;
  if (kind === "meeting") { cols = ["reunion", "fecha", "acuerdo", "responsable", "fecha_acuerdo", "convertido"]; rows = all("meeting").flatMap(m => (m.agreements || []).map(a => ({ reunion: m.title, fecha: m.date, acuerdo: a.text, responsable: a.owner, fecha_acuerdo: a.due, convertido: a.taskId ? "Tarea" : a.approvalId ? "Decisión" : "" }))); }
  else if (kind === "incident") { cols = ["incidente", "fecha", "cliente", "producto", "causa", "tipo", "fecha_registro", "detalle", "monto_usd"]; rows = all("incident").flatMap(i => [...(i.claims || []).map(c => ({ incidente: i.title, fecha: i.date, cliente: i.customer, producto: i.product, causa: i.cause, tipo: "Reclamo", fecha_registro: c.date, detalle: c.desc, monto_usd: "" })), ...(i.credits || []).map(c => ({ incidente: i.title, fecha: i.date, cliente: i.customer, producto: i.product, causa: i.cause, tipo: "Crédito", fecha_registro: c.date, detalle: c.ref, monto_usd: c.amount }))]); }
  else if (kind === "person") { cols = CSV_COLS.person; rows = all("person").map(p => ({ ...p, reportsToName: p.reportsToId === "socios" ? "Socios" : p.reportsToId ? ((get(p.reportsToId) || {}).name || "") : (p.reportsTo || ""), vacancy: p.vacancy ? "sí" : "" })); }
  else { cols = CSV_COLS[kind]; rows = all(kind); }
  cols = [...cols, "demo"];
  const text = "\ufeff" + cols.join(",") + "\n" + rows.map(r => cols.map(c => csvCell(c === "demo" ? (r.demo ? "sí" : "") : r[c])).join(",")).join("\n");
  download(`superior-herbs-${kind}-${today()}.csv`, text, "text/csv;charset=utf-8");
  toast("CSV descargado.");
}
function backup() {
  const items = Object.values(S.items).filter(r => !r.demo);
  download(`meygm-respaldo-${today()}.json`, JSON.stringify({ app: "superior-herbs-mi-gestion", v: 1, exportedAt: now(), settings: { startDate: S.settings.startDate }, items }, null, 1), "application/json");
  toast("Respaldo descargado.");
}
function restore(file) {
  const r = new FileReader();
  r.onload = () => {
    let data; try { data = JSON.parse(r.result); } catch (e) { toast("El archivo no es un respaldo válido."); return; }
    if (data.app !== "superior-herbs-mi-gestion" || !Array.isArray(data.items)) { toast("El archivo no es un respaldo de MeyGM."); return; }
    confirmSheet(`Se restaurarán ${data.items.length} registros. Los que ya existan se reemplazan solo si el respaldo es más reciente. No se borra nada más.`, () => {
      let n = 0;
      data.items.forEach(it => { const cur = S.items[it.id]; if (!cur || (it.updatedAt || "") > (cur.updatedAt || "")) { S.items[it.id] = it; S.dirty[it.id] = true; n++; } });
      if (data.settings && data.settings.startDate && !S.settings.startDate) S.settings.startDate = data.settings.startDate;
      persist(); schedulePush(); render(); toast(`Restaurados ${n} registros.`);
    });
  };
  r.readAsText(file);
}

/* ---------- demostración ---------- */
function demoLoad() {
  if (Object.values(S.items).some(r => r.demo && !r.deleted)) { toast("Los datos de demostración ya están cargados."); return; }
  const td = today(); const D = o => ({ ...o, demo: true });
  const m = { id: uid("m"), kind: "meeting", title: "Coordinación ventas–operaciones (ejemplo)", date: td, attendees: "Ventas, producción", area: "Ventas y atención al cliente", agenda: C.MEETING_TEMPLATES[0].agenda, notes: "Ejemplo ficticio.", privateNote: "", agreements: [{ id: uid("a"), text: "Confirmar pedidos del día antes de las 7:00", owner: "Ventas", due: addDays(td, 1) }, { id: uid("a"), text: "Revisar con producción la sustitución de un producto", owner: "Producción", due: addDays(td, 2) }] };
  [newTask({ title: "Ejemplo: revisar el registro de temperaturas de la cámara", area: "Logística y cadena de frío", due: td, priority: "Alta", demo: true }),
   newTask({ title: "Ejemplo: dar seguimiento a la lista de datos con administración", type: "Seguimiento", owner: "Administración", due: td, demo: true }),
   newTask({ title: "Ejemplo: definir horario de recepción", area: "Almacén e inventario", status: "Bloqueada", blocker: "Falta saber el horario de llegada de los proveedores", due: addDays(td, 2), demo: true }),
   D({ id: uid("p"), kind: "approval", decision: "Ejemplo: probar durante dos semanas una reunión diaria de 10 minutos", options: ["Aprobar la prueba", "Aplazar"], decider: "Los cuatro socios", area: "Ventas y atención al cliente", followUp: addDays(td, 3), status: "Pendiente", evidence: "", context: "Ejemplo ficticio." }),
   D({ id: uid("i"), kind: "issue", title: "Ejemplo: reportan retrasos en la carga de la tarde", nature: "Preocupación reportada", area: "Logística y cadena de frío", source: "Conversación con un colaborador", isRisk: true, severity: "Media", escalate: false, status: "Abierto", nextStep: "Observar dos cargas y anotar horarios" }),
   D({ id: uid("c"), kind: "incident", title: "Ejemplo: cliente reporta producto con hojas dañadas", date: td, customer: "Cliente ficticio", product: "Producto ficticio", cause: "Por determinar", status: "Abierto", claims: [{ id: uid("x"), date: td, desc: "Reclamo de calidad (ejemplo)" }], credits: [{ id: uid("x"), date: td, amount: 50, ref: "Ejemplo" }] }),
   D({ id: uid("o"), kind: "opp", name: "Ejemplo: proveedor alterno de transporte refrigerado", type: "Transporte", party: "Transportista", status: "Idea", margin: "Sin evaluar", capacity: "Sin evaluar", quality: "Sin evaluar", reliability: "Sin evaluar", nextAction: "Pedir referencias", nextDate: addDays(td, 5) }),
   ...(() => { const gm = uid("h"), pr = uid("h"); return [
     D({ id: gm, kind: "person", name: "Ejemplo: Gerencia general", role: "General Manager", area: "Dirección y socios", reportsToId: "socios", status: "Actual, por confirmar", duties: "Coordinar la operación\nReportar a los socios" }),
     D({ id: pr, kind: "person", name: "Ejemplo: Responsable de producción", role: "Supervisión", area: "Producción, empaque y etiquetado", reportsToId: gm, status: "Actual, por confirmar", duties: "Programar el empaque del día\nControlar mermas" }),
     D({ id: uid("h"), kind: "person", name: "Ejemplo: Ventas", role: "Ejecutivo de ventas", area: "Ventas y atención al cliente", reportsToId: gm, status: "Actual, por confirmar", duties: "Tomar pedidos\nControlar mermas" }),
     D({ id: uid("h"), kind: "person", name: "Puesto por cubrir", role: "Coordinación de calidad", area: "Calidad e inocuidad", reportsToId: "", vacancy: true, status: "Propuesta", duties: "Programa de inocuidad y PrimusGFS" })]; })(),
   D(m)
  ].forEach(put);
  toast("Datos de demostración cargados."); render();
}
function demoClear() { Object.keys(S.items).forEach(id => { if (S.items[id].demo) delete S.items[id]; }); persist(); toast("Datos de demostración borrados."); render(); }

/* ---------- sincronización (Supabase) ---------- */
const sync = { on: false, client: null, user: null, email: "", timer: null, busy: false };
const SB_LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js";
function loadSb() { /* solo se descarga cuando eliges sincronizar */
  if (window.supabase) return Promise.resolve(true);
  return new Promise(res => { const s = document.createElement("script"); s.src = SB_LIB; s.onload = () => res(true); s.onerror = () => res(false); document.head.appendChild(s); });
}
function sbClient() { if (!sync.client && window.supabase) sync.client = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "shmg.auth" } }); return sync.client; }
async function initSync() {
  if (!S.settings.syncWanted) return;
  await loadSb(); const c = sbClient(); if (!c) return;
  const { data } = await c.auth.getSession();
  if (data.session) await afterLogin(data.session.user);
}
async function afterLogin(user) {
  const c = sbClient();
  const { data: own, error } = await c.from("app_owners").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error || !own) { sync.on = false; toast("Tu cuenta existe pero aún no está activada para sincronizar."); const m = $("#loginMsg"); if (m) m.textContent = "Cuenta creada. Falta activarla: pídeselo a Claude en el hilo del proyecto."; render(); return; }
  sync.on = true; sync.user = user; sync.email = user.email || "";
  setSetting("syncWanted", true);
  Object.values(S.items).forEach(r => { if (!r.demo) S.dirty[r.id] = true; });
  await pull(); await push(); render();
}
function schedulePush() { if (!sync.on) return; clearTimeout(sync.timer); sync.timer = setTimeout(push, 800); }
async function push() {
  if (!sync.on || sync.busy) return; const ids = Object.keys(S.dirty); if (!ids.length) return;
  sync.busy = true;
  const rows = ids.map(id => S.items[id]).filter(r => r && !r.demo).map(r => ({ id: r.id, user_id: sync.user.id, kind: r.kind, data: r, deleted: !!r.deleted, updated_at: r.updatedAt }));
  const { error } = await sync.client.from("items").upsert(rows, { onConflict: "user_id,id" });
  sync.busy = false;
  if (error) { toast("No se pudo sincronizar. Se reintentará."); setTimeout(push, 15000); return; }
  ids.forEach(id => delete S.dirty[id]); persist();
}
async function pull() {
  if (!sync.on) return;
  let q = sync.client.from("items").select("id,kind,data,deleted,updated_at").order("updated_at", { ascending: true }).limit(5000);
  if (S.settings.lastPull) q = q.gt("updated_at", S.settings.lastPull);
  const { data, error } = await q; if (error) { toast("No se pudieron traer los datos."); return; }
  let changed = 0, last = S.settings.lastPull;
  data.forEach(row => { const cur = S.items[row.id]; const ru = row.data.updatedAt || row.updated_at; if (!cur || ru > (cur.updatedAt || "")) { S.items[row.id] = { ...row.data, deleted: row.deleted }; changed++; } if (!last || row.updated_at > last) last = row.updated_at; });
  S.settings.lastPull = last; persist(); if (changed) render();
}

/* ---------- eventos ---------- */
function formData(form) { const o = {}; new FormData(form).forEach((v, k) => { o[k] = typeof v === "string" ? v.trim() : v; }); form.querySelectorAll("input[type=checkbox][name]").forEach(c => o[c.name] = c.checked); return o; }
function editing(kind) { const f = $(`#sheetBody form[data-form="${kind}"]`); return f ? (get(f.dataset.id) || f._draft) : null; }

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) { if (e.target.id === "sheet") closeSheet(); return; }
  const a = b.dataset.act, id = b.dataset.id;
  if (b.tagName === "INPUT" && b.type === "file") return;
  switch (a) {
    case "go": go(b.dataset.view); break;
    case "aiDoc": { const msg = chatLog()[Number(b.dataset.i)]; const q = chatLog()[Number(b.dataset.i) - 1]; const content = msg.content.split("\n").filter(l => !/^\s*PROPUESTA_TAREA:/.test(l)).join("\n").trim(); put({ id: uid("d"), kind: "doc", title: "Borrador: " + ((q && q.content) || "asistente").slice(0, 60), area: "", status: "Borrador", private: false, content }); msg.savedDoc = true; persist(); render(); toast("Guardado como borrador en Documentos."); break; }
    case "btab": if (b.dataset.go) view = b.dataset.go; sub.bt = b.dataset.k; if (b.dataset.open) sub.sopOpen = b.dataset.open; render(); if (b.dataset.open) { const d = document.querySelector(`[data-sop="${b.dataset.open}"]`); d && d.scrollIntoView(); } break;
    case "roleDoc": { const r = LIB.ROLES.find(x => x.id === b.dataset.rid); const d = put({ id: uid("d"), kind: "doc", title: "Descripción de cargo: " + r.name, area: r.area, status: "Borrador", private: false, content: roleText(r) }); docForm(d); toast("Borrador creado en Documentos."); break; }
    case "roleProp": { const r = LIB.ROLES.find(x => x.id === b.dataset.rid); put({ id: uid("h"), kind: "person", name: "Por asignar", role: r.name, area: r.area, reportsToId: "", vacancy: false, status: "Propuesta", duties: r.duties.join("\n") }); toast("Puesto añadido a la propuesta. Elige a quién reporta en Estructura."); break; }
    case "sopDoc": { const x = LIB.SOPS.find(y => y.id === b.dataset.sid); const d = put({ id: uid("d"), kind: "doc", title: x.code + " " + x.title, area: x.area, status: "Borrador", private: false, content: sopText(x) }); docForm(d); toast("Procedimiento copiado a Documentos."); break; }
    case "manualDoc": { const d = put({ id: uid("d"), kind: "doc", title: "Manual de procedimientos (borrador)", area: "", status: "Borrador", private: false, content: "MANUAL DE PROCEDIMIENTOS · SUPERIOR HERBS\nBorrador de referencia para adaptar y validar.\n\nÍNDICE\n" + LIB.SOPS.map(x => x.code + " " + x.title).join("\n") + "\n\n" + LIB.SOPS.map(sopText).join("\n\n----------------------------------------\n\n") }); docForm(d); toast("Manual creado en Documentos."); break; }
    case "manualPrint": openSheet(`${sheetHead("Manual de procedimientos", '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Manual de procedimientos · Superior Herbs</h2><p class="small">Borrador de referencia para adaptar y validar. ${esc(fmtLong(today()))}</p><h3>Índice</h3><ol>${LIB.SOPS.map(x => `<li>${esc(x.code + " " + x.title)}</li>`).join("")}</ol>${LIB.SOPS.map(x => `<h3>${esc(x.code + " · " + x.title)}</h3><p class="small">Área: ${esc(x.area)} · Responsable: ${esc(x.owner)}</p><p><b>Objetivo:</b> ${esc(x.objective)}</p><ol>${x.steps.map(s2 => `<li>${esc(s2)}</li>`).join("")}</ol><p><b>Límites:</b> ${esc(x.limits)}</p><p><b>Registros:</b> ${esc(x.records.join("; "))}</p><p><b>Acciones correctivas:</b> ${esc(x.corrective)}</p>`).join("")}</div>`); break;
    case "roleFill": { const f = b.closest("form"); const r = LIB.ROLES.find(x => x.id === f.catRole.value); if (!r) break; if (!f.role.value) f.role.value = r.name; f.duties.value = r.duties.join("\n"); toast("Funciones copiadas. Ajústalas a la persona."); break; }
    case "ptab": sub.pt = b.dataset.k; render(); break;
    case "aftab": sub.af = b.dataset.k; render(); break;
    case "aktab": sub.ak = b.dataset.k; render(); break;
    case "rtab": sub.rt = b.dataset.k; render(); break;
    case "quick": quickSheet(); break;
    case "kttab": sub.kt = b.dataset.k; render(); break;
    case "kptab": sub.kp = b.dataset.k; render(); break;
    case "kpiAdd": { const c = C.KPI_CATALOG.find(x => x.key === b.dataset.k); if (c) put(catKpi(c)); render(); toast("Indicador agregado."); break; }
    case "kpiAddArea": { const have = new Set(all("kpi").map(k => k.cat)); C.KPI_CATALOG.filter(c => c.area === b.dataset.area && !have.has(c.key)).forEach(c => put(catKpi(c))); render(); toast("Indicadores agregados."); break; }
    case "kpiAddAll": { all("kpi").forEach(k => { if (!k.cat) { const c = C.KPI_CATALOG.find(x => norm(x.name) === norm(k.name) || (k.key === "kpi-transporte" && x.key === "log-transporte") || (k.key === "kpi-merma" && x.key === "alm-merma")); if (c) { k.area = k.area || c.area; k.cat = c.key; k.better = c.better; put(k); } } }); const have = new Set(all("kpi").map(k => k.cat)); let n = 0; C.KPI_CATALOG.filter(c => !have.has(c.key)).forEach(c => { put(catKpi(c)); n++; }); sub.kt = "tablero"; render(); toast(n + " indicadores agregados."); break; }
    case "kpiReport": kpiReport(b.dataset.k); break;
    case "kpiAi": if (sync.on) kpiAi(b.dataset.k); break;
    case "ftab": sub.ft = b.dataset.k; render(); break;
    case "dftab": sub.df = b.dataset.k; render(); break;
    case "ltab": sub.lt = b.dataset.k; render(); break;
    case "truckNew": truckForm(); break;
    case "gpsApproval": { if (all("approval").some(x => x.status === "Pendiente" && /GPS/.test(x.decision))) { toast("Ya hay una decisión pendiente sobre el GPS."); break; } put({ id: uid("p"), kind: "approval", decision: "Contratar un servicio de rastreo GPS para la flota", options: ["Aprobar", "Pedir más cotizaciones", "Aplazar", "Rechazar"], decider: "Los socios", area: "Logística y cadena de frío", followUp: addDays(today(), 14), status: "Pendiente", evidence: "", context: "Comparar al menos 2 o 3 cotizaciones: costo mensual por camión, equipo e instalación, plazo del contrato, registro de temperatura de la caja, ELD y exportación de datos." }); toast("Decisión registrada como pendiente en Acuerdos."); break; }
    case "gpsCfg": { const r = fleetCfg(); openSheet(`${sheetHead("Rastreo GPS de la flota")}<form data-form="fleetcfg" data-id="fleet-cfg" class="mv" style="gap:10px">
      <p class="small">Cuando la empresa contrate un servicio de GPS para camiones, pega aquí el enlace de su mapa en vivo. Desde MeyGM lo abres con un toque; tu usuario y contraseña del proveedor se quedan en su página, no en la app. También puedes pegar el enlace de cada camión al editarlo.</p>
      <label>Proveedor<input name="provider" value="${esc(r.provider)}" placeholder="Nombre del servicio"></label>
      <label>Enlace del mapa de la flota<input name="portal" type="url" inputmode="url" value="${esc(r.portal)}" placeholder="https://…"></label>
      <label>Notas (contrato, contacto de soporte)<textarea name="notes" rows="2">${esc(r.notes)}</textarea></label>
      <div class="card" style="margin:0"><b>Qué pedirle al proveedor antes de contratar</b><ul class="list-plain small"><li>Mapa en vivo y enlace para compartir por camión</li><li>Registro de temperatura de la caja refrigerada con alertas (sirve para FDA y PrimusGFS)</li><li>Registro electrónico de horas de servicio (ELD) si los conductores lo necesitan</li><li>Inspección del conductor en la app (DVIR)</li><li>Costo mensual por camión, equipo, instalación y plazo del contrato</li><li>Exportar los datos (CSV o API) para no quedar atados al proveedor</li></ul><p class="small muted">Contratarlo es un gasto: necesita la aprobación de los socios.</p><button class="btn sm alt" type="button" data-act="gpsApproval">Registrar la decisión como pendiente para los socios</button></div>
      <p class="small" id="gpsMsg" style="color:var(--warn)"></p><button class="btn" type="submit">Guardar</button></form>`); $("#sheetBody form")._draft = r; break; }
    case "truckEdit": truckForm(get(id)); break;
    case "tinspNew": if (!trucks().length) { go("flota"); break; } tinspForm(b.dataset.truck); break;
    case "tinspView": tinspView(get(id)); break;
    case "maintNew": maintForm(null, b.dataset.truck); break;
    case "maintEdit": maintForm(get(id)); break;
    case "maintPrint": maintReport(); break;
    case "drvNew": drvForm(); break;
    case "drvEdit": drvForm(get(id)); break;
    case "drvFile": drvFile(get(id)); break;
    case "drvPrint": drvReport(); break;
    case "lotInNew": lotInForm(); break;
    case "lotInEdit": lotInForm(get(id)); break;
    case "lotOutNew": lotOutForm(); break;
    case "lotOutEdit": lotOutForm(get(id)); break;
    case "lotCsv": lotCsv(); toast("Hoja descargada. Ábrela en Excel o Numbers."); break;
    case "lotFind": { const i = $("#lotQ"); sub.lq = i ? i.value.trim() : ""; const r = $("#lotRes"); if (r) r.innerHTML = sub.lq ? lotTrace(sub.lq) : ""; break; }
    case "mockStart": sub.mock = Date.now(); render(); toast("Simulacro iniciado. Rastrea el lote."); break;
    case "mockEnd": { const i = $("#lotQ"); const q = i ? i.value.trim() : sub.lq || ""; const mins = Math.max(1, Math.round((Date.now() - sub.mock) / 60000)); const m = lotMatch(q); const sumU = (xs, u) => xs.filter(x => x.unit === u).reduce((a, x) => a + (Number(x.qty) || 0), 0); const u0 = (m.ins[0] || {}).unit; const pct = u0 && sumU(m.ins, u0) ? Math.min(100, Math.round(sumU(m.outs, u0) * 100 / sumU(m.ins, u0))) : "";
      openSheet(`${sheetHead("Resultado del simulacro")}<form data-form="recall" data-id="${uid("rc")}" class="mv" style="gap:10px"><label>Lote o producto rastreado<input name="lot" value="${esc(q)}" required></label><div class="row"><label style="flex:1">Minutos<input name="minutes" type="number" value="${mins}"></label><label style="flex:1">% ubicado (despachado + inventario)<input name="pct" type="number" min="0" max="100" value="${pct}"></label></div><label>Notas: qué funcionó y qué faltó<textarea name="notes" rows="3"></textarea></label><button class="btn" type="submit">Guardar simulacro</button></form>`); $("#sheetBody form")._draft = { id: $("#sheetBody form").dataset.id, kind: "recall" }; break; }
    case "qGo": closeSheet(); if (b.dataset.rt) sub.rt = b.dataset.rt; go(b.dataset.view); if (b.dataset.view === "buscar") { const i = $("#searchQ"); i && i.focus(); } break;
    case "goProd": sub.pt = "productos"; sub.op ||= new Set(); sub.op.add(b.dataset.pid); go("productos"); { const d = document.querySelector(`[data-pid="${b.dataset.pid}"]`); d && d.scrollIntoView(); } break;
    case "goAudit": sub.ak = b.dataset.k; sub.af = "todos"; sub.ao ||= new Set(); sub.ao.add(b.dataset.aid); go("auditoria"); { const d = document.querySelector(`[data-au="${b.dataset.aid}"]`); d && d.scrollIntoView(); } break;
    case "roomNew": roomForm(); break;
    case "roomEdit": roomForm(get(id)); break;
    case "tempNew": tempForm(b.dataset.room); break;
    case "tempPrint": tempReport(); break;
    case "inspNew": inspForm(b.dataset.tpl); break;
    case "inspView": inspView(get(id)); break;
    case "capNew": capForm(); break;
    case "capEdit": capForm(get(id)); break;
    case "capPrint": capReport(); break;
    case "capDel": confirmSheet("¿Borrar este registro de capacitación?", () => { del(id); closeSheet(); render(); toast("Borrado."); }); break;
    case "auEdit": auForm(b.dataset.aid); break;
    case "auInfo": auInfoForm(); break;
    case "auPrint": auPrint(); break;
    case "auTask": { const it = auAll().find(x => x.id === b.dataset.aid); const isO = it.id.startsWith("o"); const r = auRec(it.id) || { id: "au-" + it.id, kind: "audit", aid: it.id, status: "Pendiente", doc: "", owner: "", due: "", notes: "" }; const t = put(newTask({ title: (isO ? "Seguridad OSHA: " : "Auditoría: ") + it.text, area: isO ? "Almacén e inventario" : "Calidad e inocuidad", priority: "Alta", due: r.due || "", closeCriteria: "Evidencia lista y archivada: " + it.evidence, next: "Revisar qué existe hoy y qué falta" })); r.taskId = t.id; if (r.status === "Pendiente") r.status = "En proceso"; put(r); toast("Tarea creada en " + (isO ? "Almacén e inventario." : "Calidad e inocuidad.")); render(); break; }
    case "editProdNote": prodNoteForm(b.dataset.pid); break;
    case "prodTask": { const p = C.PRODUCTS.find(x => x.id === b.dataset.pid); put(newTask({ title: "Prueba de vida útil: " + p.name, area: "Calidad e inocuidad", priority: "Media", closeCriteria: "Informe con días de vida útil por empaque y temperatura, aprobado por calidad", next: "Definir lotes, empaque, temperatura y criterios de evaluación diaria", steps: ["Definir lotes, empaque y temperatura de la prueba", "Evaluar a diario color, aroma, hojas amarillas, pudrición y pérdida de agua", "Registrar el día en que deja de ser vendible", "Comparar con la referencia y proponer el estándar interno"].map(t => ({ t, done: false })) })); toast("Tarea creada en Calidad e inocuidad."); break; }
    case "aiClear": S.settings.chat = []; persist(); render(); break;
    case "aiAdd": { const t = put(newTask({ title: b.dataset.title, area: b.dataset.area })); const msg = chatLog()[Number(b.dataset.i)]; (msg.added ||= []).push(Number(b.dataset.j)); persist(); render(); toast("Tarea añadida. Revísala en Tareas."); break; }
    case "close": closeSheet(); break;
    case "confirmYes": { const cb = confirmSheet.cb; closeSheet(); cb && cb(); break; }
    case "startDate": openStartDate(); break;
    case "activatePlan": closeSheet(); activatePlan(); break;
    case "whereStart": whereStart(); break;
    case "closeDay": closeDay(); break;
    case "weekSel": sub.week = Number(b.dataset.w); render(); break;
    case "toggleTask": { const t = get(id); if (!t) break; if (t.status === "Hecha") { t.status = "Pendiente"; t.doneAt = ""; put(t); toast("Tarea reabierta."); } else if (t.closeCriteria && !t.evidence) { taskForm(t); $("#taskMsg").textContent = "Antes de cerrarla, anota la evidencia de cierre. Criterio: " + t.closeCriteria; } else completeTask(t); render(); break; }
    case "moveDay": { const pr = dayPriorities().map(x => x.t.id); const i = pr.indexOf(id), j = i + Number(b.dataset.dir); if (j < 0 || j >= pr.length) break; [pr[i], pr[j]] = [pr[j], pr[i]]; setSetting("dayPick", { date: today(), ids: pr }); render(); break; }
    case "editTask": { const t = get(id); if (t) taskForm(t); break; }
    case "newTask": { const t = newTask(); const f = taskForm(t); $("#sheetBody form")._draft = t; break; }
    case "finishTask": { const f = b.closest("form"); const t = get(f.dataset.id); Object.assign(t, taskFromForm(f, t)); if (t.closeCriteria && !t.evidence) { $("#taskMsg").textContent = "Anota la evidencia de cierre antes de marcarla como hecha."; break; } completeTask(t); closeSheet(); render(); break; }
    case "deleteRec": confirmSheet("Se eliminará este registro.", () => { del(id); render(); toast("Eliminado."); }); break;
    case "atab": sub.at = b.dataset.k; render(); break;
    case "rfil": sub.rf = b.dataset.k; render(); break;
    case "newMeeting": { const tp = C.MEETING_TEMPLATES.find(x => x.id === b.dataset.tpl); const m = { id: uid("m"), kind: "meeting", title: tp.id === "libre" ? "Reunión" : tp.name, date: today(), attendees: "", area: "", agenda: tp.agenda, notes: "", privateNote: "", agreements: [] }; put(m); meetingForm(m); render(); break; }
    case "editMeeting": { const m = get(id); if (m) meetingForm(m); break; }
    case "agAdd": { const f = b.closest("form"); const m = get(f.dataset.id); Object.assign(m, meetingFromForm(f)); const text = f.agText.value.trim(); if (!text) { f.agText.focus(); break; } (m.agreements ||= []).push({ id: uid("a"), text, owner: f.agOwner.value.trim(), due: f.agDue.value }); put(m); meetingForm(m); toast("Acuerdo añadido."); break; }
    case "agDel": { const f = b.closest("form"); const m = get(f.dataset.id); Object.assign(m, meetingFromForm(f)); m.agreements.splice(Number(b.dataset.i), 1); put(m); meetingForm(m); break; }
    case "agToTask": { const f = b.closest("form"); const m = get(f.dataset.id); Object.assign(m, meetingFromForm(f)); const ag = m.agreements[Number(b.dataset.i)]; const t = put(newTask({ title: ag.text, owner: ag.owner || "Meybeth", due: ag.due, area: m.area, sourceMeeting: m.id, type: (ag.owner && ag.owner !== "Meybeth") ? "Seguimiento" : "Tarea", demo: m.demo })); ag.taskId = t.id; put(m); meetingForm(m); render(); toast("Acuerdo convertido en tarea."); break; }
    case "agToApproval": { const f = b.closest("form"); const m = get(f.dataset.id); Object.assign(m, meetingFromForm(f)); const ag = m.agreements[Number(b.dataset.i)]; const ap = put({ id: uid("p"), kind: "approval", decision: ag.text, options: [], decider: "", area: m.area, followUp: ag.due || addDays(today(), 7), status: "Pendiente", evidence: "", context: `Surgió en la reunión “${m.title}” del ${fmt(m.date)}.`, demo: m.demo }); ag.approvalId = ap.id; put(m); approvalForm(ap); render(); break; }
    case "newApproval": { const ap = { id: uid("p"), kind: "approval", decision: "", options: [], decider: "", area: "", followUp: addDays(today(), 7), status: "Pendiente", evidence: "", context: "" }; approvalForm(ap); $("#sheetBody form")._draft = ap; break; }
    case "editApproval": { const ap = get(id); if (ap) approvalForm(ap); break; }
    case "apToTask": { const f = b.closest("form"); const ap = get(f.dataset.id); put(newTask({ title: "Seguimiento: " + ap.decision, type: "Seguimiento", owner: ap.decider || "Socios", due: ap.followUp, area: ap.area, demo: ap.demo })); toast("Tarea de seguimiento creada."); render(); break; }
    case "newIssue": { const i = { id: uid("i"), kind: "issue", title: "", nature: "Preocupación reportada", area: "", owner: "", status: "Abierto", source: "", evidence: "", isRisk: false, severity: "", escalate: false, private: false, nextStep: "" }; issueForm(i); $("#sheetBody form")._draft = i; break; }
    case "editIssue": { const i = get(id); if (i) issueForm(i); break; }
    case "issueToTask": { const f = b.closest("form"); const i = get(f.dataset.id); put(newTask({ title: i.nextStep || ("Atender: " + i.title), area: i.area, priority: i.severity === "Alta" ? "Alta" : "Media", due: addDays(today(), 3), demo: i.demo })); toast("Tarea creada."); render(); break; }
    case "newKpi": { const k = { id: uid("k"), kind: "kpi", name: "", formula: "", unit: "", source: "", period: "Mensual", owner: "", baseline: "", baselinePeriod: "", values: [], validated: false }; put(k); kpiForm(k); break; }
    case "loadKpis": ensureKpis(); render(); break;
    case "editKpi": { const k = get(id); if (k) kpiForm(k); break; }
    case "kvAdd": { const f = b.closest("form"); const k = get(f.dataset.id); Object.assign(k, kpiFromForm(f)); if (!f.vPeriod.value.trim()) { f.vPeriod.focus(); break; } (k.values ||= []).push({ id: uid("v"), period: f.vPeriod.value.trim(), value: f.vValue.value.trim(), note: f.vNote.value.trim() }); put(k); kpiForm(k); render(); break; }
    case "kvDel": { const f = b.closest("form"); const k = get(f.dataset.id); Object.assign(k, kpiFromForm(f)); k.values = k.values.filter(v => v.id !== b.dataset.vid); put(k); kpiForm(k); render(); break; }
    case "newIncident": { const i = { id: uid("c"), kind: "incident", title: "", date: today(), customer: "", product: "", cause: "", area: "", status: "Abierto", claims: [], credits: [] }; put(i); incidentForm(i); break; }
    case "editIncident": { const i = get(id); if (i) incidentForm(i); break; }
    case "subAdd": { const f = b.closest("form"); const i = get(f.dataset.id); Object.assign(i, formFields(f, ["title", "date", "customer", "product", "cause", "area", "status"])); if (b.dataset.list === "claims") { if (!f.cDesc.value.trim()) { f.cDesc.focus(); break; } (i.claims ||= []).push({ id: uid("x"), date: f.cDate.value || today(), desc: f.cDesc.value.trim() }); } else { const v = parseFloat(f.kAmount.value); if (isNaN(v)) { f.kAmount.focus(); break; } (i.credits ||= []).push({ id: uid("x"), date: f.kDate.value || today(), amount: v, ref: f.kRef.value.trim() }); } put(i); incidentForm(i); render(); break; }
    case "subDel": { const f = b.closest("form"); const i = get(f.dataset.id); i[b.dataset.list] = i[b.dataset.list].filter(x => x.id !== b.dataset.sid); put(i); incidentForm(i); render(); break; }
    case "newOpp": { const o = { id: uid("o"), kind: "opp", name: "", type: "Comercial", party: "Comprador", status: "Idea", margin: "Sin evaluar", capacity: "Sin evaluar", quality: "Sin evaluar", reliability: "Sin evaluar", nextAction: "", nextDate: "", notes: "" }; oppForm(o); $("#sheetBody form")._draft = o; break; }
    case "editOpp": { const o = get(id); if (o) oppForm(o); break; }
    case "newPerson": case "newVacancy": { const vac = a === "newVacancy"; const p = { id: uid("h"), kind: "person", name: vac ? "Puesto por cubrir" : "", role: "", area: C.AREAS[1], reportsTo: "", reportsToId: "", vacancy: vac, status: vac ? "Propuesta" : (sub.os === "Propuesta" ? "Propuesta" : "Actual, por confirmar"), duties: "" }; personForm(p); $("#sheetBody form")._draft = p; break; }
    case "omode": sub.om = b.dataset.k; render(); break;
    case "oscen": sub.os = b.dataset.k; render(); break;
    case "printOrg": { const sc2 = sub.om === "comparar" ? null : (sub.os || "Actual"); openSheet(`${sheetHead("Organigrama", '<button class="btn sm" data-act="printReport">Imprimir o PDF</button>')}<div class="report" id="reportBox"><h2>Superior Herbs · Organigrama${sc2 ? " " + (sc2 === "Actual" ? "actual (por confirmar)" : "propuesto (borrador para los socios)") : ""}</h2><p class="small">Fecha: ${esc(fmtLong(today()))}</p>${sc2 ? orgChart(sc2) : `<h3>Actual</h3>${orgChart("Actual")}<h3>Propuesta</h3>${orgChart("Propuesta")}`}</div>`); break; }
    case "copyToProp": { const src = people("Actual"); const map = {}; src.forEach(x => map[x.id] = uid("h")); src.forEach(x => put({ ...JSON.parse(JSON.stringify(x)), id: map[x.id], status: "Propuesta", reportsToId: x.reportsToId === "socios" ? "socios" : (map[x.reportsToId] || ""), createdAt: "" })); sub.os = "Propuesta"; render(); toast("Propuesta creada a partir del actual. Edítala libremente."); break; }
    case "personDoc": { const p = get(id); const tp = C.DOC_TEMPLATES.find(x => x.id === "cargo"); const boss = p.reportsToId === "socios" ? "Socios" : ((get(p.reportsToId) || {}).role || (get(p.reportsToId) || {}).name || "Por definir"); const body = (tp ? tp.body : "").replace("Puesto:", "Puesto: " + (p.role || p.name)).replace("Área:", "Área: " + p.area).replace("Reporta a:", "Reporta a: " + boss) + (p.duties ? "\n\nResponsabilidades registradas en el organigrama:\n" + lines(p.duties).map(x => "- " + x).join("\n") : ""); const d = put({ id: uid("d"), kind: "doc", title: "Descripción de cargo: " + (p.role || p.name), area: p.area, status: "Borrador", private: false, content: body }); docForm(d); render(); toast("Borrador creado en Documentos."); break; }
    case "startHiring": { const p = get(id); const role = p.role || p.name; const ap = put({ id: uid("p"), kind: "approval", decision: "Aprobar la contratación del puesto: " + role, options: ["Aprobar", "Aprobar con cambios", "Aplazar", "Rechazar"], decider: "Los cuatro socios", area: p.area, followUp: addDays(today(), 7), status: "Pendiente", evidence: "", context: "Vacante registrada en el organigrama propuesto (" + p.area + "). Incluir descripción de cargo, costo estimado y justificación." }); put(newTask({ title: "Proceso de contratación: " + role, area: "Equipo", priority: "Media", closeCriteria: "Persona contratada con aprobación registrada de los socios", next: "Preparar la descripción de cargo y el costo estimado para la solicitud de aprobación", steps: ["Preparar descripción de cargo y costo estimado", "Presentar la solicitud de aprobación a los socios", "Publicar la vacante (solo con aprobación registrada)", "Entrevistas con guía y criterios iguales para todos", "Verificar referencias y documentos", "Oferta y fecha de ingreso aprobadas", "Plan de inducción del primer mes"].map(t => ({ t, done: false })) })); toast("Creé la solicitud de aprobación y la tarea de contratación."); closeSheet(); render(); break; }
    case "editPerson": { const p = get(id); if (p) personForm(p); break; }
    case "newDoc": { const tp = C.DOC_TEMPLATES.find(x => x.id === b.dataset.tpl); const d = { id: uid("d"), kind: "doc", title: tp ? tp.name : "Documento", area: "", status: "Borrador", private: false, content: tp ? tp.body : "" }; put(d); docForm(d); render(); break; }
    case "editDoc": { const d = get(id); if (d) docForm(d); break; }
    case "copyDoc": { const f = $("#sheetBody form"); try { await navigator.clipboard.writeText(f.title.value + "\n\n" + f.content.value); toast("Texto copiado."); } catch (err) { toast("No se pudo copiar. Selecciona el texto manualmente."); } break; }
    case "report": openReport(b.dataset.k); break;
    case "printReport": document.body.classList.add("printing"); window.print(); setTimeout(() => document.body.classList.remove("printing"), 500); break;
    case "copyReport": try { await navigator.clipboard.writeText($("#reportBox").innerText); toast("Informe copiado."); } catch (err) { toast("No se pudo copiar."); } break;
    case "backup": backup(); break;
    case "csv": exportCsv(b.dataset.k); break;
    case "demoLoad": demoLoad(); break;
    case "demoClear": confirmSheet("Se borrarán todos los datos marcados DEMO. Tus datos reales no se tocan.", demoClear); break;
    case "wipe": confirmSheet("Se borrarán todos los datos de este dispositivo. Si no tienes respaldo, no podrás recuperarlos. Si estás sincronizada, tus datos siguen en tu cuenta.", () => { localStorage.removeItem(KEY); load(); render(); toast("Datos borrados en este dispositivo."); }); break;
    case "syncNow": await pull(); await push(); toast("Sincronizado."); break;
    case "logout": await sbClient()?.auth.signOut(); sync.on = false; setSetting("syncWanted", false); render(); toast("Sesión cerrada. Sigues en modo local."); break;
    case "authMode": sub.auth = b.dataset.k; render(); break;
  }
});
document.addEventListener("change", e => {
  const el = e.target;
  if (el.dataset.act === "restore" && el.files[0]) { restore(el.files[0]); el.value = ""; return; }
  if (el.dataset.act === "togglePrivate") { openReport(el.dataset.k, el.checked); return; }
  if (el.dataset.act === "capTopic") { const tp = AU.trainings.find(x => x.name === el.value); el.form.months.value = tp ? tp.months : ""; return; }
  if (el.dataset.step != null) { const f = el.closest("form"); const t = get(f.dataset.id); if (t) { t.steps[Number(el.dataset.step)].done = el.checked; const nx = t.steps.find(s => !s.done); if (nx) t.next = nx.t; put(t); f.next.value = t.next || ""; render(); } return; }
  const fil = el.closest("[data-filter]"); if (fil) { const f = sub[fil.dataset.filter]; f[el.name] = el.value; if (el.name !== "q") render(); }
});
document.addEventListener("input", e => { if (e.target.dataset.act === "tlcPick") { const li = lotIns().find(x => x.tlc === e.target.value); const f = e.target.form; if (li && f) { if (!f.product.value) f.product.value = li.product; f.unit.value = li.unit; f._tlcSource = li.tlcSource || li.source; } return; } if (e.target.id === "searchQ") { sub.sq = e.target.value; clearTimeout(window.__sq); window.__sq = setTimeout(() => { const r = $("#searchRes"); if (r) r.innerHTML = searchHtml(sub.sq); }, 150); return; } const fil = e.target.closest("[data-filter]"); if (fil && e.target.name === "q") { sub[fil.dataset.filter].q = e.target.value; clearTimeout(window.__q); window.__q = setTimeout(() => { render(); const i = $('[data-filter] input[name=q]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); } });
document.addEventListener("toggle", e => { const d = e.target; if (d.dataset && d.dataset.pid && d.tagName === "DETAILS") { sub.op ||= new Set(); d.open ? sub.op.add(d.dataset.pid) : sub.op.delete(d.dataset.pid); } if (d.dataset && d.dataset.au && d.tagName === "DETAILS") { sub.ao ||= new Set(); d.open ? sub.ao.add(d.dataset.au) : sub.ao.delete(d.dataset.au); } }, true);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });

function formFields(f, names) { const o = {}; names.forEach(n => { if (f.elements[n]) o[n] = f.elements[n].type === "checkbox" ? f.elements[n].checked : f.elements[n].value.trim(); }); return o; }
function taskFromForm(f, t) { const o = formFields(f, ["title", "type", "area", "phase", "week", "owner", "due", "priority", "status", "recurring", "blocker", "next", "closeCriteria", "evidence", "privateNote"]); o.phase = Number(o.phase) || 1; o.week = o.week ? Number(o.week) : ""; return o; }
function meetingFromForm(f) { return formFields(f, ["title", "date", "attendees", "area", "notes", "privateNote"]); }
function kpiFromForm(f) { return formFields(f, ["name", "formula", "unit", "source", "period", "owner", "baseline", "baselinePeriod", "validated", "area", "target"]); }

document.addEventListener("submit", async e => {
  const f = e.target.closest("form[data-form]"); if (!f) return; e.preventDefault();
  const k = f.dataset.form;
  if (k === "capture") {
    const o = formData(f); if (!o.text) return;
    if (o.as === "Hallazgo") put({ id: uid("i"), kind: "issue", title: o.text, nature: "Preocupación reportada", area: o.area, owner: "", status: "Abierto", source: "Captura rápida " + fmt(today()), evidence: "", isRisk: false, severity: "", escalate: false, private: false, nextStep: "Verificar con evidencia" });
    else put(newTask({ title: o.text, type: o.as, area: o.area, due: o.as === "Seguimiento" ? addDays(today(), 1) : "", owner: o.as === "Seguimiento" ? "" : "Meybeth" }));
    f.reset(); toast(o.as === "Hallazgo" ? "Guardado como preocupación por verificar." : o.as + " guardada."); render(); return;
  }
  if (k === "startDate") {
    const d = f.d.value; if (!d) return; const old = start(); setSetting("startDate", d);
    if (old && old !== d) { const shift = diffDays(d, old); all("task").filter(t => t.planKey && isOpen(t) && t.due).forEach(t => { t.due = addDays(t.due, shift); put(t); }); }
    closeSheet(); toast("Fecha de inicio guardada."); render(); return;
  }
  if (k === "daylog") { const o = formData(f); const ex = all("daylog").find(l => l.date === today()); put({ ...(ex || { id: uid("l"), kind: "daylog", date: today() }), firstStep: o.firstStep, note: o.note }); closeSheet(); toast("Día cerrado. Mañana verás tu primer paso aquí."); render(); return; }
  if (k === "ai") { const q = f.q.value.trim(); if (!q || !sync.on) return; askAi(q, f.web.checked); return; }
  if (k === "signup") { await loadSb(); const c = sbClient(); if (!c) { toast("Sin conexión con el servicio. Revisa internet."); return; } $("#loginMsg").textContent = "Creando tu cuenta…"; const { data, error } = await c.auth.signUp({ email: f.email.value.trim(), password: f.password.value, options: { emailRedirectTo: location.origin + location.pathname } }); $("#loginMsg").textContent = error ? (/already|registered/i.test(error.message) ? "Ese correo ya tiene cuenta: usa Entrar." : /rate|limit/i.test(error.message) ? "Se enviaron demasiados correos. Espera unos minutos y vuelve a intentarlo." : /not authorized|address/i.test(error.message) ? "El servicio no pudo enviar el correo de confirmación a esa dirección. Avísale a Claude en el hilo." : "No se pudo crear la cuenta: " + error.message) : data.session ? "Cuenta creada." : "Cuenta creada. Revisa tu correo para confirmarla y luego entra aquí."; if (data && data.session) { setSetting("syncWanted", true); afterLogin(data.session.user); } else if (!error) { sub.auth = "login"; } return; }
  if (k === "login") { await loadSb(); const c = sbClient(); if (!c) { toast("Sin conexión con el servicio."); return; } $("#loginMsg").textContent = "Entrando…"; const { data, error } = await c.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value }); if (error) { $("#loginMsg").textContent = /confirm/i.test(error.message) ? "Primero confirma tu correo con el enlace que te llegó." : "No hay una cuenta con ese correo o la contraseña no coincide. Si es tu primera vez, toca “Crear mi cuenta”."; return; } setSetting("syncWanted", true); await afterLogin(data.user); return; }
  const rec = get(f.dataset.id) || f._draft; if (!rec) return;
  if (k === "task") {
    const o = taskFromForm(f, rec);
    if (o.status === "Bloqueada" && !o.blocker) { $("#taskMsg").textContent = "Si está bloqueada, anota qué la frena."; f.blocker.focus(); return; }
    const wasOpen = rec.status !== "Hecha"; Object.assign(rec, o);
    if (o.status === "Hecha" && wasOpen) { if (rec.closeCriteria && !rec.evidence) { rec.status = "Pendiente"; $("#taskMsg").textContent = "Anota la evidencia de cierre antes de marcarla como hecha."; return; } completeTask(rec); } else put(rec);
  } else if (k === "meeting") { Object.assign(rec, meetingFromForm(f)); put(rec); }
  else if (k === "approval") { const o = formFields(f, ["decision", "decider", "area", "followUp", "status", "evidence", "context", "privateNote"]); o.options = lines(f.options.value); if (o.status !== "Pendiente" && !o.evidence) { $("#apMsg").textContent = "Para registrar la decisión, anota quién decidió, cuándo y dónde consta."; f.evidence.focus(); return; } Object.assign(rec, o); put(rec); }
  else if (k === "issue") { const o = formFields(f, ["title", "nature", "area", "owner", "status", "source", "evidence", "isRisk", "severity", "escalate", "private", "nextStep"]); if (o.nature === "Hallazgo verificado" && !o.evidence) { $("#isMsg").textContent = "Un hallazgo verificado necesita evidencia."; f.evidence.focus(); return; } Object.assign(rec, o); put(rec); }
  else if (k === "kpi") { Object.assign(rec, kpiFromForm(f)); put(rec); }
  else if (k === "incident") { Object.assign(rec, formFields(f, ["title", "date", "customer", "product", "cause", "area", "status"])); put(rec); }
  else if (k === "opp") { Object.assign(rec, formFields(f, ["name", "type", "party", "status", "margin", "capacity", "quality", "reliability", "nextAction", "nextDate", "notes"])); put(rec); }
  else if (k === "person") { Object.assign(rec, formFields(f, ["name", "role", "area", "reportsToId", "status", "vacancy", "duties"])); if (rec.reportsToId === rec.id) rec.reportsToId = ""; put(rec); }
  else if (k === "room") { const u = f.unit.value; const cv = v => v === "" ? "" : (u === "F" ? fToC(Number(v)) : Number(v)); rec.name = f.name.value.trim(); rec.minC = cv(f.min.value); rec.maxC = cv(f.max.value); if (rec.minC !== "" && rec.maxC !== "" && rec.minC > rec.maxC) { toast("El mínimo es mayor que el máximo."); return; } put(rec); }
  else if (k === "temp") { const room = get(f.roomId.value); const v = Number(f.value.value); const u = f.unit.value; if (f.value.value === "" || isNaN(v)) return; const c = u === "F" ? fToC(v) : v; const out = outRange(room, c); const action = f.action.value.trim();
    if (out && !action) { $("#tempMsg").textContent = `Está fuera de rango (${fmtT(c)}; rango ${rangeTxt(room)}). Anota la acción que tomaste.`; f.action.focus(); return; }
    Object.assign(rec, { roomId: room.id, valueC: c, entered: `${r1(v)} °${u}`, date: f.date.value || today(), time: f.time.value, by: f.by.value.trim(), action, out }); put(rec); S.settings.tempUnit = u; S.settings.tempBy = rec.by; persist();
    if (out) { put(newTask({ title: "Temperatura fuera de rango: " + room.name + " " + fmtT(c), area: "Logística y cadena de frío", priority: "Alta", due: today(), next: "Verificar que la cámara volvió al rango y evaluar el producto afectado", closeCriteria: "Cámara en rango confirmada y decisión sobre el producto registrada" })); closeSheet(); toast("Guardado. Se creó una tarea de seguimiento."); render(); return; } }
  else if (k === "insp") { const tpl = AU.inspections.find(x => x.id === rec.tpl); const ans = []; for (let i = 0; i < tpl.items.length; i++) { const a = (f.querySelector(`input[name=q${i}]:checked`) || {}).value; const note = f[`n${i}`].value.trim(); if (!a) { $("#inspMsg").textContent = `Falta responder el punto ${i + 1}.`; f.querySelector(`input[name=q${i}]`).focus(); return; } if (a === "No" && !note) { $("#inspMsg").textContent = `Escribe una nota en el punto ${i + 1}: qué viste.`; f[`n${i}`].focus(); return; } ans.push({ q: tpl.items[i], a, note }); }
    const ap = ans.filter(x => x.a !== "No aplica"); const nos = ans.filter(x => x.a === "No"); Object.assign(rec, { date: f.date.value || today(), by: f.by.value.trim(), answers: ans, score: ap.length ? Math.round((ap.length - nos.length) * 100 / ap.length) : 100, noCount: nos.length }); put(rec);
    nos.forEach(x => put(newTask({ title: "Corregir: " + x.q, area: rec.tpl === "seg" ? "Almacén e inventario" : "Calidad e inocuidad", priority: "Media", due: addDays(today(), 7), next: x.note, closeCriteria: "Corregido y verificado en el siguiente recorrido" })));
    closeSheet(); toast(nos.length ? `Recorrido guardado. ${nos.length} tarea${nos.length > 1 ? "s" : ""} creada${nos.length > 1 ? "s" : ""}.` : "Recorrido guardado. Todo cumple."); render(); return; }
  else if (k === "training") { const topic = f.topicSel.value === "otro" ? f.topicOther.value.trim() : f.topicSel.value; if (!topic) { $("#capMsg").textContent = "Elige o escribe el tema."; return; } const months = f.months.value === "" ? "" : Number(f.months.value); const date = f.date.value || today(); let expires = ""; if (months && date) { const d = parseD(date); d.setMonth(d.getMonth() + months); expires = isoD(d); }
    const base = { topic, date, months, expires, trainer: f.trainer.value.trim(), evidence: f.evidence.value.trim() }; const people = lines(f.person.value); if (!people.length) return;
    if (get(rec.id)) { Object.assign(rec, base, { person: people.join(", ") }); put(rec); } else people.forEach((p2, i) => put({ ...rec, ...base, id: i ? uid("cp") : rec.id, person: p2 }));
    closeSheet(); toast(people.length > 1 ? `${people.length} capacitaciones registradas.` : "Guardado."); render(); return; }
  else if (k === "truck") { Object.assign(rec, formFields(f, ["unit", "plate", "model", "vin6", "gvwr", "reefer", "regExp", "insExp", "annualInsp", "nextPm", "status", "notes", "gps"])); if (rec.gps && !safeUrl(rec.gps)) { toast("El enlace de GPS debe empezar con https://"); return; } put(rec); }
  else if (k === "fleetcfg") { Object.assign(rec, formFields(f, ["provider", "portal", "notes"])); if (rec.portal && !safeUrl(rec.portal)) { $("#gpsMsg").textContent = "El enlace debe empezar con https://"; return; } put(rec); }
  else if (k === "tinsp") { const ans = []; let crit = false; for (let i = 0; i < TR.truckCheck.length; i++) { const a = (f.querySelector(`input[name=q${i}]:checked`) || {}).value; const note = f[`n${i}`].value.trim(); if (!a) { $("#tiMsg").textContent = `Falta revisar el punto ${i + 1}.`; f.querySelector(`input[name=q${i}]`).focus(); return; } if (a === "Defecto" && !note) { $("#tiMsg").textContent = `Describe el defecto del punto ${i + 1}.`; f[`n${i}`].focus(); return; } if (a === "Defecto" && TR.truckCheck[i].crit) crit = true; ans.push({ q: TR.truckCheck[i].t, a, note }); }
    const bx = f.box.value; const boxC = bx === "" ? "" : (f.unit.value === "F" ? fToC(Number(bx)) : Number(bx)); const defs = ans.filter(a => a.a === "Defecto"); const tk = get(f.truckId.value);
    Object.assign(rec, { truckId: tk.id, type: (f.querySelector("input[name=type]:checked") || {}).value || "Antes del viaje", driver: f.driver.value.trim(), odo: f.odo.value, boxC, answers: ans, defects: defs.length }); put(rec); S.settings.lastDriver = rec.driver; persist();
    if (defs.length) { tk.status = crit ? "Fuera de servicio" : "Con defectos"; put(tk); defs.forEach(d => put(newTask({ title: `Reparar camión ${tk.unit}: ${d.q}`, area: "Logística y cadena de frío", priority: crit ? "Alta" : "Media", due: today(), next: d.note, closeCriteria: "Reparación hecha y certificada antes del siguiente viaje (registrar en Mantenimiento)" }))); }
    closeSheet(); toast(defs.length ? (crit ? `Camión ${tk.unit} fuera de servicio: defecto de seguridad. ` : "") + `${defs.length} tarea${defs.length > 1 ? "s" : ""} de reparación creada${defs.length > 1 ? "s" : ""}.` : "Inspección guardada. Sin defectos."); render(); return; }
  else if (k === "maint") { Object.assign(rec, formFields(f, ["truckId", "date", "type", "odo", "vendor", "cost", "desc", "nextDate"])); put(rec); const tk = get(rec.truckId); if (tk) { if (rec.type === "Inspección anual DOT" && (!tk.annualInsp || rec.date > tk.annualInsp)) tk.annualInsp = rec.date; if (rec.nextDate) tk.nextPm = rec.nextDate; if (f.fixed.checked) tk.status = "Activo"; put(tk); } }
  else if (k === "driver") { const isNew = !get(rec.id); Object.assign(rec, formFields(f, ["name", "status", "cdl", "licClass", "licExp", "medExp", "hireDate", "mvrDate", "reviewDate", "chqDate", "notes"]));
    put(rec); if (isNew && rec.status === "Candidato" && !rec.approvalId) { const ap = put({ id: uid("p"), kind: "approval", decision: "Aprobar la contratación del conductor: " + rec.name, options: ["Aprobar", "Aprobar con condiciones", "Aplazar", "Rechazar"], decider: "Los socios", area: "Logística y cadena de frío", followUp: addDays(today(), 7), status: "Pendiente", evidence: "", context: "Candidato a conductor. Revisar historial de manejo, licencia, certificado médico y, si maneja con CDL, prueba de drogas pre-empleo y consulta del Clearinghouse antes de decidir." }); rec.approvalId = ap.id; put(rec); closeSheet(); toast("Guardado. Se registró la decisión de contratación como pendiente para los socios."); render(); return; } }
  else if (k === "drvitems") { rec.items ||= {}; drvItems(rec).forEach(i => { rec.items[i.id] = { done: f[`c_${i.id}`].checked, date: f[`d_${i.id}`].value, note: f[`n_${i.id}`].value.trim() }; }); put(rec); }
  else if (k === "lotin") { Object.assign(rec, formFields(f, ["date", "product", "qty", "unit", "source", "sourceLoc", "tlc", "tlcSource", "docType", "doc", "notes"])); rec.ok = f.ok.checked; if (!rec.tlc) { rec.tlc = newTlc(rec.date); rec.tlcSource = rec.tlcSource || "Superior Herbs, Doral FL (asignado al recibir)"; } const tv = f.temp.value; rec.tempC = tv === "" ? "" : (f.tunit.value === "F" ? fToC(Number(tv)) : Number(tv)); put(rec); closeSheet(); toast("Recepción guardada. Lote " + rec.tlc); render(); return; }
  else if (k === "lotout") { Object.assign(rec, formFields(f, ["date", "product", "qty", "unit", "tlc", "customer", "customerLoc", "docType", "doc", "truck", "driver", "notes"])); const li = lotIns().find(x => x.tlc === rec.tlc); rec.tlcSource = li ? (li.tlcSource || li.source) : (rec.tlcSource || ""); const tv = f.temp.value; rec.tempC = tv === "" ? "" : (f.tunit.value === "F" ? fToC(Number(tv)) : Number(tv)); put(rec); if (!li) { closeSheet(); toast("Guardado. Ojo: ese código de lote no tiene recepción registrada."); render(); return; } }
  else if (k === "recall") { Object.assign(rec, { date: today(), lot: f.lot.value.trim(), minutes: Number(f.minutes.value) || 0, pct: Number(f.pct.value) || 0, notes: f.notes.value.trim() }); put(rec); sub.mock = null; }
  else if (k === "audit") { const o = formFields(f, ["status", "doc", "owner", "due", "notes"]); if (o.status === "No aplica" && !o.notes) { $("#auMsg").textContent = "Escribe por qué no aplica: el auditor lo va a preguntar."; f.notes.focus(); return; } Object.assign(rec, o); put(rec); }
  else if (k === "auditinfo") { Object.assign(rec, formFields(f, ["date", "certifier", "scope", "previous", "notes"])); put(rec); }
  else if (k === "prodnote") { Object.assign(rec, formFields(f, ["internalTemp", "packedLife", "notes", "validated"])); put(rec); }
  else if (k === "doc") { Object.assign(rec, formFields(f, ["title", "area", "status", "private", "content"])); put(rec); }
  closeSheet(); toast("Guardado."); render();
});

/* ---------- arranque ---------- */
load();
try { const v = sessionStorage.getItem("shmg.view"); if (v && VIEWS[v]) view = v; } catch (e) {}
render();
window.addEventListener("load", () => { initSync(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && sync.on) pull(); });
window.__shmg = { get S() { return S; }, render };
})();
