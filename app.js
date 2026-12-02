/* Horario 2027-1 — datos del Power BI de la EIA (consultado 30-nov-2026) + lógica */
"use strict";

const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DAYS_LONG = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/* slots: [día 0-5, hora inicio, hora fin] */
const SUBJECTS = [
  { id: "cib", name: "Ciberseguridad y Ciberdefensa", short: "Ciberseguridad", ab: "Ciber", lvl: 7, hue: 250, groups: [
    { id: "01", prof: "Juan Sebastián Velásquez Saavedra", room: "Aula Múltiple, Bloque B", slots: [[3, 16, 20]] },
    { id: "02", prof: "Juan Sebastián Velásquez Saavedra", room: "Sala de Reuniones 2C", slots: [[4, 14, 18]] }] },
  { id: "cdn", name: "Computación Distribuida y en la Nube", short: "Comp. Distribuida", ab: "Nube", lvl: 7, hue: 195, groups: [
    { id: "01", prof: "Widerman Stid Montoya Ramírez", room: "Lab. Configuración y Desarrollo", slots: [[0, 18, 20], [2, 18, 20]] }] },
  { id: "fep", name: "Formulación y Evaluación de Proyectos", short: "Formulación", ab: "Form.", lvl: 7, hue: 85, groups: [
    { id: "01", prof: "Juan Carlos Cubillos Escudero", room: "Aula 2.6 A", slots: [[0, 12, 14], [2, 12, 14]] },
    { id: "02", prof: "Juan Carlos Cubillos Escudero", room: "Aula 3.4C", slots: [[0, 10, 12], [2, 10, 12]] },
    { id: "03", prof: "Gabriel Jaime Osorio Florez", room: "Aula 3.5C", slots: [[1, 8, 10], [3, 8, 10]] },
    { id: "04", prof: "Gabriel Jaime Osorio Florez", room: "Aula 1.6 A", slots: [[1, 10, 12], [3, 10, 12]] }] },
  { id: "reg", name: "Regulación Tecnológica", short: "Regulación", ab: "Regul.", lvl: 7, hue: 330, groups: [
    { id: "01", prof: "Claudia Milena Giraldo Zuluaga", room: "Aula 1.5 A", slots: [[2, 14, 18]] }] },
  { id: "cc", name: "Competencias Ciudadanas", short: "Comp. Ciudadanas", ab: "Ciud.", lvl: 8, hue: 150, groups: [
    { id: "01", prof: "Andrés Felipe Noreña Henao", room: "Aula 1.4B", slots: [[1, 8, 10], [3, 8, 10]] },
    { id: "02", prof: "Andrés Felipe Noreña Henao", room: "Aula 1.4B", slots: [[1, 10, 12], [3, 10, 12]] },
    { id: "03", prof: "Ana Catalina Saldarriaga Giraldo", room: "Aula 3.3 A", slots: [[0, 8, 10], [2, 8, 10]] },
    { id: "04", prof: "Oscar Andrés Moreno Montoya", room: "Aula 2.5C", slots: [[0, 10, 12], [2, 10, 12]] },
    { id: "05", prof: "Diego Armando Sanchez Valencia", room: "Auditorio 1.C", slots: [[1, 10, 12], [3, 10, 12]] }] },
  { id: "pis", name: "Proyecto de Ingeniería de Sistemas y Computación", short: "Proyecto de Ingeniería", ab: "Proy.", lvl: 7, hue: 40, groups: [], manual: true }
];

/* ---------- estado ---------- */
const KEY = "eia-horario-2027-1";
let st = { sel: {}, manual: [], tab: null };
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
st.sel = st.sel || {}; st.manual = st.manual || [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

/* ---------- utilidades ---------- */
const $ = id => document.getElementById(id);
const fmt = h => String(h).padStart(2, "0") + ":00";
const overlap = (a, b) => a.some(x => b.some(y => x[0] === y[0] && x[1] < y[2] && y[1] < x[2]));
const cvar = s => `--h:${s.hue};--c:oklch(82% .115 ${s.hue})`;
const whenText = slots => {
  const by = {};
  slots.forEach(s => (by[s[1] + "-" + s[2]] ??= []).push(s));
  return Object.values(by).map(a => a.map(s => DAYS[s[0]]).join(" · ") + " " + a[0][1] + "–" + a[0][2]).join(" · ");
};
function groupsOf(sub) {
  if (sub.manual) return st.manual.length ? [{ id: "M", prof: "Horario manual", room: "", slots: st.manual.map(m => [m.d, m.s, m.e, m.room]) }] : [];
  return sub.groups;
}
function selectedList() {
  return SUBJECTS.map(s => { const g = groupsOf(s).find(g => g.id === st.sel[s.id]); return g ? { sub: s, g } : null; }).filter(Boolean);
}
/* "Juan Sebastián Velásquez Saavedra" → "Juan Velásquez" */
const shortProf = n => { const w = n.split(" "); return w.length >= 4 ? w[0] + " " + w[2] : w.length === 3 ? w[0] + " " + w[1] : n; };
const conflictsFor =(sub, g, sel) => sel.filter(x => x.sub.id !== sub.id && overlap(g.slots, x.g.slots)).map(x => x.sub);
/* rango de horas visible: cubre todos los grupos de la oferta (8–20) y se amplía si agregas algo manual */
function range() {
  let a = 8, b = 20;
  st.manual.forEach(m => { a = Math.min(a, m.s); b = Math.max(b, m.e); });
  return { H0: a, H1: b };
}

/* bloques por día, con columnas lado a lado y cruces marcados */
function layoutDays() {
  const sel = selectedList();
  const byDay = DAYS.map(() => []);
  sel.forEach(x => x.g.slots.forEach(sl => byDay[sl[0]].push({ sub: x.sub, g: x.g, s: sl[1], e: sl[2], room: sl[3] || x.g.room })));
  byDay.forEach(list => {
    list.forEach(a => { a.clash = list.some(b => b !== a && a.s < b.e && b.s < a.e); });
    list.sort((a, b) => a.s - b.s);
    const cols = [];
    list.forEach(a => { let c = 0; while (cols[c] && cols[c] > a.s) c++; a.col = c; cols[c] = a.e; });
    list.forEach(a => { const grp = list.filter(b => a.s < b.e && b.s < a.e); a.n = Math.max(...grp.map(b => b.col)) + 1; });
  });
  return { sel, byDay };
}

/* ---------- panel de materias ---------- */
function renderSubjects() {
  const sel = selectedList();
  $("subjects").innerHTML = SUBJECTS.map(s => {
    const gs = groupsOf(s);
    const chosen = st.sel[s.id];
    const body = s.manual
      ? `<span class="badge">Aún no aparece en el Power BI</span><div class="groups">${gs.map(g => gBtn(s, g, sel)).join("")}</div>${manualForm()}`
      : `<div class="groups">${gs.map(g => gBtn(s, g, sel)).join("")}</div>`;
    return `<article class="card ${s.manual && !gs.length ? "pending" : ""}" style="${cvar(s)}">
      <div class="card-h"><span class="swatch"></span><h4>${s.name}</h4>
        ${chosen ? `<span class="pick">${chosen === "M" ? "Man." : "G" + chosen}</span>` : ""}<span class="lvl" title="Nivel ${s.lvl}">N${s.lvl}</span></div>${body}</article>`;
  }).join("");
}
function gBtn(s, g, sel) {
  const on = st.sel[s.id] === g.id;
  const cl = on ? [] : conflictsFor(s, g, sel);
  return `<button type="button" class="g ${cl.length ? "clash" : ""}" data-s="${s.id}" data-g="${g.id}" aria-pressed="${on}">
    <span class="gn">${g.id === "M" ? "Man." : "G" + g.id}</span>
    <span class="when">${whenText(g.slots)}</span>
    <span class="rm">${g.room}</span>
    <span class="who">${g.prof}</span>
    ${cl.length ? `<span class="warn">Cruza con ${cl.map(c => c.short).join(", ")}</span>` : ""}
  </button>`;
}
function manualForm() {
  const opts = (from, to, sel) => { let o = ""; for (let i = from; i <= to; i++) o += `<option value="${i}" ${i === sel ? "selected" : ""}>${fmt(i)}</option>`; return o; };
  return `<details style="margin-top:8px" ${st.manual.length ? "open" : ""}><summary>Agregar bloque de horario</summary>
    <div class="manual">
      <label for="m-d">Día<select id="m-d">${DAYS_LONG.map((d, i) => `<option value="${i}">${d}</option>`).join("")}</select></label>
      <label for="m-r">Salón (opcional)<input type="text" id="m-r" placeholder="Aula 2.1 A"></label>
      <label for="m-s">Desde<select id="m-s">${opts(6, 21, 8)}</select></label>
      <label for="m-e">Hasta<select id="m-e">${opts(7, 22, 10)}</select></label>
      <div class="wide"><button class="btn primary sm2" id="m-add" type="button">Agregar bloque</button></div>
    </div>
    ${st.manual.length ? `<ul class="slotlist">${st.manual.map((m, i) => `<li><span>${DAYS_LONG[m.d]} ${fmt(m.s)}–${fmt(m.e)}${m.room ? " · " + m.room : ""}</span><button type="button" data-rm="${i}" aria-label="Quitar bloque">Quitar</button></li>`).join("")}</ul>` : ""}
  </details>`;
}

/* ---------- semana (se ajusta al alto disponible con porcentajes) ---------- */
let fresh = true;
function renderWeek(byDay, sel) {
  const { H0, H1 } = range(), N = H1 - H0;
  const pct = h => ((h - H0) / N * 100).toFixed(3) + "%";
  let html = `<div></div>` + DAYS_LONG.map((d, i) =>
    `<div class="dh ${byDay[i].length ? "" : "free"}">${DAYS[i]}<span>${byDay[i].length ? byDay[i].length + (byDay[i].length === 1 ? " clase" : " clases") : "libre"}</span></div>`).join("");
  html += `<div class="hours" style="--n:${N}">` + Array.from({ length: N - 1 }, (_, i) => `<b style="top:${pct(H0 + i + 1)}">${fmt(H0 + i + 1)}</b>`).join("") + `</div>`;
  byDay.forEach((list, di) => {
    html += `<div class="col ${di === 5 ? "sat" : ""}" data-d="${di}" style="--n:${N}">` +
      (di === 2 && !sel.length ? `<div class="empty-hint">Elige un grupo por materia</div>` : "") +
      list.map(a => `<div class="blk ${a.clash ? "clash" : ""}" style="${cvar(a.sub)};top:calc(${pct(a.s)} + 1px);height:calc(${((a.e - a.s) / N * 100).toFixed(3)}% - 3px);left:calc(${(a.col / a.n * 100).toFixed(2)}% + 2px);width:calc(${(100 / a.n).toFixed(2)}% - 4px);${fresh ? "" : "animation:none"}" title="${a.sub.name}${a.g.id !== "M" ? " · " + a.g.prof : ""} · ${a.room || ""}">
        <b class="nm">${a.sub.name}</b><b class="ab">${a.sub.ab}</b>
        <div class="m"><span>${a.s}–${a.e}</span>${a.g.id === "M" ? "" : `<span class="pf">${shortProf(a.g.prof)}</span>`}<span class="rm">${a.g.id === "M" ? "" : "G" + a.g.id + " · "}${a.room || ""}</span></div></div>`).join("") + `</div>`;
  });
  $("week").innerHTML = html;
  fresh = false;
  $("legend").innerHTML = SUBJECTS.map(s => `<span style="${cvar(s)}"><i></i>${s.short}</span>`).join("");
}

/* vista previa al pasar el mouse sobre un grupo */
function ghost(sub, g) {
  clearGhost();
  if (!g) return;
  const { H0, H1 } = range(), N = H1 - H0;
  const sel = selectedList().filter(x => x.sub.id !== sub.id);
  g.slots.forEach(sl => {
    const col = document.querySelector(`.col[data-d="${sl[0]}"]`);
    if (!col) return;
    const d = document.createElement("div");
    d.className = "ghost" + (sel.some(x => overlap([sl], x.g.slots)) ? " clash" : "");
    d.style.cssText = `${cvar(sub)};top:calc(${((sl[1] - H0) / N * 100).toFixed(3)}% + 1px);height:calc(${((sl[2] - sl[1]) / N * 100).toFixed(3)}% - 3px)`;
    col.appendChild(d);
  });
}
const clearGhost = () => document.querySelectorAll(".ghost").forEach(n => n.remove());

/* ---------- métricas ---------- */
function metrics(byDay) {
  let hrs = 0, clashes = 0, first = null, last = null;
  byDay.forEach(l => {
    l.forEach(a => { hrs += a.e - a.s; first = first === null ? a.s : Math.min(first, a.s); last = last === null ? a.e : Math.max(last, a.e); });
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i].s < l[j].e && l[j].s < l[i].e) clashes++;
  });
  return { hrs, clashes, first, last, days: byDay.filter(l => l.length).length, free: DAYS_LONG.filter((d, i) => !byDay[i].length) };
}
function renderStats(byDay, sel) {
  const m = metrics(byDay);
  $("stats").innerHTML =
    `<div class="stat"><p class="k">Materias</p><p class="v">${sel.length}<small>de ${SUBJECTS.length}</small></p></div>` +
    `<div class="stat ${m.clashes ? "bad" : sel.length ? "good" : ""}"><p class="k">Cruces</p><p class="v">${m.clashes || (sel.length ? "Ninguno" : "—")}</p></div>` +
    `<div class="stat"><p class="k">Horas / semana</p><p class="v">${m.hrs}<small>h</small></p></div>` +
    `<div class="stat"><p class="k">Días en campus</p><p class="v">${m.days}<small>de 6</small></p></div>`;
  const ns = $("navStatus");
  ns.className = "status " + (m.clashes ? "bad" : sel.length ? "ok" : "");
  ns.textContent = m.clashes ? `${m.clashes} ${m.clashes === 1 ? "cruce" : "cruces"}` : sel.length ? `${sel.length}/${SUBJECTS.length} · sin cruces` : `0/${SUBJECTS.length} elegidas`;
  $("tabCount").textContent = `${sel.length}/${SUBJECTS.length}`;
}

/* ---------- combinaciones sin cruce ---------- */
function combos() {
  const subs = SUBJECTS.filter(s => groupsOf(s).length);
  const out = [];
  (function rec(i, pick) {
    if (i === subs.length) { out.push(pick.slice()); return; }
    for (const g of groupsOf(subs[i])) {
      if (pick.every(p => !overlap(p.g.slots, g.slots))) { pick.push({ sub: subs[i], g }); rec(i + 1, pick); pick.pop(); }
    }
  })(0, []);
  const total = subs.reduce((n, s) => n * groupsOf(s).length, 1);
  const score = c => {
    const by = DAYS.map(() => []);
    c.forEach(x => x.g.slots.forEach(s => by[s[0]].push(s)));
    let gaps = 0;
    by.forEach(l => { l.sort((a, b) => a[1] - b[1]); for (let i = 1; i < l.length; i++) gaps += Math.max(0, l[i][1] - l[i - 1][2]); });
    return by.filter(l => l.length).length * 100 + gaps;
  };
  out.sort((a, b) => score(a) - score(b));
  return { out, total };
}
function renderCombo() {
  const { out, total } = combos();
  const el = $("combo");
  if (!out.length) { el.innerHTML = `<p><b>Ninguna combinación evita los cruces.</b></p>`; return; }
  const b = out[0];
  el.innerHTML = `<p title="${b.map(x => x.sub.short + " G" + x.g.id).join(" · ")}"><b>${out.length} de ${total}</b> combinaciones sin cruce<span class="full"> · la más compacta usa menos días y menos huecos</span></p>
    <button class="btn" id="best" type="button">Usar la más compacta</button>`;
  $("best").onclick = () => { b.forEach(x => st.sel[x.sub.id] = x.g.id); save(); render(); };
}

/* ---------- resumen de texto ---------- */
function summaryText() {
  const sel = selectedList();
  if (!sel.length) return "Horario 2027-1: sin materias elegidas";
  return "Horario 2027-1\n" + sel.map(x => `${x.sub.name} (G${x.g.id}): ${whenText(x.g.slots)}${x.g.room ? " · " + x.g.room : ""}`).join("\n");
}

/* ---------- exportar PNG ---------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function wrap(ctx, text, maxW) {
  const words = text.split(" "), lines = []; let cur = "";
  for (const w of words) { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
async function exportPNG() {
  try { await Promise.all([document.fonts.load('800 80px "Bricolage Grotesque"'), document.fonts.load('600 18px "Bricolage Grotesque"'), document.fonts.load('400 16px "DM Sans"'), document.fonts.load('400 16px "JetBrains Mono"')]); } catch (e) {}
  const { sel, byDay } = layoutDays(), m = metrics(byDay), { H0, H1 } = range(), N = H1 - H0;
  const DISP = '"Bricolage Grotesque","Segoe UI",sans-serif', SANS = '"DM Sans","Segoe UI",sans-serif', MONO = '"JetBrains Mono",Consolas,monospace';
  const W = 1600, padX = 64, top = 236, rowH = 58, gridH = N * rowH;
  const legendH = sel.length ? 64 + sel.length * 40 : 0;
  const H = top + gridH + 40 + legendH + 64;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  c.fillStyle = "#0c1211"; c.fillRect(0, 0, W, H);

  // título
  c.textBaseline = "alphabetic";
  c.font = `800 88px ${DISP}`; c.fillStyle = "#ece8df"; c.fillText("Horario", padX, 130);
  const tw = c.measureText("Horario ").width;
  c.strokeStyle = "#ece8df"; c.lineWidth = 2.5; c.strokeText("2027–1", padX + tw, 130);
  c.font = `400 22px ${SANS}`; c.fillStyle = "#a9b2ad"; c.fillText("Universidad EIA · Ingeniería de Sistemas y Computación", padX, 172);
  c.textAlign = "right"; c.font = `500 20px ${MONO}`; c.fillStyle = "#ece8df";
  c.fillText(`${sel.length} materias · ${m.hrs} h/semana · ${m.days} días en campus`, W - padX, 112);
  c.fillStyle = m.clashes ? "#ff8c7c" : "#8fd3a8";
  c.fillText(m.clashes ? `${m.clashes} cruce${m.clashes > 1 ? "s" : ""}` : (sel.length ? "Sin cruces" : "Sin selección"), W - padX, 146);
  c.textAlign = "left";

  // grilla
  const gx = padX + 64, gw = W - padX - gx, colW = gw / 6;
  c.strokeStyle = "rgba(236,232,223,.10)"; c.lineWidth = 1;
  for (let i = 0; i <= N; i++) {
    const y = top + i * rowH + .5;
    c.beginPath(); c.moveTo(gx, y); c.lineTo(gx + gw, y); c.stroke();
    if (i > 0 && i < N) { c.font = `400 15px ${MONO}`; c.fillStyle = "#8a948f"; c.textAlign = "right"; c.fillText(fmt(H0 + i), gx - 14, y + 5); }
  }
  c.textAlign = "left";
  DAYS_LONG.forEach((d, i) => {
    const x = gx + i * colW;
    c.strokeStyle = "rgba(236,232,223,.06)"; c.beginPath(); c.moveTo(x + .5, top); c.lineTo(x + .5, top + gridH); c.stroke();
    c.font = `500 20px ${MONO}`; c.fillStyle = byDay[i].length ? "#ece8df" : "#8a948f"; c.fillText(d, x + 12, top - 30);
    c.font = `400 15px ${SANS}`; c.fillStyle = "#8a948f"; c.fillText(byDay[i].length ? `${byDay[i].length} clase${byDay[i].length > 1 ? "s" : ""}` : "libre", x + 12, top - 10);
  });

  // bloques
  byDay.forEach((list, di) => list.forEach(a => {
    const bw = (colW - 8) / a.n, x = gx + di * colW + 4 + a.col * bw, y = top + (a.s - H0) * rowH + 2, w = bw - 4, h = (a.e - a.s) * rowH - 4;
    if (a.clash) { c.fillStyle = "#ff8c7c"; } else c.fillStyle = `oklch(82% .115 ${a.sub.hue})`;
    rr(c, x, y, w, h, 10); c.fill();
    c.save(); rr(c, x, y, w, h, 10); c.clip();
    c.fillStyle = a.clash ? "#2a1411" : `oklch(22% .05 ${a.sub.hue})`;
    c.font = `600 18px ${DISP}`;
    let ty = y + 26;
    wrap(c, a.sub.name, w - 20).slice(0, 3).forEach(l => { c.fillText(l, x + 10, ty); ty += 21; });
    c.font = `400 14px ${MONO}`; ty += 4;
    if (ty + 14 < y + h) { c.fillText(`${a.s}–${a.e}`, x + 10, ty); ty += 18; }
    if (ty + 8 < y + h) wrap(c, `${a.g.id === "M" ? "" : "G" + a.g.id + " · "}${a.room || ""}`, w - 20).slice(0, 2).forEach(l => { if (ty < y + h - 4) { c.fillText(l, x + 10, ty); ty += 18; } });
    c.restore();
  }));
  if (!sel.length) { c.font = `400 22px ${SANS}`; c.fillStyle = "#8a948f"; c.textAlign = "center"; c.fillText("Aún no hay grupos elegidos", gx + gw / 2, top + gridH / 2); c.textAlign = "left"; }

  // leyenda con grupo, profesor y salón
  let ly = top + gridH + 56;
  if (sel.length) {
    c.font = `500 15px ${MONO}`; c.fillStyle = "#8a948f"; c.fillText("Grupos elegidos", padX, ly); ly += 30;
    sel.forEach(x => {
      c.fillStyle = `oklch(82% .115 ${x.sub.hue})`; rr(c, padX, ly - 15, 14, 14, 3); c.fill();
      c.fillStyle = "#ece8df"; c.font = `600 19px ${DISP}`; c.fillText(x.sub.name, padX + 28, ly);
      const nw = c.measureText(x.sub.name).width;
      c.fillStyle = "#a9b2ad"; c.font = `400 17px ${SANS}`;
      c.fillText(`  G${x.g.id} · ${whenText(x.g.slots)}${x.g.prof && x.g.id !== "M" ? " · " + x.g.prof : ""}${x.g.room ? " · " + x.g.room : ""}`, padX + 28 + nw, ly);
      ly += 40;
    });
  }
  c.font = `400 14px ${SANS}`; c.fillStyle = "#8a948f"; c.fillText("Datos: Power BI de horarios de la EIA, consultado el 30-nov-2026. Verifica en la matrícula oficial.", padX, H - 32);

  cv.toBlob(b => {
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = "horario-2027-1.png";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/png");
}

/* ---------- pestañas (móvil) ---------- */
function setTab(t) {
  $("app").dataset.tab = t; st.tab = t; save();
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.go === t)));
}

function render() {
  const { sel, byDay } = layoutDays();
  renderSubjects();
  renderWeek(byDay, sel);
  renderStats(byDay, sel);
  renderCombo();
}

/* ---------- eventos ---------- */
document.addEventListener("click", e => {
  const g = e.target.closest(".g");
  if (g) {
    const side = $("side"), top = side.scrollTop;
    const s = g.dataset.s, id = g.dataset.g; st.sel[s] = st.sel[s] === id ? undefined : id; save(); render();
    side.scrollTop = top; return;
  }
  if (e.target.id === "m-add") {
    const d = +$("m-d").value, s = +$("m-s").value, en = +$("m-e").value, room = $("m-r").value.trim();
    if (en <= s) { alert("La hora final debe ser mayor que la inicial."); return; }
    st.manual.push({ d, s, e: en, room }); st.sel.pis = "M"; save(); render(); return;
  }
  const rm = e.target.closest("[data-rm]");
  if (rm) { st.manual.splice(+rm.dataset.rm, 1); if (!st.manual.length) delete st.sel.pis; save(); render(); return; }
  const tab = e.target.closest("[data-go]");
  if (tab) setTab(tab.dataset.go);
});
const hov = el => { const b = el.closest && el.closest(".g"); if (!b) return null; const s = SUBJECTS.find(x => x.id === b.dataset.s); return { s, g: groupsOf(s).find(g => g.id === b.dataset.g), on: b.getAttribute("aria-pressed") === "true" }; };
document.addEventListener("mouseover", e => { const x = hov(e.target); if (x && !x.on) ghost(x.s, x.g); });
document.addEventListener("mouseout", e => { if (e.target.closest && e.target.closest(".g")) clearGhost(); });
document.addEventListener("focusin", e => { const x = hov(e.target); if (x && !x.on) ghost(x.s, x.g); });
document.addEventListener("focusout", clearGhost);
$("reset").onclick = () => { st.sel = {}; save(); render(); };
$("png").onclick = exportPNG;
$("info").onclick = () => $("infoDlg").showModal();
$("navStatus").onclick = () => setTab($("app").dataset.tab === "horario" ? "materias" : "horario");
$("copy").onclick = async () => {
  const msg = $("copyMsg");
  try { await navigator.clipboard.writeText(summaryText()); msg.textContent = "Resumen copiado"; }
  catch (e) { msg.textContent = "No se pudo copiar"; }
  setTimeout(() => msg.textContent = "", 2200);
};

setTab(st.tab || (selectedList().length ? "horario" : "materias"));
render();
