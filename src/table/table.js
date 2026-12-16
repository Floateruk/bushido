/* ---------- Table: a 24" x 24" battlefield for scenarios, terrain and deployment ----------
   Coordinates are inches from the bottom-left corner, y up; your side (F, blue) deploys along the bottom,
   the opponent (E, red) along the top. Facing is in degrees clockwise, 0 = towards the top edge.
   Built for a laptop: drag to move, mouse wheel or Q/E to turn, Delete to remove, M for the ruler. */
const TBLKEY = "bushido-table-v1";
let TBL;
let lastSelShown = null;                         /* current table, loaded on first use */
let tSetup = null;               /* setup form choices */
let tSel = null, tArm = null, tTool = null, tRuler = null, tDrag = null, tHover = null, tMsg = "", tConfirm = null;
const TBYID = Object.fromEntries(TERRAIN.map(t => [t.id, t]));
/* Faction terrain: pieces you make yourself, always exactly a playing card (3.5" x 2.5"). Kept in
   bushido-terrain-v1 on this device; a table carries the definitions of the ones placed, so they also show on other devices. */
const FACTION_KEY = "bushido-terrain-v1";
let customLib = null, tfOpen = false;
document.addEventListener("toggle", e => { if (e.target.classList && e.target.classList.contains("tfaction")) tfOpen = e.target.open; }, true);
/* Panels the player opens or shuts stay that way when the table redraws (keyed by data-fold) */
const tFold = {};
const foldOpen = (k, dflt) => (k in tFold ? tFold[k] : dflt) ? "open" : "";
document.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.fold; if (k) tFold[k] = e.target.open; }, true);
const customList = () => customLib || (customLib = load(FACTION_KEY, []));
function regCustom(d) { TBYID[d.id] = { note: "", ...d, theme: "faction", shape: "rect", w: 3.5, h: 2.5, restricted: d.passage === "Impassable" }; }
function regAllCustom() { customList().forEach(regCustom); ((TBL && TBL.customTerrain) || []).forEach(regCustom); }
const SCN = id => SCENARIOS.find(s => s.id === id);
const SIZE_BASE = { Tiny: 30, Small: 30, Medium: 40, Large: 50, Huge: 60 };
const rad = d => d * Math.PI / 180;
const r1 = n => Math.round(n * 10) / 10;
const pick = a => a[Math.floor(Math.random() * a.length)];
/* Undo: every save that changed the table keeps the state before it (this device, until the page is closed) */
let tHist = [], tLast = null;
const tSnap = () => JSON.stringify(TBL, (k, v) => k === "updated" ? undefined : v);
function tSave() {
  if (!TBL) return;
  const cur = tSnap();
  if (tLast !== null && cur !== tLast) { tHist.push(tLast); if (tHist.length > 100) tHist.shift(); }
  tLast = cur;
  TBL.id = "current"; TBL.updated = Date.now(); store(TBLKEY, TBL); window.Sync?.pushTable?.(TBL);
}
function tHistReset() { tHist = []; tLast = null; }
function tUndoStep() {
  if (!tHist.length) return;
  TBL = JSON.parse(tHist.pop()); tLast = tSnap();
  tSel = tSel && itemOf(tSel.kind, tSel.id) ? tSel : null; tArm = tRuler = null;
  TBL.id = "current"; TBL.updated = Date.now(); store(TBLKEY, TBL); window.Sync?.pushTable?.(TBL); renderTable();
}

/* ---------- Geometry ---------- */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function segPoint(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
function segsCross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}
const segSeg = (a, b, c, d) => segsCross(a, b, c, d) ? 0 : Math.min(segPoint(a, c, d), segPoint(b, c, d), segPoint(c, a, b), segPoint(d, a, b));
function inPoly(p, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if ((P[i].y > p.y) !== (P[j].y > p.y) && p.x < (P[j].x - P[i].x) * (p.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) inside = !inside;
  return inside;
}
const edges = P => P.map((p, i) => [p, P[(i + 1) % P.length]]);
function polyPoly(P, Q) {
  if (inPoly(P[0], Q) || inPoly(Q[0], P)) return 0;
  let m = Infinity;
  for (const [a, b] of edges(P)) for (const [c, d] of edges(Q)) m = Math.min(m, segSeg(a, b, c, d));
  return m;
}
const polyPoint = (P, p) => inPoly(p, P) ? 0 : Math.min(...edges(P).map(([a, b]) => segPoint(p, a, b)));
const polyCircle = (P, c, r) => polyPoint(P, c) - r;              /* negative when overlapping */
const polySeg = (P, a, b) => (inPoly(a, P) || inPoly(b, P)) ? 0 : Math.min(...edges(P).map(([c, d]) => segSeg(a, b, c, d)));
function terrPoly(t) {
  const d = TBYID[t.typeId], w = d.w / 2, h = d.h / 2, c = Math.cos(rad(t.rot)), s = Math.sin(rad(t.rot));
  const local = d.shape === "rect" ? [[-w, -h], [w, -h], [w, h], [-w, h]]
    : Array.from({ length: 20 }, (_, i) => [w * Math.cos(i * Math.PI / 10), h * Math.sin(i * Math.PI / 10)]);
  return local.map(([px, py]) => ({ x: t.x + px * c + py * s, y: t.y - px * s + py * c }));
}
const mirror = p => ({ x: 24 - p.x, y: 24 - p.y });

/* ---------- Deployment zones ---------- */
/* For side F; side E is the same rotated 180°. area: polygon for "within the zone"; edges: table edges inside the zone. */
function deployGeom(type) {
  if (type === "cornerSquare") return { area: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 6 }, { x: 0, y: 6 }], edges: [[{ x: 0, y: 0 }, { x: 6, y: 0 }], [{ x: 0, y: 0 }, { x: 0, y: 6 }]] };
  if (type === "cornerEdge") return { area: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 8 }, { x: 0, y: 8 }], edges: [[{ x: 0, y: 0 }, { x: 8, y: 0 }], [{ x: 0, y: 0 }, { x: 0, y: 8 }]] };
  return { area: [{ x: 0, y: 0 }, { x: 24, y: 0 }, { x: 24, y: 1 }, { x: 0, y: 1 }], edges: [[{ x: 0, y: 0 }, { x: 24, y: 0 }]] };
}
function sideGeom(side) {
  const g = deployGeom(TBL.deployment);
  return side === "F" ? g : { area: g.area.map(mirror), edges: g.edges.map(([a, b]) => [mirror(a), mirror(b)]) };
}
/* Is a model legally deployed for its side? */
function deployedOK(m, side) {
  const p = side === "F" ? m : mirror(m), r = m.r, e = 0.06;
  if (TBL.deployment === "cornerSquare") return p.x - r >= -e && p.y - r >= -e && p.x + r <= 6 + e && p.y + r <= 6 + e;
  if (TBL.deployment === "cornerEdge") return (p.x - r <= e && p.y <= 8) || (p.y - r <= e && p.x <= 8);
  return p.y - r <= e;
}

/* ---------- Terrain rules (pack p.19) ---------- */
const tRad = t => Math.hypot(TBYID[t.typeId].w, TBYID[t.typeId].h) / 2;
/* first = stop at the first problem (the generator only needs yes/no) */
function terrainProblems(t, others, first = false) {
  const P = terrPoly(t), d = TBYID[t.typeId], R = tRad(t), out = [];
  const add = m => { out.push(m); return first; };
  if (P.some(p => p.x < -0.01 || p.y < -0.01 || p.x > 24.01 || p.y > 24.01) && add("Goes past the table edge")) return out;
  for (const side of ["F", "E"]) {
    const g = sideGeom(side);
    if (g.edges.some(([a, b]) => segPoint(t, a, b) - R < 3 && polySeg(P, a, b) < 3)) { if (add("Closer than 3\" to a table edge inside a deployment zone")) return out; break; }
  }
  for (const o of TBL.objectives) {
    if (dist(o, t) - R - objR() >= 3) continue;
    const gap = polyCircle(P, o, objR());
    if (gap < 0.01) { if (add("Overlaps a scenario objective")) return out; }
    else if (d.restricted && gap < 3 && add("Restricted terrain within 3\" of a scenario objective")) return out;
  }
  if (d.restricted) {
    if (TBL.zones.some(z => polyCircle(P, z, z.d / 2) < 0) && add("Restricted terrain inside a scenario zone")) return out;
    if (["F", "E"].some(s => polyPoly(P, sideGeom(s).area) === 0) && add("Restricted terrain inside a deployment zone")) return out;
  }
  /* the 3" gap is a pool terrain rule; warband terrain (Shiho Errata pieces) only must not overlap */
  for (const o of others) if (o.id !== t.id && d.theme !== "warband" && TBYID[o.typeId].theme !== "warband" && dist(o, t) - R - tRad(o) < 3 && polyPoly(P, terrPoly(o)) < 3) { out.push(`Closer than 3" to ${TBYID[o.typeId].name}`); break; }
  return [...new Set(out)];
}
const objR = () => OBJ_SIZE_MM[TBL.objSize || "small"] / 25.4 / 2;

/* Try several whole layouts and keep the first (or fullest) that fits every requested piece */
function generateTerrain() {
  let best = null;
  for (let i = 0; i < 25; i++) {
    const r = layoutTerrain();
    if (!best || r.placed.length > best.placed.length) best = r;
    if (!r.missed.length) break;
  }
  TBL.terrain = best.placed;
  tMsg = best.missed.length ? `Placed ${best.placed.length} pieces. No legal space left for: ${best.missed.join(", ")}.` : `Placed ${best.placed.length} terrain pieces following the setup rules.`;
}
function layoutTerrain() {
  const themes = TBL.themes.length ? TBL.themes : Object.keys(TERRAIN_THEMES);
  const pool = TERRAIN.filter(t => themes.includes(t.theme));
  const want = TBL.count;
  /* The rulebook recommends one of each of these, then other pieces (p.76) */
  const picks = [];
  const take = f => { const c = pool.filter(t => f(t) && !picks.includes(t)); if (c.length) picks.push(pick(c)); };
  take(t => t.passage === "Impassable" && t.visibility === "Blocking" && t.size === "Huge");
  take(t => t.passage === "Difficult" && t.visibility === "Clear" && t.size === "Zero");
  take(t => t.visibility === "Obscuring");
  while (picks.length < want) { const rest = pool.filter(t => !picks.includes(t)); picks.push(pick(rest.length ? rest : pool)); }
  const placed = [], missed = [], used = new Set();
  const quad = p => (p.x >= 12 ? 1 : 0) + (p.y >= 12 ? 2 : 0);
  const tryPlace = def => {
    const R = Math.hypot(def.w, def.h) / 2;
    for (let i = 0; i < 220; i++) {
      const counts = [0, 0, 0, 0]; placed.forEach(p => counts[quad(p)]++);
      const min = Math.min(...counts), q = pick([0, 1, 2, 3].filter(k => counts[k] === min || i > 120));
      const x = (q % 2 ? 12 : 0) + Math.random() * 12, y = (q >= 2 ? 12 : 0) + Math.random() * 12;
      const t = { id: "t" + uid(), typeId: def.id, x: Math.min(24 - R * 0.6, Math.max(R * 0.6, x)), y: Math.min(24 - R * 0.6, Math.max(R * 0.6, y)), rot: 15 * Math.floor(Math.random() * 12) };
      if (!terrainProblems(t, placed, true).length) return t;
    }
    return null;
  };
  /* Big pieces first, so the smaller ones fill the gaps */
  picks.sort((a, b) => b.w * b.h - a.w * a.h);
  for (const def of picks) {
    let t = tryPlace(def);
    if (!t) {
      /* No room for this one: try other pieces from the chosen themes, smallest first */
      const alts = pool.filter(x => x.id !== def.id && !used.has(x.id) && x.w * x.h <= def.w * def.h).sort((a, b) => a.w * a.h - b.w * b.h);
      for (const alt of alts.slice(0, 6)) { t = tryPlace(alt); if (t) break; }
    }
    if (t) { placed.push(t); used.add(t.typeId); } else missed.push(def.name);
  }
  return { placed, missed };
}

/* ---------- Building a table from the setup choices ---------- */
function modelsFromWb(wb, ids) {
  return (wb ? wb.models : []).map((d, i) => {
    const sb = (d.stats && d.stats.size) || "";
    const size = (sb.match(/Tiny|Small|Medium|Large|Huge/i) || ["Small"])[0];
    const sizeCap = size[0].toUpperCase() + size.slice(1).toLowerCase();
    const base = +((sb.match(/(\d+)\s*mm/i) || [])[1] || SIZE_BASE[sizeCap] || 30);
    return { id: (ids && ids[i]) || "m" + uid(), name: d.name, card: d.card || "", size: sizeCap, base, r: base / 25.4 / 2, x: 0, y: 0, facing: 0, where: "tray",
      flank: /\bFlank\b/.test(d.traits || ""), ghost: GHOST_RE.test(d.traits || ""), scout: (d.traits || "").match(/Scout \(?[\d\/"”]+\)?/)?.[0] || "", vim: false };
  });
}
function newTable(c) {
  const s = SCN(c.scenario);
  const tg = c.testId ? findTest(c.testId) : null;
  /* From a test: its models (same ids, so wounds, Ki and states link up) */
  const fromTest = s => ({ models: tg.sides[s].models.map(x => x.def) });
  const you = tg ? { ...fromTest("F"), name: tg.sides.F.name } : WB[c.you], them = tg ? { ...fromTest("E"), name: tg.sides.E.name } : WB[c.them];
  TBL = {
    id: "tb" + uid(), created: Date.now(), updated: Date.now(),
    scenarioId: s.id, deployment: s.deployment || c.deployment, objSize: s.objSize === "choice" ? c.objSize : "small",
    vimType: s.vim ? c.vim : "", step: "setup", themes: Object.keys(TERRAIN_THEMES), count: 10,
    objectives: s.objectives.map((o, i) => ({ id: "o" + i, x: o.x, y: o.y, align: o.align })),
    zones: s.zones.map((z, i) => ({ id: "z" + i, ...z })),
    terrain: [], checks: { 3: true },
    testId: tg ? tg.id : null,
    sides: { F: { wbId: tg ? tg.sides.F.wbId : c.you, name: you ? you.name : "Your warband", models: modelsFromWb(you, tg && tg.sides.F.models.map(x => x.id)) },
             E: { wbId: tg ? tg.sides.E.wbId : c.them, name: them ? them.name : "Opponent", models: modelsFromWb(them, tg && tg.sides.E.models.map(x => x.id)) } }
  };
  tSel = tArm = tRuler = null; tTool = null; tMsg = "";
  tHistReset(); tSave();
}
function swapZones() {
  /* Player 2 chose the other deployment zone: turn the battlefield around (scenario layouts are symmetric) */
  for (const o of TBL.objectives) { Object.assign(o, mirror(o)); o.align = { F: "E", E: "F", N: "N" }[o.align]; }
  for (const z of TBL.zones) { Object.assign(z, mirror(z)); z.align = { F: "E", E: "F", N: "N" }[z.align]; }
  for (const t of TBL.terrain) { Object.assign(t, mirror(t)); t.rot = (t.rot + 180) % 360; }
  tMsg = "Deployment zones swapped: the terrain and objectives have turned around.";
}
/* A model put on the table for the first time faces straight across it: down if placed in the top half, up if in the bottom half */
const startFacing = p => p.y >= 12 ? 180 : 0;
function autoDeploy(side) {
  const list = TBL.sides[side].models.filter(m => m.where === "tray" && !m.scout);
  const placedOthers = () => tableModels().map(([o]) => o);
  const free = (p, r) => placedOthers().every(o => dist(o, p) >= o.r + r + 0.15) && TBL.terrain.every(t => TBYID[t.typeId].passage !== "Impassable" || polyCircle(terrPoly(t), p, r) > 0.05);
  for (const m of list) {
    let spot = null;
    const cands = [];
    if (TBL.deployment === "cornerSquare") { for (let y = m.r; y <= 6 - m.r + 0.01; y += 0.25) for (let x = m.r; x <= 6 - m.r + 0.01; x += 0.25) cands.push({ x, y }); cands.sort((a, b) => (b.x + b.y) - (a.x + a.y)); }
    else if (TBL.deployment === "cornerEdge") { for (let s = 8; s >= m.r; s -= 0.25) { cands.push({ x: s, y: m.r }); cands.push({ x: m.r, y: s }); } }
    else { for (let k = 0; k <= 24; k += 0.25) { cands.push({ x: 12 + k, y: m.r }); cands.push({ x: 12 - k, y: m.r }); } }
    for (const c0 of cands) { const c = side === "F" ? c0 : mirror(c0); if (c.x - m.r >= 0 && c.x + m.r <= 24 && free(c, m.r)) { spot = c; break; } }
    if (spot) Object.assign(m, spot, { where: "table", facing: startFacing(spot) });
  }
}

/* ---------- Model warnings ---------- */
function modelProblems(m, side) {
  const out = [];
  if (TBL.step !== "play" && !deployedOK(m, side) && !m.scout) out.push(`Not in ${side === "F" ? "your" : "their"} deployment zone`);
  for (const s of ["F", "E"]) for (const o of TBL.sides[s].models)
    if (o !== m && o.where === "table" && dist(o, m) < o.r + m.r - 0.02) { out.push(`Overlaps ${o.name}`); break; }
  for (const t of TBL.terrain) if (TBYID[t.typeId].passage === "Impassable" && polyCircle(terrPoly(t), m, m.r) < -0.02) { out.push(`Stands in ${TBYID[t.typeId].name} (Impassable)`); break; }
  if (TBL.objectives.some(o => dist(o, m) < objR() + m.r - 0.02)) out.push("Overlaps a scenario objective");
  return out;
}
const findModel = id => { for (const s of ["F", "E"]) { const m = TBL.sides[s].models.find(x => x.id === id); if (m) return [m, s]; } return [null, null]; };
/* Ruler ends: a point inside a model's base snaps to that model's centre and the line stops at the base edge (edge to edge, not middle to middle) */
function rulerEnds(a, b) {
  const at = p => { const t = tableModels().map(x => x[0]).find(m => dist(m, p) <= m.r); return t ? { x: t.x, y: t.y, r: t.r } : { x: p.x, y: p.y, r: 0 }; };
  const A = at(a), B = at(b), d = dist(A, B), len = Math.max(0, d - A.r - B.r);
  if (!d) return { a: A, b: B, len: 0 };
  const ux = (B.x - A.x) / d, uy = (B.y - A.y) / d;
  return len ? { a: { x: A.x + ux * A.r, y: A.y + uy * A.r }, b: { x: B.x - ux * B.r, y: B.y - uy * B.r }, len } : { a: A, b: B, len: 0 };
}
/* Edge-to-edge distance, and whether b is in a's front arc (centre of b within 90° of a's facing) */
function relation(a, b) {
  const edge = Math.max(0, dist(a, b) - a.r - b.r);
  const fx = Math.sin(rad(a.facing)), fy = Math.cos(rad(a.facing));
  const inArc = (b.x - a.x) * fx + (b.y - a.y) * fy >= -b.r;
  return { edge, inArc };
}

/* ---------- Movement (rulebook p.26) ----------
   A moving base may not pass through another model's base or Impassable terrain. Cloudwalk and Intangible
   ignore both while moving, but may not end the move overlapping either. Base to base (BtB) = bases touching. */
const GHOST_RE = /\b(Cloud ?walk|Intangible)\b/i;
const BTB_GAP = 0.01;  /* bases within 1/100" count as touching */
/* Does anything this model could use mention Cloudwalk or Intangible: its card (traits, Ki feats, weapons,
   equipment) or one of its warband's cards (events, enhancements)? Only then is the switch shown. */
function ghostRelevant(m, side) {
  if (isGhost(m, side)) return true;
  const wb = WB[TBL.sides[side].wbId]; if (!wb) return false;
  const d = wb.models.find(x => x.name === m.name);
  return GHOST_RE.test(JSON.stringify(d || {})) || GHOST_RE.test(JSON.stringify(wb.cards || []));
}
function isGhost(m, side) {
  if (m.ghost === undefined) {  /* tables saved before this existed: read the trait from the warband */
    const wb = WB[TBL.sides[side].wbId], d = wb && wb.models.find(x => x.name === m.name);
    m.ghost = !!(d && GHOST_RE.test(d.traits || ""));
  }
  return m.ghost;
}
const tableModels = () => ["F", "E"].flatMap(s => TBL.sides[s].models.filter(m => m.where === "table" && !isGoneT(m)).map(m => [m, s]));
/* What blocks m, leaving out anything it already overlaps (so a misplaced model can still be dragged clear) */
function moveBlockers(m) {
  /* objectives are physical markers on the table: bases stop at them (zones are open ground) */
  const idols = TBL.objectives.map(o => ({ x: o.x, y: o.y, r: objR() }));
  const models = tableModels().map(([o]) => o).filter(o => o !== m).concat(idols);
  const terr = TBL.terrain.filter(t => TBYID[t.typeId].passage === "Impassable").map(terrPoly);
  const B = { models, terr };
  return { models: models.filter(o => dist(o, m) >= o.r + m.r - 0.0005), terr: terr.filter(P => polyCircle(P, m, m.r) >= -0.0005), all: B };
}
function clearAt(m, p, B) {
  for (const o of B.models) if (dist(o, p) < o.r + m.r - 0.0005) return false;
  for (const P of B.terr) if (polyCircle(P, p, m.r) < -0.0005) return false;
  return true;
}
const clampBoard = (m, p) => ({ x: Math.min(24 - m.r, Math.max(m.r, p.x)), y: Math.min(24 - m.r, Math.max(m.r, p.y)) });
/* Walk the base towards the target in small steps. When something is in the way the base stops exactly at
   the point of contact (found by halving the step), and slides along the obstacle only if you keep pulling
   at an angle to it. Nothing snaps: where you let go is where the model stays. */
function stepTowards(m, target, B) {
  let cur = { x: m.x, y: m.y };
  for (let i = 0; i < 600; i++) {
    const dx = target.x - cur.x, dy = target.y - cur.y, L = Math.hypot(dx, dy);
    if (L < 1e-4) break;
    const st = Math.min(0.04, L), ux = dx / L, uy = dy / L;
    const at = f => clampBoard(m, { x: cur.x + ux * st * f, y: cur.y + uy * st * f });
    if (clearAt(m, at(1), B)) { cur = at(1); continue; }
    let lo = 0, hi = 1;
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (clearAt(m, at(mid), B)) lo = mid; else hi = mid; }
    if (lo * st > 1e-4) { cur = at(lo); continue; }
    let next = null;
    const a0 = Math.atan2(dy, dx);
    for (const da of [0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2]) {
      const q = clampBoard(m, { x: cur.x + Math.cos(a0 + da) * st, y: cur.y + Math.sin(a0 + da) * st });
      if (dist(q, target) < L - 1e-4 && clearAt(m, q, B)) { next = q; break; }
    }
    if (!next) break;
    cur = next;
  }
  return cur;
}
function btbWith(m) { return tableModels().filter(([o]) => o !== m && dist(o, m) - o.r - m.r <= BTB_GAP); }
/* Nearest free spot to p (for placing a model from the tray) */
function freeSpot(m, p) {
  const B = { models: tableModels().map(([o]) => o).filter(o => o !== m), terr: TBL.terrain.filter(t => TBYID[t.typeId].passage === "Impassable").map(terrPoly) };
  for (let r = 0; r <= 3; r += 0.1) for (let k = 0; k < Math.max(1, Math.round(r * 12)); k++) {
    const a = k / Math.max(1, Math.round(r * 12)) * Math.PI * 2, q = clampBoard(m, { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
    if (clearAt(m, q, B)) return q;
  }
  return clampBoard(m, p);
}

/* ---------- Drawing ---------- */
const SY = y => 24 - y;
const ptsAttr = P => P.map(p => `${p.x.toFixed(3)},${SY(p.y).toFixed(3)}`).join(" ");
const ALIGN = { F: "var(--side-f)", N: "var(--side-n)", E: "var(--side-e)" };
const ALIGN_NAME = { F: "Friendly", N: "Neutral", E: "Enemy" };
function terrFill(d) {
  if (d.passage === "Ideal") return "var(--t-road)";
  if (d.visibility === "Enhancing") return "var(--t-hill)";
  if (d.visibility === "Obscuring") return "var(--t-wood)";
  if (d.visibility === "Clear") return "var(--t-water)";
  return d.size === "Tiny" ? "var(--t-low)" : "var(--t-stone)";
}
function boardSVG() {
  const s = SCN(TBL.scenarioId), out = [inkDefs()];
  out.push(`<rect x="0" y="0" width="24" height="24" class="felt"/>`);
  for (let i = 1; i < 24; i++) out.push(`<line x1="${i}" y1="0" x2="${i}" y2="24" class="${i % 6 ? "g1" : "g6"}"/><line x1="0" y1="${i}" x2="24" y2="${i}" class="${i % 6 ? "g1" : "g6"}"/>`);
  /* deployment zones and neutral edges, as brush strokes along the table edge */
  for (const side of ["F", "E"]) {
    const g = sideGeom(side), col = ALIGN[side];
    if (TBL.deployment === "cornerSquare") out.push(`<polygon points="${ptsAttr(g.area)}" fill="${col}" class="dz" filter="url(#inkWash)"/>`);
    for (const [a, b] of g.edges) out.push(`<path d="${brush(a.x, SY(a.y), b.x, SY(b.y), 0.16)}" fill="${col}" class="dedge"/>`);
  }
  for (const [x1, y1, x2, y2] of DEPLOYMENTS[TBL.deployment].neutral) out.push(`<path d="${brush(x1, SY(y1), x2, SY(y2), 0.1)}" fill="var(--side-n)" class="nedge"/>`);
  /* scenario zones */
  for (const z of TBL.zones) out.push(`<g class="zone ${tSel && tSel.id === z.id ? "sel" : ""}" data-k="zone" data-id="${z.id}"><circle cx="${z.x}" cy="${SY(z.y)}" r="${z.d / 2}" fill="${ALIGN[z.align]}" class="zwash" filter="url(#inkWash)"/><circle cx="${z.x}" cy="${SY(z.y)}" r="${z.d / 2}" class="zrim" filter="url(#inkEdge)"/></g>`);
  /* terrain, painted in ink; the outline only shows when selected or misplaced */
  for (const t of TBL.terrain) {
    const d = TBYID[t.typeId], P = terrPoly(t), bad = terrainProblems(t, TBL.terrain).length;
    out.push(`<g class="terr ${tSel && tSel.id === t.id ? "sel" : ""} ${bad ? "bad" : ""}" data-k="terrain" data-id="${t.id}">
      ${inkTerrain(t, d, terrFill(d))}<polygon points="${ptsAttr(P)}" class="edge"/>
      <text x="${t.x}" y="${SY(t.y)}" class="tlabel">${esc(d.name)}</text></g>`);
  }
  /* objectives: the tick shows which player it faces (Friendly faces you, Enemy faces them, Neutral faces neither) */
  const or = objR();
  for (const o of TBL.objectives) {
    const ang = { F: 180, E: 0, N: 90 }[o.align];
    out.push(`<g class="obj ${tSel && tSel.id === o.id ? "sel" : ""}" data-k="obj" data-id="${o.id}" transform="translate(${o.x} ${SY(o.y)})">
      ${inkObjective(o, or, ALIGN[o.align], ang)}</g>`);
  }
  /* models */
  const badgeLayer = [];   /* state badges are drawn after every token so no neighbour covers them */
  for (const side of ["F", "E"]) for (const m of TBL.sides[side].models) {
    if (m.where !== "table" || isGoneT(m)) continue;
    const sel = tSel && tSel.id === m.id, bad = modelProblems(m, side).length;
    const ini = m.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2), art = artOf(m, side);
    out.push(`<g class="tok ${side} ${sel ? "sel" : ""} ${bad ? "bad" : ""} ${TBL.step === "play" && m.act === 0 ? "exh" : ""} ${isInert(m) ? "inert" : ""}" data-k="model" data-id="${m.id}" transform="translate(${m.x.toFixed(3)} ${SY(m.y).toFixed(3)})">
      <circle r="${m.r}" class="base"/>
      ${art ? `<image href="${art}" x="${-m.r}" y="${-m.r}" width="${2 * m.r}" height="${2 * m.r}" class="portrait"/>` : ""}
      <path d="M ${-m.r} 0 A ${m.r} ${m.r} 0 0 1 ${m.r} 0 Z" class="arc" transform="rotate(${m.facing})"/>
      <path d="${ensoPath(0, 0, m.r - 0.02, Math.max(0.09, m.r * 0.18), m.facing - 60, 330)}" class="ring"/>
      <line x1="0" y1="${(-m.r * 0.62).toFixed(3)}" x2="0" y2="${(-m.r - 0.08).toFixed(3)}" class="face" transform="rotate(${m.facing})"/>
      ${m.vim ? `<circle r="${m.r + 0.12}" class="vimring"/>` : ""}${actDots(m)}
      ${art ? "" : `<text y="${m.r * 0.38}" class="ini" style="font-size:${(m.r * 0.75).toFixed(2)}px">${esc(ini)}</text>`}
      ${(() => { if (!namesOn()) return ""; const L = nameLines(m.name), up = nameAbove(m, L.length);
        return `<text class="tname">${L.map((l, i) => `<tspan x="0" y="${f2(up ? -(m.r + 0.16) - (L.length - 1 - i) * 0.38 : m.r + 0.3 + i * 0.34)}">${esc(l)}</tspan>`).join("")}</text>`; })()}
      ${(() => { const nl = namesOn() && !nameAbove(m, nameLines(m.name).length) ? nameLines(m.name).length : 0; const st = [onLastStandT(m) && "Last Stand", isInert(m) && "Inert Warrior"].filter(Boolean); return st.length ? `<text y="${f2(m.r + 0.32 + nl * 0.38)}" class="tstate">${st.join(" · ")}</text>` : ""; })()}</g>`);
    badgeLayer.push(stateBadges(m));
    if (sel) {
      const hx = Math.sin(rad(m.facing)) * (m.r + 0.45), hy = -Math.cos(rad(m.facing)) * (m.r + 0.45);
      out.push(`<g transform="translate(${m.x} ${SY(m.y)})"><line x1="0" y1="0" x2="${hx}" y2="${hy}" class="hline"/><circle cx="${hx}" cy="${hy}" r="0.22" class="handle" data-k="rotate" data-id="${m.id}"/></g>`);
    }
  }
  /* base-to-base contacts: a vermilion mark between enemies, a small ink dot between friends */
  const tm = tableModels();
  for (let i = 0; i < tm.length; i++) for (let j = i + 1; j < tm.length; j++) {
    const [a, sa] = tm[i], [b, sb] = tm[j], d = dist(a, b);
    if (d - a.r - b.r > BTB_GAP || !d) continue;
    const cx = a.x + (b.x - a.x) / d * a.r, cy = a.y + (b.y - a.y) / d * a.r;
    out.push(sa !== sb ? `<g class="btb foe" transform="translate(${f2(cx)} ${f2(SY(cy))}) rotate(45)"><rect x="-0.11" y="-0.11" width="0.22" height="0.22"/></g>`
      : `<circle cx="${f2(cx)}" cy="${f2(SY(cy))}" r="0.06" class="btb"/>`);
  }
  /* selected terrain gets a rotate handle too */
  if (tSel && tSel.kind === "terrain") {
    const t = TBL.terrain.find(x => x.id === tSel.id);
    if (t) { const d = TBYID[t.typeId], L = d.h / 2 + 0.6, hx = Math.sin(rad(t.rot)) * L, hy = -Math.cos(rad(t.rot)) * L;
      out.push(`<g transform="translate(${t.x} ${SY(t.y)})"><line x1="0" y1="0" x2="${hx}" y2="${hy}" class="hline"/><circle cx="${hx}" cy="${hy}" r="0.24" class="handle" data-k="rotate" data-id="${t.id}"/></g>`); }
  }
  /* a line from the selected model to the hovered one */
  if (tSel && tSel.kind === "model" && tHover && tHover !== tSel.id && tTool === "ruler") {
    const [a] = findModel(tSel.id), [b] = findModel(tHover);
    if (a && b && a.where === "table" && b.where === "table") {
      const e = rulerEnds(a, b);
      out.push(`<line x1="${f2(e.a.x)}" y1="${f2(SY(e.a.y))}" x2="${f2(e.b.x)}" y2="${f2(SY(e.b.y))}" class="rel"/><text x="${f2((e.a.x + e.b.x) / 2)}" y="${f2(SY((e.a.y + e.b.y) / 2) - 0.3)}" class="dlabel">${r1(e.len)}"</text>`);
    }
  }
  out.push(...badgeLayer);
  if (tDrag && tDrag.mode === "move" && tDrag.kind === "model") {
    const [m] = findModel(tDrag.id);
    out.push(`<line x1="${tDrag.start.x}" y1="${SY(tDrag.start.y)}" x2="${m.x}" y2="${SY(m.y)}" class="trail"/><text x="${m.x}" y="${SY(m.y) - m.r - 0.35}" class="dlabel">${r1(dist(tDrag.start, m))}"</text>`);
  }
  if (tRuler) { const e = rulerEnds(tRuler.a, tRuler.b);
    out.push(`<line x1="${f2(e.a.x)}" y1="${f2(SY(e.a.y))}" x2="${f2(e.b.x)}" y2="${f2(SY(e.b.y))}" class="ruler"/><text x="${f2((e.a.x + e.b.x) / 2)}" y="${f2(SY((e.a.y + e.b.y) / 2) - 0.3)}" class="dlabel">${r1(e.len)}"</text>`); }
  out.push(losOverlay());
  out.push(inkMount());
  return out.join("");
}

/* ---------- Panels ---------- */
const STEPS = [
  "Share warband lists with your opponent",
  "Make any permitted list changes",
  "Place scenario objectives and zones",
  "Deployment tactical test: the winner chooses to be player 1 or 2",
  "Terrain: alternate placing pieces until at least six are down",
  "Player 2 chooses a deployment zone",
  "Player 1 decides who deploys warband terrain first; alternate until done",
  "Declare or record VIMs",
  "The player who deployed warband terrain first deploys their whole warband, then the other player (Scout and Flank are exceptions)",
  "The first turn begins"
];
/* ---------- Scoring and turn-by-turn description of a scenario ---------- */
const SP_BY_ALIGN = "Friendly 1 · Neutral 2 · Enemy 3";
function scoringLines(s) {
  const out = [], inter = (s.interactions || []).join(" ");
  if (/Influence/i.test(inter)) out.push(`<b>Influence</b> (${/Complex/i.test(inter.match(/Influence \((\w+)\)/i)?.[0] || "") ? "Complex" : "Simple"} action): in base contact with an objective, move its alignment one step: Enemy → Neutral → Friendly. A model can take a Scenario Action once per objective each turn. Insignificant and Aloof models can't.`);
  const pr = inter.match(/Prayer \((\d+)\)/i);
  if (pr) out.push(`<b>Prayer</b>: each player starts with ${pr[1]} Prayer Tokens. A Prayer action in base contact with an objective spends one token and scores Scenario Points (SP) by its alignment: ${SP_BY_ALIGN}.`);
  if ((s.zones || []).length) out.push(`<b>Zones</b>: you control a zone when you have more models and a higher total Rice cost completely inside it. Controlling it in the End Phase scores SP by its alignment: ${SP_BY_ALIGN}.`);
  if (s.vim) out.push(`<b>VIM</b>: each player has a Very Important Model (${esc(TBL.vimType || "see setup")}). It must be Unique and not Insignificant. A VIM that leaves play and returns is no longer a VIM.`);
  if ((s.rules || []).some(r => /^Decreasing Scorer/i.test(r))) out.push(`<b>Decreasing</b>: after VPs are scored in the End Phase, remove an objective that is Friendly to the player who scored. Their opponent chooses which if there is more than one.`);
  else if ((s.rules || []).some(r => /^Decreasing/i.test(r))) out.push(`<b>Decreasing</b>: after VPs are scored in the End Phase, if a VP was scored, the player who did not score removes one objective of their choice.`);
  out.push(`Only 3 VPs exist: the player with more VPs at the end wins. End Phase scoring order: Influence (with Decreasing), then SP (with Decreasing), then VIMs.`);
  return out;
}
const vpShort = v => { const t = v.replace(/^Player (with|whose)\s*/i, "").replace(/,\s*End Phase.*$/i, ""); return t[0].toUpperCase() + t.slice(1); };
/* One row for each turn where something happens: Starting Phase resets and the roll for a variable game, End Phase VPs */
function scenarioTimeline(s) {
  const L = gameLength(s), maxT = L.kind === "Fixed" ? L.n : 7, now = TBL.step === "play" ? playState().turn : 0, rows = [], lastRow = [];
  for (let t = 1; t <= maxT; t++) {
    const start = [], end = [];
    if (L.kind === "Variable" && t >= L.n) start.push(t === 7 ? "the game ends after this turn" : "roll a D6: 4+ makes it the last turn");
    for (const r of s.rules || []) {
      if (/^Reset( Scenario Points)?\s*\(/i.test(r) && turnsIn(r, /\(([\d,\/]+)\)/).includes(t)) start.push("Scenario Points reset to 0");
      if (/^Reset alignment/i.test(r) && turnsIn(r, /\(([\d,\/]+)\)/).includes(t)) start.push("objectives reset to Neutral");
    }
    (s.victory || []).forEach((v, i) => {
      const m = v.match(/turn (\d+)/i), last = /last|final/i.test(v);
      if (m && +m[1] === t) end.push(`VP ${i + 1}: ${esc(vpShort(v))}`);
      else if (last && L.kind === "Fixed" && L.n === t) end.push(`VP ${i + 1}: ${esc(vpShort(v))}`);
      else if (last && L.kind === "Variable" && t === maxT) lastRow.push(`VP ${i + 1}: ${esc(vpShort(v))}`);
    });
    if (start.length || end.length) rows.push(`<li class="${t === now ? "now" : now && t < now ? "past" : ""}"><b>Turn ${t}</b>${start.length ? `<span><i>Start</i> ${start.join("; ")}</span>` : ""}${end.length ? `<span><i>End</i> ${end.join("; ")}</span>` : ""}</li>`);
  }
  if (lastRow.length) rows.push(`<li><b>Last turn</b><span><i>End</i> ${lastRow.join("; ")}</span></li>`);
  return rows.join("");
}
function scenarioCard(s) {
  return `<div class="tcard">
    <div class="tcard-h"><b>${esc(s.name)}</b><span>${s.level ? esc(s.level) + " · " : ""}${esc(s.type)}</span></div>
    <dl class="tfacts">
      <dt>Deployment</dt><dd>${esc(DEPLOYMENTS[TBL.deployment].name)}${s.deployment ? " (fixed)" : ""}</dd>
      ${s.objectives.length ? `<dt>Objectives</dt><dd>${s.objectives.length} × ${TBL.objSize === "large" ? "Large (50mm)" : "Small (30mm)"}</dd>` : ""}
      ${s.vim ? `<dt>VIM</dt><dd>${esc(TBL.vimType)}</dd>` : ""}
      <dt>Game length</dt><dd>${esc(s.length)}</dd>
      ${s.interactions.length ? `<dt>Interaction</dt><dd>${s.interactions.map(esc).join("<br>")}</dd>` : ""}
    </dl>
    ${TBL.step === "play" ? "" : `<h4>Victory points</h4><ol class="tvp">${s.victory.map(v => `<li>${esc(v)}</li>`).join("")}</ol>`}
    <details class="tfold" data-fold="turns" ${foldOpen("turns", true)}><summary>Turn by turn</summary><ul class="tturns">${scenarioTimeline(s)}</ul></details>
    <details class="tfold" data-fold="scoring" ${foldOpen("scoring", true)}><summary>How it scores</summary><ul class="tscoring">${scoringLines(s).map(l => `<li>${l}</li>`).join("")}</ul>
      ${s.special ? `<p class="trules"><b>Special:</b> ${esc(s.special)}</p>` : ""}</details>
    <p class="tsrc">${s.source === "rulebook" ? "Rulebook R2" : "Tournament & Scenario Pack 2510.1"}</p>
  </div>`;
}
/* Cards of a side's warband (from the linked test, else the saved warband): The Shiho Return, Hidden Eyrie, Hidden Tunnel Entrance */
function sideCards(side) {
  const tg = typeof linkedTest === "function" ? linkedTest() : null;
  if (tg && tg.sides[side]) return tg.sides[side].cards || [];
  const wb = WB[TBL.sides[side].wbId]; return (wb && wb.cards) || [];
}
const sideHas = (side, name) => sideCards(side).some(c => c && norm(c.name || c.title || "") === name);
/* The errata helpers (Tunnel button, Eyrie and opponent's-edge arrivals, later arrival turns) only for a side with the errata theme */
const srSide = side => side && sideHas(side, SR);
const OPP_EDGE = "opponent's edge", EYRIE = "Hidden Eyrie";
/* The Shiho Errata list's warband terrain, as 50mm pieces (offered only when a side has the errata theme and the card) */
const SR_TERRAIN = [
  { id: "sr-hidden-eyrie", card: "hidden eyrie", name: "Hidden Eyrie", theme: "warband", passage: "Impassable", visibility: "Blocking", size: "Large", shape: "ellipse", w: 1.97, h: 1.97, restricted: true,
    note: "Shiho Errata warband terrain. Deploy on your half, not in a Scenario Zone. Flank models may arrive in contact with it instead of on a table edge (Hidden Information)." },
  { id: "sr-hidden-tunnel", card: "hidden tunnel entrance", name: "Hidden Tunnel Entrance", theme: "warband", passage: "Open", visibility: "Clear", size: "Zero", shape: "ellipse", w: 1.97, h: 1.97, restricted: false,
    note: "Shiho Errata warband terrain, Destructible. End Phase: a friendly Shiho model in BtB may go Elsewhere, gains Flank and returns later (Tunnel button on the model). Not on a turn its zone or objective scores." }
];
SR_TERRAIN.forEach(d => { TBYID[d.id] = d; });
function warbandTerrainOptions() {
  const ds = SR_TERRAIN.filter(d => ["F", "E"].some(sd => srSide(sd) && sideHas(sd, d.card)));
  return ds.length ? `<optgroup label="Shiho Errata warband terrain">${ds.map(d => `<option value="${d.id}">${esc(d.name)} [${d.passage}, ${d.visibility}, ${d.size}] 50mm</option>`).join("")}</optgroup>` : "";
}
/* Edges a Flank model may arrive on: neutral edges, the Hidden Eyrie, and (The Shiho Return, from turn 3) the opponent's edge */
function flankEdges(m, side) {
  const e = TBL.deployment === "baseline" ? ["left edge", "right edge"] : ["left edge", "top edge", "bottom edge", "right edge"];
  if (srSide(side) && sideHas(side, "hidden eyrie")) e.push(EYRIE);
  if (srSide(side) && (+m.flankTurn || 0) >= 3) e.push(OPP_EDGE);
  return e;
}
/* Arrival turns: 2, 3 or 4 (unchanged for every list); in the Shiho Errata list a model tunnelled out during the game picks any later turn */
function flankTurns(m, side) {
  const now = srSide(side) && TBL.step === "play" ? playState().turn : 0;
  const t = now ? Array.from({ length: Math.max(0, 7 - now) }, (_, i) => now + 1 + i) : [2, 3, 4];
  return [...new Set([...t, +m.flankTurn || t[0]])].sort((a, b) => a - b);
}
function trayHTML(side) {
  const S = TBL.sides[side], s = SCN(TBL.scenarioId);
  const status = m => isGoneT(m) ? `<span class="warn">Killed</span>` : m.where === "table" ? (modelProblems(m, side).length ? `<span class="warn">Check</span>` : `<span class="okk">On table</span>`)
    : m.where === "elsewhere" ? `<span class="els">Elsewhere${m.flankTurn ? ` · Flank T${m.flankTurn} ${esc(m.flankEdge)}` : ""}</span>` : `<span class="muted">Not deployed</span>`;
  const tunnel = TBL.step === "play" && srSide(side) && sideHas(side, "hidden tunnel entrance");
  return `<div class="tray ${side}">
    <div class="tray-h"><b>${side === "F" ? "Your warband" : "Opponent"}</b><span>${esc(S.name)}</span></div>
    ${S.models.map(m => `<div class="trow ${tSel && tSel.id === m.id ? "sel" : ""} ${tArm === m.id ? "armed" : ""}">
      <button class="tname" data-tsel="${m.id}">${artOf(m, side) ? `<img class="tav" src="${artOf(m, side)}" alt="">` : ""}${esc(m.name)} <small>${m.size} · ${m.base}mm${m.scout ? " · " + esc(m.scout) : ""}${m.flank ? " · Flank" : ""}</small></button>
      ${status(m)}
      <div class="tacts">
        ${isGoneT(m) ? "" : m.where !== "table" ? `<button class="tbtn" data-tarm="${m.id}">${tArm === m.id ? "Click the table…" : "Place"}</button>` : `<button class="tbtn" data-ttray="${m.id}">Remove</button>`}
        ${isGoneT(m) ? "" : m.where !== "elsewhere" ? `<button class="tbtn" data-telse="${m.id}">${m.flank ? "Flank" : "Elsewhere"}</button>` : `<button class="tbtn" data-ttray="${m.id}">Back</button>`}
        ${tunnel && m.where === "table" && !isGoneT(m) ? `<button class="tbtn" data-ttunnel="${m.id}" title="Hidden Tunnel Entrance (End Phase): Elsewhere, gains Flank, returns on a later turn. Not on a turn its zone or objective scores.">Tunnel</button>` : ""}
        ${srActs(m, side)}
        ${s.vim ? `<button class="tbtn ${m.vim ? "on" : ""}" data-tvim="${m.id}" aria-pressed="${m.vim}">VIM</button>` : ""}
      </div>
      ${m.where === "elsewhere" && m.flank ? `<div class="tflank">Arrives turn <select data-tfturn="${m.id}">${flankTurns(m, side).map(n => `<option ${m.flankTurn == n ? "selected" : ""}>${n}</option>`).join("")}</select>
        on <select data-tfedge="${m.id}">${flankEdges(m, side).map(e => `<option ${m.flankEdge === e ? "selected" : ""}>${e}</option>`).join("")}</select> <span class="muted">Hidden information</span></div>` : ""}
    </div>`).join("")}
    <div class="row"><button class="btn small" data-tauto="${side}">Deploy the rest in the zone</button></div>
  </div>`;
}
function selectedHTML() {
  if (!tSel) return `<p class="muted tsmall">Select a model, terrain piece or objective on the table to see its details.</p>`;
  if (tSel.kind === "model") {
    const [m, side] = findModel(tSel.id); if (!m) return "";
    const probs = m.where === "table" ? modelProblems(m, side) : [], btb = m.where === "table" ? btbWith(m) : [];
    let rel = "";
    if (tHover && tHover !== m.id) { const [b] = findModel(tHover); if (b && b.where === "table" && m.where === "table") { const r = relation(m, b); rel = `<p>To <b>${esc(b.name)}</b>: ${r.edge <= BTB_GAP ? "base to base" : r1(r.edge) + '" edge to edge'} · ${r.inArc ? "in front arc" : "behind (outside front arc)"}</p><p>${esc(losText(losCheck(m, side, b, findModel(tHover)[1])))}</p>`; } }
    return `<div class="tinfo">${artOf(m, side) ? `<img class="tav big" src="${artOf(m, side)}" alt="">` : ""}<b>${esc(m.name)}</b> <span class="muted">${side === "F" ? "Yours" : "Opponent"}</span>
      <p>${m.size} · ${m.base}mm base · facing ${Math.round(m.facing)}°${m.where === "table" ? ` · at (${r1(m.x)}, ${r1(m.y)})` : ""}</p>
      ${probs.map(p => `<p class="warn">⚠ ${esc(p)}</p>`).join("")}
      ${actHTML(m)}
      ${(() => { const d = cardOf(m, side); const h = d ? attachTags(linkedTM(m) || m, d, `data-tid="${m.id}"`) : ""; return h ? `<div class="tsmall"><b>Attached cards</b> ${h}</div>` : ""; })()}
      ${modelStates(m).length ? `<p class="tsmall"><b>States</b> ${modelStates(m).map(([k, c]) => esc(k) + (c > 1 ? " ×" + c : "")).join(", ")}</p>` : ""}
      ${btb.length ? `<p><b>Base to base</b> with ${btb.map(([o, s]) => `<span class="${s === side ? "" : "btb-foe"}">${esc(o.name)}</span>`).join(", ")}</p>` : ""}${rel}
      ${ghostRelevant(m, side) ? `<label class="inline tsmall"><input type="checkbox" data-tghost="${m.id}" ${isGhost(m, side) ? "checked" : ""}> Moves through models and terrain (Cloudwalk, Intangible)</label>` : ""}
      ${losStates(m, side)}
      <p class="muted tsmall">Hover another model to see the distance${tTool === "los" ? " and the sight lines" : tTool === "ruler" ? " (a line is drawn, edge to edge)" : ""}.</p>
      <details class="tfold" data-fold="los" ${foldOpen("los", true)}><summary>Line of sight</summary>${losPanel(m, side) || `<p class="muted tsmall">Place the model on the table to check its line of sight.</p>`}</details></div>`;
  }
  if (tSel.kind === "terrain") {
    const t = TBL.terrain.find(x => x.id === tSel.id); if (!t) return "";
    const d = TBYID[t.typeId], probs = terrainProblems(t, TBL.terrain);
    return `<div class="tinfo"><b>${esc(d.name)}</b> <span class="muted">${esc(d.theme === "faction" ? (d.faction || "Faction terrain") : d.theme === "warband" ? "Warband terrain (Shiho Errata)" : TERRAIN_THEMES[d.theme])}</span>
      <p>[${d.passage}, ${d.visibility}, ${d.size}] · ${d.w}" × ${d.h}"${d.restricted ? " · restricted" : ""}</p>
      <p class="muted">${esc(d.note)}</p>${probs.map(p => `<p class="warn">⚠ ${esc(p)}</p>`).join("")}
      <div class="row"><button class="btn small danger" data-tdelterr="${t.id}">Remove piece</button></div></div>`;
  }
  const o = (tSel.kind === "obj" ? TBL.objectives : TBL.zones).find(x => x.id === tSel.id); if (!o) return "";
  return `<div class="tinfo"><b>${tSel.kind === "obj" ? "Scenario objective" : `Zone (${o.d}")`}</b> <span class="muted">${ALIGN_NAME[o.align]}</span>
    <div class="row">${["F", "N", "E"].map(a => `<button class="btn small ${o.align === a ? "primary" : ""}" data-talign="${a}">${ALIGN_NAME[a]}</button>`).join("")}</div></div>`;
}

function setupHTML() {
  const wbs = Object.values(WB).sort((a, b) => a.name.localeCompare(b.name));
  if (!tSetup) tSetup = { you: wbs[0]?.id || "", them: (wbs[1] || wbs[0])?.id || "", scenario: "sacred-idols", deployment: "baseline", objSize: "small", vim: "Open" };
  const s = SCN(tSetup.scenario);
  const allTests = Object.values(tests()).sort((a, b) => b.updated - a.updated);
  if (tSetup.testId === undefined && allTests.length) tSetup.testId = allTests[0].id;
  const tg = tSetup.testId ? findTest(tSetup.testId) : null;
  const opt = (v, cur, label) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(label)}</option>`;
  const grp = (label, list) => `<optgroup label="${label}">${list.map(x => opt(x.id, tSetup.scenario, x.name)).join("")}</optgroup>`;
  return `<div class="tsetup">
    <div class="sec-h"><h2>Set up a table</h2></div>
    <div class="tform">
      <label>Testing lists game<select data-tset="testId">${allTests.map(t => opt(t.id, tSetup.testId || "", t.name)).join("")}${opt("", tSetup.testId || "", "None: pick warbands (no wounds or Ki)")}</select></label>
      ${tg ? `<p class="note">Wounds, Ki and states are kept in Testing lists (on any device with your sync code); this table keeps positions, facing, activations, turn and scores.</p>` : `
      <label>Your warband<select data-tset="you">${wbs.map(w => opt(w.id, tSetup.you, w.name)).join("")}</select></label>
      <label>Opponent<select data-tset="them">${wbs.map(w => opt(w.id, tSetup.them, w.name)).join("")}</select></label>`}
      <label>Scenario<select data-tset="scenario">
        ${grp("Tournament pack · Basic", SCENARIOS.filter(x => x.level === "Basic"))}
        ${grp("Tournament pack · Advanced", SCENARIOS.filter(x => x.level === "Advanced"))}
        ${grp("Rulebook", SCENARIOS.filter(x => x.source === "rulebook"))}</select></label>
      <div class="row tdice"><span class="muted">Roll a scenario:</span>
        ${["Basic", "Advanced", "Objective", "Zone", "VIM"].map(k => `<button class="btn small" data-troll="${k}">${k}</button>`).join("")}
        <button class="btn small" data-troll="any">Any</button></div>
      <label>Deployment${s.deployment ? `<span class="fixed">${esc(DEPLOYMENTS[s.deployment].name)} (fixed by this scenario)</span>` :
        `<select data-tset="deployment">${Object.entries(DEPLOYMENTS).map(([k, d]) => opt(k, tSetup.deployment, d.name)).join("")}</select>`}</label>
      ${s.objSize === "choice" ? `<label>Objective size<select data-tset="objSize">${opt("small", tSetup.objSize, "Small (30mm)")}${opt("large", tSetup.objSize, "Large (50mm)")}</select></label>` : ""}
      ${s.vim ? `<label>VIM type<select data-tset="vim">${VIM_TYPES.map(v => opt(v, tSetup.vim, v)).join("")}</select></label>` : ""}
      <div class="row"><button class="btn small" data-troll="extras">Roll deployment${s.objSize === "choice" ? ", size" : ""}${s.vim ? ", VIM type" : ""}</button></div>
      <div class="row"><button class="btn primary" id="tCreate">Set up the table</button></div>
    </div>
  </div>`;
}

/* Model names under the tokens: wrapped onto up to three short lines so the whole name shows */
/* Card portraits: art/<name>.webp for every model in ART_SLUGS (list written by build.py from art/manifest.json) */
const artSlug = n => String(n || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
/* exact name first, then the part before a comma or bracket ("Shiho Hiroto, The Black Eagle" -> "Shiho Hiroto") */
const artFor = n => {
  if (typeof ART_SLUGS === "undefined") return "";
  const s = [artSlug(n), artSlug(String(n || "").split(/[,(]/)[0])].find(x => x && ART_SLUGS.includes(x));
  return s ? "art/" + s + ".webp" : "";
};
/* State markers on tokens: small round badges on the base's side (two letters, the marker value, a count when there is more than one) */
const STATE_ABBR = { Aggressive: "Ag", Berserk: "Bz", Bleed: "Bl", Blind: "Bd", Controlled: "Co", Cowardly: "Cw", "Death Sentence": "DS", Diseased: "Di", Disguised: "Dg",
  Frightened: "Fr", Held: "He", Immobilised: "Im", Impetuous: "Ip", "Oni Rage": "OR", "On Fire": "Fi", Poisoned: "Po", Prone: "Pr", Reloading: "Rl", Run: "Ru",
  "Spirit Block": "SB", Stunned: "St", Virtue: "Vi", Special: "Sp" };
function modelStates(m) {   /* [[state, count], ...] from the linked test, else the table's own Prone / Blind flags */
  const tm = linkedTM(m);
  if (tm) return Object.entries(tm.states || {}).filter(([k]) => k !== "Last Stand");
  return [["Prone", m.prone ? 1 : 0], ["Blind", m.blind ? 1 : 0]].filter(([, c]) => c);
}
function stateBadges(m) {
  const list = modelStates(m); if (!list.length) return "";
  /* a column down the side of the base (the left side near the table's right edge), three to a column and then another column;
     kept inside the board */
  const rb = 0.3, gap = 0.62, per = 3, dir = m.x > 20 ? -1 : 1, cy = SY(m.y), out = [];
  list.slice(0, 9).forEach(([k, c], i) => {
    const col = Math.floor(i / per), row = i % per, n = Math.min(per, list.length - col * per);
    const x = m.x + dir * (m.r + rb + 0.06 + col * (rb * 2 + 0.06));
    const mid = Math.max(rb + 0.1 + (n - 1) * gap / 2, Math.min(24 - rb - 0.1 - (n - 1) * gap / 2, cy));
    const y = mid + (row - (n - 1) / 2) * gap;
    const base = baseState(k), v = (k.match(/ (\d)$/) || [])[1], cat = CAT[k] || "neutral";
    const colr = cat === "harm" ? "var(--harm)" : cat === "fire" ? "var(--fire)" : cat === "poison" ? "var(--poison)" : cat === "good" ? "var(--ki)" : "var(--muted)";
    out.push(`<g class="sbadge" transform="translate(${f2(x)} ${f2(y)})"><title>${esc(k)}${c > 1 ? " ×" + c : ""}</title><circle r="${rb}" style="stroke:${colr}"/><text y="0.09">${esc((STATE_ABBR[base] || base.slice(0, 2)) + (v || ""))}</text>${c > 1 ? `<g class="scount"><circle cx="0.24" cy="-0.24" r="0.14"/><text x="0.24" y="-0.19">${c}</text></g>` : ""}</g>`);
  });
  return out.join("");
}
/* A model's portrait: by its own name, else by the name of its profile card (models sharing a card share the picture) */
function artOf(m, side) {
  const a = artFor(m.name); if (a) return a;
  let card = m.card;
  if (card === undefined) {  /* tables saved before this existed: read it from the warband */
    const wb = side && TBL && TBL.sides[side] && WB[TBL.sides[side].wbId], d = wb && wb.models.find(x => x.name === m.name);
    card = d ? d.card || "" : "";
  }
  return card ? artFor(card) : "";
}
/* Portrait <img> for a model definition or opponent model (by name, else its card), for the list pages */
const avatar = d => { const a = d && (artFor(d.name) || (d.card ? artFor(d.card) : "")); return a ? `<img class="tav" src="${a}" alt="">` : ""; };
let tNames;   /* read on first use: load() is defined later in the page */
const namesOn = () => (tNames === undefined && (tNames = load("bushido-names-v1", true)), tNames);
function nameLines(name) {
  const out = []; let cur = "";
  for (const w of name.split(/\s+/)) {
    if (cur && (cur + " " + w).length > 9) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w;
  }
  if (cur) out.push(cur);
  return out;
}
/* Name goes under the token, or above it when it would run off the bottom of the table */
const nameAbove = (m, n) => m.y - m.r - 0.3 - n * 0.38 < -0.4;
function factionOptions() {
  const by = {}; customList().forEach(d => (by[d.faction || "Faction terrain"] = by[d.faction || "Faction terrain"] || []).push(d));
  return Object.entries(by).map(([f, ds]) => `<optgroup label="${esc(f)} (faction)">${ds.map(d => `<option value="${d.id}">${esc(d.name)} [${d.passage}, ${d.visibility}, ${d.size}]</option>`).join("")}</optgroup>`).join("");
}
function factionPanel() {
  const L = customList(), sel = (id, opts, v) => `<select id="${id}">${opts.map(o => `<option ${o === v ? "selected" : ""}>${o}</option>`).join("")}</select>`;
  return `<details class="tfold tfaction" ${tfOpen ? "open" : ""}><summary>Faction terrain (${L.length})</summary>
    <p class="muted tsmall">Always a playing card, 3.5" × 2.5". Save a piece once, then add as many copies as you need.</p>
    <div class="tfform"><input id="tfFaction" list="tfFactions" placeholder="Faction" aria-label="Faction"><datalist id="tfFactions">${[...new Set(L.map(d => d.faction).filter(Boolean))].map(f => `<option value="${esc(f)}">`).join("")}</datalist>
      <input id="tfName" placeholder="Piece name" aria-label="Piece name">
      <label>Passage ${sel("tfPassage", ["Normal", "Difficult", "Impassable", "Ideal"], "Normal")}</label>
      <label>Visibility ${sel("tfVis", ["Clear", "Obscuring", "Blocking", "Enhancing"], "Clear")}</label>
      <label>Size ${sel("tfSize", ["Zero", "Tiny", "Small", "Medium", "Large", "Huge"], "Small")}</label>
      <button class="btn small primary" data-tfsave>Save piece</button></div>
    ${L.length ? `<ul class="tflist">${L.map(d => `<li><span><b>${esc(d.name)}</b> <span class="muted">${esc(d.faction || "")} · [${d.passage}, ${d.visibility}, ${d.size}]</span></span>
      <button class="btn small" data-tfadd="${d.id}">Add</button><button class="btn small quiet" data-tfdel="${d.id}" aria-label="Delete ${esc(d.name)} from the list">✕</button></li>`).join("")}</ul>` : ""}</details>`;
}
/* A free spot for a new piece, so copies added one after another don't pile up */
function freeTerrainSpot() {
  const cands = [[12, 12]]; for (let r = 4; r <= 20; r += 4) for (let a = 0; a < 360; a += 30) cands.push([12 + Math.cos(rad(a)) * r * 0.55, 12 + Math.sin(rad(a)) * r * 0.55]);
  return cands.find(([x, y]) => TBL.terrain.every(t => Math.hypot(t.x - x, t.y - y) > 3.2)) || [12, 12];
}
function addTerrain(typeId) {
  const d = TBYID[typeId]; if (!d) return;
  if (d.theme === "faction") { TBL.customTerrain = TBL.customTerrain || []; if (!TBL.customTerrain.some(x => x.id === d.id)) TBL.customTerrain.push({ id: d.id, name: d.name, faction: d.faction, passage: d.passage, visibility: d.visibility, size: d.size, note: d.note || "" }); }
  const [x, y] = freeTerrainSpot(), nt = { id: "t" + uid(), typeId, x, y, rot: 0 };
  TBL.terrain.push(nt); tSel = { kind: "terrain", id: nt.id }; tSave(); renderTable();
}
function renderTable() {
  if (TBL === undefined) { TBL = load(TBLKEY, null); tHistReset(); }
  if (TBL) tSyncForms();
  regAllCustom();
  const v = $("tableView");
  if (!TBL) {
    v.innerHTML = `<div class="thead"><button class="btn small" data-thub>‹ Home</button><h1>Table</h1></div>${setupHTML()}`;
    return;
  }
  const s = SCN(TBL.scenarioId);
  const keep = v.querySelector(".tside.right")?.scrollTop || 0;
  v.innerHTML = `
    <div class="thead"><button class="btn small" data-thub>‹ Home</button><h1>${esc(s.name)}</h1>
      <span class="muted">${esc(TBL.sides.F.name)} vs ${esc(TBL.sides.E.name)}</span>
      <span class="spacer"></span>
      <button class="btn small" data-dice title="D">⚀ Dice</button>
      <button class="btn small" data-tundo title="Ctrl+Z" ${tHist.length ? "" : "disabled"}>↶ Undo</button>
      <button class="btn small ${namesOn() ? "primary" : ""}" data-tnames title="N" aria-pressed="${namesOn()}">Names</button>
      <button class="btn small ${tTool === "ruler" ? "primary" : ""}" data-ttool="ruler" title="M">Ruler</button>
      <button class="btn small ${tTool === "los" ? "primary" : ""}" data-ttool="los" title="L">Line of sight</button>
      <button class="btn small" data-tswap>Swap deployment zones</button>
      <button class="btn small ${TBL.step === "play" ? "primary" : ""}" data-tstep>${TBL.step === "play" ? "Back to setup" : "Start game"}</button>
      <button class="btn small quiet" data-tnew>${tConfirm === "tnew" ? "Clear table?" : "New table"}</button></div>
    <div class="tgrid">
      <aside class="tside left">${gameCardHTML()}${scenarioCard(s)}
        <details class="tcard tfold" data-fold="setup" ${foldOpen("setup", TBL.step !== "play")}><summary>Game setup</summary><ol class="tsteps">${STEPS.map((t, i) => `<li><label><input type="checkbox" data-tcheck="${i + 1}" ${TBL.checks[i + 1] ? "checked" : ""}> ${esc(t)}</label></li>`).join("")}</ol></details>
      </aside>
      <div class="tboard">
        <svg id="tSvg" viewBox="-0.7 -0.7 25.4 25.4" class="${tTool === "ruler" || tArm ? "crosshair" : ""}" role="img" aria-label="Battlefield">${boardSVG()}</svg>
        <p class="thint">${tMsg ? esc(tMsg) + " · " : ""}Drag to move (bases stop at models and Impassable terrain) · Turn with the handle (1°, Shift 15°), mouse wheel or Q / E (15°, Shift 5°) · Delete removes · M ruler · L line of sight · 1 / 2 spend activations · Esc deselects</p>
      </div>
      <aside class="tside right">
        <div class="tcard"><h4>Selected</h4>${selectedHTML()}</div>
        ${trayHTML("F")}${trayHTML("E")}
        <div class="tcard"><h4>Terrain</h4>
          <div class="tthemes">${Object.entries(TERRAIN_THEMES).map(([k, n]) => `<label><input type="checkbox" data-ttheme="${k}" ${TBL.themes.includes(k) ? "checked" : ""}> ${esc(n)}</label>`).join("")}</div>
          <div class="row"><label class="inline">Pieces <select data-tcount>${[6, 7, 8, 9, 10, 11, 12].map(n => `<option ${TBL.count === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
            <button class="btn small primary" data-tgen>Generate terrain</button><button class="btn small" data-tclear>Clear</button></div>
          <div class="row"><select id="tAddSel" aria-label="Terrain piece">${Object.entries(TERRAIN_THEMES).map(([k, n]) => `<optgroup label="${esc(n)}">${TERRAIN.filter(t => t.theme === k).map(t => `<option value="${t.id}">${esc(t.name)} [${t.passage}, ${t.visibility}, ${t.size}]</option>`).join("")}</optgroup>`).join("")}${factionOptions()}${warbandTerrainOptions()}</select>
            <button class="btn small" data-tadd>Add</button></div>
          ${factionPanel()}
          <ul class="tlegend"><li><i style="background:var(--t-stone)"></i>Blocking</li><li><i style="background:var(--t-low)"></i>Blocking, Tiny (see over)</li><li><i style="background:var(--t-wood)"></i>Obscuring</li><li><i style="background:var(--t-water)"></i>Clear, Difficult</li><li><i style="background:var(--t-road)"></i>Ideal</li><li><i style="background:var(--t-hill)"></i>Enhancing</li></ul>
        </div>
      </aside>
    </div>`;
  /* a newly selected model or piece: show its details from the top */
  const selId = tSel ? tSel.id : null;
  v.querySelector(".tside.right").scrollTop = selId && selId !== lastSelShown ? 0 : keep;
  lastSelShown = selId;
  bindBoard();
}
function redrawBoard() {
  const svg = $("tSvg"); if (!svg) return renderTable();
  svg.innerHTML = boardSVG();
  const sel = document.querySelector(".tside.right .tcard"); if (sel) sel.innerHTML = `<h4>Selected</h4>${selectedHTML()}`;
}

/* ---------- Board interaction ---------- */
function svgPoint(e) {
  const svg = $("tSvg"), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x, y: 24 - p.y };
}
function itemOf(kind, id) {
  if (kind === "model") return findModel(id)[0];
  if (kind === "terrain") return TBL.terrain.find(x => x.id === id);
  if (kind === "obj") return TBL.objectives.find(x => x.id === id);
  if (kind === "zone") return TBL.zones.find(x => x.id === id);
}
function rotateSel(by) {
  if (!tSel) return;
  const it = itemOf(tSel.kind, tSel.id); if (!it) return;
  if (tSel.kind === "model") it.facing = (it.facing + by + 360) % 360;
  if (tSel.kind === "terrain") it.rot = (it.rot + by + 360) % 360;
  tSave(); redrawBoard();
}
/* Shiho Errata list, play step: Giant Eagle's Fly High (Starting Phase: Elsewhere with Flank) and Heimin's Uncloak
   (swap in a Loyal Samurai that is Elsewhere; Heimin goes Elsewhere with Flank) */
const srLoyalSam = (x, side) => { const d = cardOf(x, side) || {}; return hasType(d, "loyal") && hasType(d, "samurai"); };
const uncloakCands = (m, side) => TBL.sides[side].models.filter(x => x.id !== m.id && x.where === "elsewhere" && !isGoneT(x) && srLoyalSam(x, side));
function srActs(m, side) {
  if (TBL.step !== "play" || m.where !== "table" || isGoneT(m)) return "";
  const d = cardOf(m, side) || {}; let h = "";
  if (d.flyHigh) h += `<button class="tbtn" data-tflyhigh="${m.id}" title="Fly High (Starting Phase): Elsewhere, gains Flank, returns on a later turn">Fly High</button>`;
  if (d.uncloak) { const c = uncloakCands(m, side);
    h += c.length ? `<select class="tbtn" data-tuncloak="${m.id}" title="Uncloak (2 Ki): a Loyal Samurai that is Elsewhere takes Heimin's place"><option value="">Uncloak…</option>${c.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select>`
      : `<button class="tbtn" disabled title="Uncloak needs a Loyal Samurai of yours Elsewhere (Flank or the Hidden Tunnel Entrance)">Uncloak</button>`; }
  return h;
}
function uncloak(hid, sid) {
  const [h, side] = findModel(hid), [s] = findModel(sid); if (!h || !s) return;
  const th = linkedTM(h), ts = linkedTM(s), tg = linkedTest();
  if (th) {
    if ((th.dmg || 0) > 0) { tMsg = `${h.name} is damaged: Uncloak only works while it is undamaged.`; return renderTable(); }
    if ((th.ki || 0) < 2) { tMsg = `${h.name} needs 2 Ki for Uncloak (it has ${th.ki || 0}).`; return renderTable(); }
    th.ki -= 2;
    if (ts) {   /* State Markers and Tokens move to the Samurai's card */
      ts.ki = Math.min(+((xDef(ts) || {}).kiCap) || 99, (ts.ki || 0) + (th.ki || 0)); th.ki = 0;
      ts.states = { ...(ts.states || {}) }; for (const [k, v] of Object.entries(th.states || {})) ts.states[k] = typeof v === "number" ? (ts.states[k] || 0) + v : v;
      th.states = {}; touchTest(tg, ts);
    }
    touchTest(tg, th);
  }
  const turn = playState().turn;
  Object.assign(s, { where: "table", x: h.x, y: h.y, facing: h.facing, act: actsLeft(h) });
  delete s.flankTurn;
  Object.assign(h, { where: "elsewhere", flank: true, flankTurn: turn + 1, flankEdge: h.flankEdge || "left edge", act: 0 });
  if (s.r > h.r) snapEdges(s);
  tMsg = `Uncloak: ${s.name} takes ${h.name}'s place with its ${s.act} Activation Counter${s.act === 1 ? "" : "s"}${th ? ", Ki and states" : ""}; the enemy model is Surprised. ${h.name} is Elsewhere with Flank (back on turn ${h.flankTurn}: pick the turn and edge).${th ? "" : " Spend Heimin's 2 Ki and move its tokens by hand."}`;
  tSave(); renderTable();
}
/* A Flank model placed on the table. The Shiho Return: from turn 3 the first Loyal & Booted model arriving on the
   opponent's edge each turn gains an extra Activation Counter; each Faction arrival lets an enemy take the facing test. */
function flankArrives(m, side) {
  const P = playState(), d = cardOf(m, side) || {}, notes = [];
  if (srSide(side)) {
    if (srFaction(d)) notes.push(`an enemy model takes a Ki Challenge Test (${4 + P.turn}); if it fails you may change its facing`);
    const booted = /\bBooted\b/.test(d.traits || "");
    if (m.flankEdge === OPP_EDGE && P.turn >= 3 && hasType(d, "loyal") && booted) {
      P.srExtra = P.srExtra || {};
      if (P.srExtra[side] !== P.turn) { P.srExtra[side] = P.turn; m.act = actsLeft(m) + 1; notes.push("first Loyal & Booted model on the opponent's edge this turn: +1 Activation Counter"); }
    }
    if (booted) notes.push("Booted: it may Walk now");
  }
  tMsg = notes.length ? `${m.name} arrives by Flank: ${notes.join("; ")}.` : "";
}
/* Keep the base on the table (a model moved past the edge stops when its base touches it) */
function snapEdges(m) {
  m.x = Math.min(24 - m.r, Math.max(m.r, m.x)); m.y = Math.min(24 - m.r, Math.max(m.r, m.y));
}
function bindBoard() {
  const svg = $("tSvg"); if (!svg) return;
  svg.addEventListener("pointerdown", e => {
    const p = svgPoint(e), el = e.target.closest("[data-k]");
    svg.setPointerCapture(e.pointerId);
    if (tTool === "ruler") { tRuler = { a: p, b: p }; tDrag = { mode: "ruler" }; return redrawBoard(); }
    if (tArm) {
      const [m, side] = findModel(tArm);
      if (m.where === "elsewhere" && m.flank && TBL.step === "play") flankArrives(m, side);
      Object.assign(m, { x: p.x, y: p.y, where: "table", facing: startFacing(p) });
      snapEdges(m); Object.assign(m, freeSpot(m, m)); tSel = { kind: "model", id: m.id }; tArm = null; tSave(); return renderTable();
    }
    if (!el) { tSel = null; return renderTable(); }
    const kind = el.dataset.k, id = el.dataset.id;
    if (kind === "rotate") { tDrag = { mode: "rotate", id }; return; }
    const it = itemOf(kind, id);
    const changed = !tSel || tSel.id !== id;
    tSel = { kind, id };
    if (kind === "obj" || kind === "zone") { tDrag = { mode: "click", kind, id }; return renderTable(); }
    tDrag = { mode: "move", kind, id, off: { x: it.x - p.x, y: it.y - p.y }, start: { x: it.x, y: it.y }, moved: false };
    if (kind === "model") {
      const [, side] = findModel(id);
      tMsg = "";
      Object.assign(tDrag, { B: moveBlockers(it), ghost: isGhost(it, side), lastOK: { x: it.x, y: it.y },
        btb0: btbWith(it).filter(([, s]) => s !== side).map(([o]) => o.id) });
    }
    if (changed) redrawBoard();
  });
  svg.addEventListener("pointermove", e => {
    const p = svgPoint(e);
    if (!tDrag) {
      const el = e.target.closest("[data-k='model']"), h = el ? el.dataset.id : null;
      if (h !== tHover) { tHover = h; if (tSel && tSel.kind === "model") redrawBoard(); }
      return;
    }
    if (tDrag.mode === "ruler") { tRuler.b = p; return redrawBoard(); }
    if (tDrag.mode === "rotate") {
      const it = itemOf(tSel.kind, tDrag.id), a = (Math.atan2(p.x - it.x, p.y - it.y) * 180 / Math.PI + 360) % 360;
      const snap = e.shiftKey ? 15 : 1, v = Math.round(a / snap) * snap % 360;
      if (tSel.kind === "model") it.facing = v; else it.rot = v;
      return redrawBoard();
    }
    if (tDrag.mode === "move") {
      const it = itemOf(tDrag.kind, tDrag.id);
      const target = { x: p.x + tDrag.off.x, y: p.y + tDrag.off.y }; tDrag.moved = true;
      if (tDrag.kind === "model") {
        if (tDrag.ghost) { Object.assign(it, clampBoard(it, target)); if (clearAt(it, it, tDrag.B)) tDrag.lastOK = { x: it.x, y: it.y }; }
        else Object.assign(it, stepTowards(it, clampBoard(it, target), tDrag.B));
      } else Object.assign(it, target);
      redrawBoard();
    }
  });
  const end = () => {
    if (!tDrag) return;
    if (tDrag.mode === "click") {
      const o = itemOf(tDrag.kind, tDrag.id);
      o.align = { N: "F", F: "E", E: "N" }[o.align];
      followZones();
    }
    if (tDrag.mode === "move" && tDrag.kind === "model" && tDrag.moved) {
      const [m, side] = findModel(tDrag.id);
      if (tDrag.ghost && !clearAt(m, m, tDrag.B)) { Object.assign(m, tDrag.lastOK); tMsg = `${m.name} moves through models and terrain, but can't end its move on Impassable terrain or another model.`; }
      const foes = btbWith(m).filter(([, s]) => s !== side), fresh = foes.filter(([o]) => !tDrag.btb0.includes(o.id));
      if (!tDrag.btb0.length && fresh.length > 1) tMsg = `${m.name} is now in base contact with ${fresh.length} enemy models. A model not already in BtB can only enter BtB with 1 enemy model per activation.`;
    }
    const wasMove = tDrag.mode === "move" || tDrag.mode === "rotate" || tDrag.mode === "click";
    tDrag = null; if (wasMove) tSave(); renderTable();
  };
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);
  svg.addEventListener("wheel", e => { if (!tSel || (tSel.kind !== "model" && tSel.kind !== "terrain")) return; e.preventDefault(); rotateSel((e.deltaY > 0 ? 1 : -1) * (e.shiftKey ? 5 : 15)); }, { passive: false });
}
/* Õsatsu: zones take the alignment of the objective at their centre */
function followZones() { for (const z of TBL.zones) if (z.follows != null && TBL.objectives[z.follows]) z.align = TBL.objectives[z.follows].align; }

/* ---------- Buttons, form fields and keys ---------- */
document.addEventListener("click", e => {
  if (VIEW !== "table") return;
  const t = e.target.closest("button"); if (!t) return;
  const d = t.dataset;
  if (d.thub !== undefined) return go("home");
  if (t.id === "tCreate") {
    if (tSetup.testId && !findTest(tSetup.testId)) tSetup.testId = "";
    if (!tSetup.testId && (!tSetup.you || !tSetup.them)) return toast("Start a test in Testing lists first, or add warbands in My lists.");
    newTable(tSetup); return renderTable();
  }
  if (d.troll) {
    if (d.troll === "extras") { tSetup.deployment = pick(Object.keys(DEPLOYMENTS)); tSetup.objSize = pick(["small", "large"]); tSetup.vim = pick(VIM_TYPES); }
    else { const list = d.troll === "any" ? SCENARIOS.map(x => x.id) : SCENARIO_ROLLS[d.troll]; tSetup.scenario = pick(list); toast(`Rolled ${SCN(tSetup.scenario).name}`); }
    return renderTable();
  }
  if (!TBL) return;
  if (d.tnew !== undefined) { if (tConfirm !== "tnew") { tConfirm = "tnew"; return renderTable(); } tConfirm = null; TBL = null; tHistReset(); store(TBLKEY, null); window.Sync?.remove?.("table", "current"); return renderTable(); }
  if (tConfirm) { tConfirm = null; renderTable(); }
  if (d.ttool) { tTool = tTool === d.ttool ? null : d.ttool; tRuler = null; return renderTable(); }
  if (d.tundo !== undefined) return tUndoStep();
  if (d.tnames !== undefined) { tNames = !namesOn(); store("bushido-names-v1", tNames); return renderTable(); }
  if (d.tswap !== undefined) { swapZones(); TBL.checks[6] = true; tSave(); return renderTable(); }
  if (d.tstep !== undefined) {
    TBL.step = TBL.step === "play" ? "setup" : "play";
    if (TBL.step === "play") { TBL.checks[10] = true; if (!TBL.play || !TBL.play.turn) startTurn(1); }
    tSave(); return renderTable();
  }
  if (d.tgen !== undefined) { generateTerrain(); TBL.checks[5] = true; tSel = null; tSave(); return renderTable(); }
  if (d.tclear !== undefined) { TBL.terrain = []; tSel = null; tMsg = ""; tSave(); return renderTable(); }
  if (d.tadd !== undefined) return addTerrain($("tAddSel").value);
  if (d.tfadd) return addTerrain(d.tfadd);
  if (d.tfsave !== undefined) {
    const name = $("tfName").value.trim(); if (!name) { tMsg = "Give the piece a name."; return renderTable(); }
    const nd = { id: "f" + uid(), name, faction: $("tfFaction").value.trim(), passage: $("tfPassage").value, visibility: $("tfVis").value, size: $("tfSize").value, note: "" };
    customList().push(nd); store(FACTION_KEY, customLib); regCustom(nd); tMsg = `Saved ${name}. Add as many copies as you need.`; return renderTable();
  }
  if (d.tfdel) { customLib = customList().filter(x => x.id !== d.tfdel); store(FACTION_KEY, customLib); return renderTable(); }
  if (d.tdelterr) { TBL.terrain = TBL.terrain.filter(x => x.id !== d.tdelterr); tSel = null; tSave(); return renderTable(); }
  if (d.talign) { const o = itemOf(tSel.kind, tSel.id); o.align = d.talign; followZones(); tSave(); return renderTable(); }
  if (d.tsel) { tSel = { kind: "model", id: d.tsel }; return renderTable(); }
  if (d.tarm) { tArm = tArm === d.tarm ? null : d.tarm; tTool = null; return renderTable(); }
  if (d.ttray) { const [m] = findModel(d.ttray); m.where = "tray"; delete m.flankTurn; tSave(); return renderTable(); }
  if (d.telse) { const [m] = findModel(d.telse); m.where = "elsewhere"; if (m.flank) { m.flankTurn = 2; m.flankEdge = "left edge"; } tSave(); return renderTable(); }
  if (d.tflyhigh) { const [m] = findModel(d.tflyhigh); Object.assign(m, { where: "elsewhere", flank: true, flankTurn: playState().turn + 1, flankEdge: m.flankEdge || "left edge" });
    tMsg = `${m.name} flies high: Elsewhere with Flank, back on turn ${m.flankTurn} (pick the turn and edge).`; tSave(); return renderTable(); }
  if (d.ttunnel) { const [m] = findModel(d.ttunnel); Object.assign(m, { where: "elsewhere", flank: true, flankTurn: playState().turn + 1, flankEdge: m.flankEdge || "left edge", tunnelled: playState().turn });
    tMsg = `${m.name} went down the tunnel: Elsewhere with Flank, back on turn ${m.flankTurn} (pick the turn and edge).`; tSave(); return renderTable(); }
  if (d.tstate) { const [m] = findModel(d.id); if (d.tstate === "aware") m.aware = !m.aware; else setTFlag(m, d.tstate); tSave(); return renderTable(); }
  if (d.tvim) { const [m, side] = findModel(d.tvim); const was = m.vim; TBL.sides[side].models.forEach(x => x.vim = false); m.vim = !was; if (m.vim) TBL.checks[8] = TBL.sides.F.models.some(x => x.vim) && TBL.sides.E.models.some(x => x.vim); tSave(); return renderTable(); }
  if (d.tauto) { autoDeploy(d.tauto); tSave(); return renderTable(); }
});
document.addEventListener("change", e => {
  if (VIEW !== "table") return;
  const d = e.target.dataset;
  if (d.tset) { tSetup[d.tset] = e.target.value; return renderTable(); }
  if (d.tuncloak && TBL && e.target.value) return uncloak(d.tuncloak, e.target.value);
  if (!TBL) return;
  if (d.tcheck) { TBL.checks[d.tcheck] = e.target.checked; return tSave(); }
  if (d.ttheme) { const k = d.ttheme; TBL.themes = e.target.checked ? [...new Set([...TBL.themes, k])] : TBL.themes.filter(x => x !== k); return tSave(); }
  if (d.tcount !== undefined) { TBL.count = +e.target.value; return tSave(); }
  if (d.tfturn) { findModel(d.tfturn)[0].flankTurn = +e.target.value; return tSave(); }
  if (d.tfedge) { findModel(d.tfedge)[0].flankEdge = e.target.value; return tSave(); }
  if (d.tghost) { findModel(d.tghost)[0].ghost = e.target.checked; return tSave(); }
});
document.addEventListener("keydown", e => {
  if (VIEW !== "table" || !TBL || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "")) return;
  const k = e.key.toLowerCase();
  if (k === "z" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); tUndoStep(); return; }
  if (k === "q" || k === "e") { e.preventDefault(); rotateSel((k === "e" ? 1 : -1) * (e.shiftKey ? 5 : 15)); }
  else if (k === "n") { tNames = !namesOn(); store("bushido-names-v1", tNames); renderTable(); }
  else if (k === "m") { tTool = tTool === "ruler" ? null : "ruler"; tRuler = null; renderTable(); }
  else if (k === "l") { tTool = tTool === "los" ? null : "los"; tRuler = null; renderTable(); }
  else if (k === "escape") { tSel = null; tArm = null; tTool = null; tRuler = null; renderTable(); }
  else if ((k === "delete" || k === "backspace") && tSel) {
    e.preventDefault();
    if (tSel.kind === "terrain") TBL.terrain = TBL.terrain.filter(x => x.id !== tSel.id);
    else if (tSel.kind === "model") findModel(tSel.id)[0].where = "tray";
    tSel = null; tSave(); renderTable();
  }
});
