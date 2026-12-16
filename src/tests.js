/* ---------- Testing lists: two warbands side by side with every stat, wounds, Ki, feats and states ----------
   Step 1 of the testing flow: import or pick two lists here. Step 2: the Table picks this test in its setup,
   and its models are linked to these (same ids). Wounds, Ki and states live here; position, facing,
   activations, turn, SP and VP live on the table. Killed models come off the table; Prone and Blind set on
   either screen show on both; the table's "Next turn" runs Ki Generation and End Phase removals here.
   Saved in bushido-tests-v1 and synced (collection "tests"), merged per model so a tablet and a laptop
   can change the same test at the same time. */
const TESTKEY = "bushido-tests-v1";
let TESTS = null;
const tests = () => TESTS || (TESTS = load(TESTKEY, {}));
const saveTests = () => store(TESTKEY, tests());
let xForm = null;               /* new test choices {F, E} */
let xOpen = new Set();          /* model cards opened in full */
let xConfirm = null, xDeleted = null;

const xDef = tm => tm.def || {};
const xW = tm => +xDef(tm).w || 1;
const xLS = tm => /\bLast Stand\b/i.test(xDef(tm).traits || "");
/* Killed and off the table: at 0 wounds, unless on Last Stand (then removed at the End Phase) */
/* Last Stand triggers at 0 wounds, or when Kazuo's Cub (Shiho Errata list) has all its boxes marked */
const xHit = tm => (tm.dmg || 0) >= xW(tm) || cubFull(tm, xDef(tm));
const xGone = tm => xHit(tm) && (!xLS(tm) || tm.removed);
const xOnLS = tm => xHit(tm) && xLS(tm) && !tm.removed;

/* The table, loaded on demand (it is only read from storage when first needed) */
function tbl() { if (TBL === undefined) { try { TBL = load(TBLKEY, null); } catch (e) { TBL = null; } } return TBL; }
const tableModel = id => { const t = tbl(); return t && t.testId ? [...t.sides.F.models, ...t.sides.E.models].find(m => m.id === id) : null; };
const WHERE = { table: "On the table", tray: "Not placed yet", elsewhere: "Elsewhere" };

let xKiUndo = null;
function touchTest(tg, tm) {
  const now = Date.now();
  if (tm) tm.u = now;
  tg.updated = now;
  saveTests();
  window.Sync?.pushTest?.(tg);
  xRecord(tg);
}
/* Undo for a test: a snapshot of both sides after each change (up to 100, in memory on this device).
   Another device's changes, and the table's Next turn, start the history again. */
const xHist = {};
const xSnap = tg => JSON.stringify(tg.sides);
function xHistReset(tg) { xHist[tg.id] = { last: xSnap(tg), stack: [] }; }
function xRecord(tg) {
  const h = xHist[tg.id]; if (!h) return xHistReset(tg);
  const cur = xSnap(tg);
  if (h.last !== cur) { h.stack.push(h.last); if (h.stack.length > 100) h.stack.shift(); h.last = cur; }
}
function xUndo(tg) {
  const h = xHist[tg.id]; if (!h || !h.stack.length) return false;
  const prev = JSON.parse(h.stack.pop()), now = Date.now(), same = (a, b) => JSON.stringify({ ...a, u: 0 }) === JSON.stringify({ ...b, u: 0 });
  for (const sd of ["F", "E"]) {
    const cur = tg.sides[sd];
    /* what changed gets a new timestamp, so the other device takes the undone version when it merges */
    cur.models = prev[sd].models.map(pm => { const c = cur.models.find(m => m.id === pm.id); return c && same(c, pm) ? c : { ...pm, u: now }; });
    cur.cards = prev[sd].cards.map((pc, i) => { const c = cur.cards[i]; return c && same(c, pc) ? c : { ...pc, u: now }; });
  }
  tg.updated = now; saveTests(); window.Sync?.pushTest?.(tg);
  h.last = xSnap(tg);
  return true;
}
function newTest(fId, eId) {
  const now = Date.now();
  const side = id => {
    const w = WB[id];
    return { wbId: id, name: w.name, sub: w.sub || "",
      models: w.models.map(d => ({ id: "x" + uid() + uid(), def: clone(d), dmg: 0, ki: 0, used: {}, states: startStates(d), u: now })),
      cards: (w.cards || []).map(c => ({ name: c.name, type: c.type, text: c.text, done: false, u: now })) };
  };
  const tg = { id: "tg" + uid() + uid(), created: now, updated: now, name: `${WB[fId].name} vs ${WB[eId].name}`, sides: { F: side(fId), E: side(eId) } };
  tests()[tg.id] = tg;
  touchTest(tg);
  return tg;
}
const findTest = id => tests()[id] || null;
function findTM(tg, id) { for (const s of ["F", "E"]) { const m = tg.sides[s].models.find(x => x.id === id); if (m) return [m, s]; } return [null, null]; }

/* Merge a copy from another device: newer model / card wins, piece by piece */
function mergeTest(mine, theirs) {
  const out = clone(theirs);
  let mineNewer = false;
  for (const s of ["F", "E"]) {
    const a = mine.sides[s], b = out.sides[s];
    b.models = b.models.map(bm => { const am = a.models.find(x => x.id === bm.id); if (am && (am.u || 0) > (bm.u || 0)) { mineNewer = true; return am; } return bm; });
    b.cards = b.cards.map((bc, i) => { const ac = a.cards[i]; if (ac && (ac.u || 0) > (bc.u || 0)) { mineNewer = true; return ac; } return bc; });
    /* models added or removed on one device (Shōgo-Ryu splitting off or rejoining Mizuko) */
    for (const am of a.models) if (!b.models.some(x => x.id === am.id) && (am.u || 0) > (theirs.updated || 0)) {
      const i = b.models.findIndex(x => x.id === am.partOf); b.models.splice(i < 0 ? b.models.length : i + 1, 0, am); mineNewer = true;
    }
    b.models = b.models.filter(bm => !(bm.partOf && !a.models.some(x => x.id === bm.id) && ((a.models.find(x => x.id === bm.partOf) || {}).u || 0) > (bm.u || 0)));
  }
  out.updated = Math.max(mine.updated || 0, theirs.updated || 0);
  return [out, mineNewer];
}

/* ---------- Turn hooks called by the table ---------- */
/* Starting Phase: Ki Generation (first number of the Ki statistic, up to the cap); once-per-turn feats reset;
   Run and Blind markers from last turn go. End Phase of the previous turn: Last Stand models are removed. */
function testStartTurn(tg, n) {
  const notes = [], gone = [], earth = [];
  for (const s of ["F", "E"]) for (const tm of tg.sides[s].models) {
    if (n > 1 && xOnLS(tm)) { tm.removed = true; gone.push(tm.def.name); }
    /* Earth Tokens (Zuo Ci's Channel) are removed in the End Phase */
    if (n > 1 && tm.states && tm.states.Earth) { delete tm.states.Earth; earth.push(xDef(tm).name); tm.u = Date.now(); }
    if (xGone(tm)) continue;
    kiGenerate(tm, tg.sides[s].cards);
    for (const k in tm.used || {}) if (tm.used[k] === "OpT") delete tm.used[k];
    delete tm.states.Run; delete tm.states.Blind; delete tm.virtueFx; delete tm.poolFx;
    tm.u = Date.now();
  }
  if (gone.length) notes.push(`removed at the End Phase (Last Stand): ${gone.join(", ")}`);
  for (const s of ["F", "E"]) notes.push(...formStartNotes(tg.sides[s]));
  if (earth.length) notes.push(`Earth Tokens removed (End Phase): ${earth.join(", ")}`);
  /* States to resolve in the Starting Phase (the app doesn't change them: tick them off on the cards) */
  /* The Imperial March: the opposing warband's models cannot spend Ki to remove Death Sentence */
  const march = s => (tg.sides[s].cards || []).some(c => norm(c.name) === "the imperial march");
  const dis = [], ds = [], dsLocked = [];
  for (const s of ["F", "E"]) for (const tm of tg.sides[s].models) {
    if (xGone(tm)) continue;
    const locked = march(s === "F" ? "E" : "F");
    for (const k in tm.states || {}) { const b = baseState(k); if (b === "Diseased") dis.push(xDef(tm).name); else if (b === "Death Sentence") (locked ? dsLocked : ds).push(xDef(tm).name); }
  }
  if (dis.length) notes.push(`Diseased, remove a Disease marker and an Activation Counter: ${[...new Set(dis)].join(", ")}`);
  if (ds.length) notes.push(`Death Sentence, may spend 3 Ki to remove one: ${[...new Set(ds)].join(", ")}`);
  if (dsLocked.length) notes.push(`Death Sentence stays (The Imperial March: no Ki to remove it): ${[...new Set(dsLocked)].join(", ")}`);
  touchTest(tg); xHistReset(tg);
  return notes;
}

/* What the table is showing, read from the shared table */
function xTableStrip() {
  const t = TBL, P = t.play || { turn: 0, sp: { F: 0, E: 0 }, vp: { F: 0, E: 0 } };
  const cnt = k => ["F", "E"].map(sd => t.sides[sd].models.filter(m => m.where === k).length).join(" v ");
  return `<p class="note xstrip"><b>On the table</b> · ${P.turn ? `Turn ${P.turn}` : "setting up"} · SP ${P.sp.F}–${P.sp.E} · VP ${P.vp.F}–${P.vp.E} · placed ${cnt("table")}${t.updated ? ` · updated ${new Date(t.updated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}</p>`;
}
/* An existing table can be linked to a test when the same models are on both (matched by name) */
function xMatch(tg) {
  const t = tbl(); if (!t) return null;
  const pairs = [];
  for (const sd of ["F", "E"]) {
    const used = new Set(), tm = tg.sides[sd].models;
    if (tm.length !== t.sides[sd].models.length) return null;
    for (const m of t.sides[sd].models) {
      const x = tm.find(y => !used.has(y.id) && y.def.name === m.name); if (!x) return null;
      used.add(x.id); pairs.push([m, x.id]);
    }
  }
  return pairs;
}
const xCanLink = tg => !!xMatch(tg);
function xLinkTable(tg) {
  const pairs = xMatch(tg); if (!pairs) return toast("The models on that table don't match this test.");
  pairs.forEach(([m, id]) => { m.id = id; });
  TBL.testId = tg.id; tSave(); render(); toast("Table linked to this test.");
}

/* ---------- Screens ---------- */
function renderTests() {
  const v = $("testView");
  const wbs = Object.values(WB).sort((a, b) => a.name.localeCompare(b.name));
  if (!xForm) xForm = { F: wbs[0]?.id || "", E: (wbs[1] || wbs[0])?.id || "" };
  const all = Object.values(tests()).sort((a, b) => b.updated - a.updated);
  const opt = (id, cur) => `<option value="${esc(id)}" ${id === cur ? "selected" : ""}>${esc(WB[id].name)}</option>`;
  const pick = (s, label) => `<div class="xpick ${s}"><label>${label}<select data-xform="${s}">${wbs.map(w => opt(w.id, xForm[s])).join("")}</select></label>
    <label class="btn small file-btn" for="xPdf${s}">Import list PDF</label><input type="file" id="xPdf${s}" data-xpdf="${s}" accept="application/pdf,.pdf" hidden></div>`;
  v.innerHTML = `<div class="thead"><button class="btn small" data-area="home">‹ Home</button><h1>Testing lists</h1></div>
    <div class="sec-h"><h2>New test</h2></div>
    <div class="xnew">${pick("F", "Your list")}${pick("E", "Opponent's list")}
      <p class="note" id="xNote" role="status">Pick two warbands, or import a newrecruit.eu PDF for either side.</p>
      <div class="row"><button class="btn primary" data-xnew ${wbs.length ? "" : "disabled"}>Start test</button></div></div>
    <div class="sec-h"><h2>Tests</h2><span>${all.length}</span></div>
    <div class="slots">${all.map(tg => {
      const st = s => tg.sides[s].models.filter(m => !xGone(m)).length + "/" + tg.sides[s].models.length;
      return `<div class="slot"><div class="slot-main"><b>${esc(tg.name)}</b><span>Standing ${st("F")} v ${st("E")} · ${esc(dayLabel(tg.updated))}${tbl() && TBL.testId === tg.id ? " · on the table" : ""}</span></div>
        <button class="btn small primary" data-xopen="${tg.id}">Open</button>
        <button class="btn small ${xConfirm === tg.id ? "danger" : "quiet"}" data-xdel="${tg.id}">${xConfirm === tg.id ? "Delete?" : "Delete"}</button></div>`;
    }).join("") || `<p class="empty">No tests yet.</p>`}</div>`;
}

function xPips(n, filled, kind, id) {
  return pips(n, filled, kind, id).replace(/data-pip="/g, 'data-xpip="').replace(/data-m="/g, 'data-xm="');
}
function xChips(tm, noShame) {
  return Object.entries(tm.states || {}).filter(([k]) => !(noShame && k === "Shame")).map(([k, c]) => `<button class="chip cat-${CAT[k] || "neutral"}" data-xchip="${esc(k)}" data-xm="${tm.id}"><i></i>${esc(k)}${c > 1 ? `<span class="c num">${c}</span>` : ""}</button>`).join("");
}
/* The Dragon Banner on a Table made from this test: Hida within 6" of an enemy (edge to edge) and LoS from the
   model to him, with Hida counted as Medium and the model as Aware. null when either isn't on the table. */
function bannerTable(mid, bid) {
  const t = tbl(); if (!t || !t.testId || typeof losCheck !== "function" || TBL !== t) return null;
  const tg = curTest(); if (!tg || tg.id !== t.testId) return null;
  const on = id => { for (const s of ["F", "E"]) { const q = t.sides[s].models.find(x => x.id === id); if (q) return [q, s]; } return [null, null]; };
  const [a, sa] = on(mid), [b, sb] = on(bid);
  if (!a || !b || a.where !== "table" || b.where !== "table") return null;
  const near = t.sides[sb === "F" ? "E" : "F"].models.some(e => e.where === "table" && !isGoneT(e) && dist(e, b) - e.r - b.r <= 6 + 1e-6);
  if (!near) return { on: false, auto: true, why: "Hida isn't within 6\" of an enemy" };
  const size = b.size, aware = a.aware;
  if ((SIZE_RANK[b.size] || 2) < SIZE_RANK.Medium) b.size = "Medium";
  a.aware = true;
  let r; try { r = losCheck(a, sa, b, sb); } finally { b.size = size; a.aware = aware; }
  return { on: r.los, auto: true, why: r.los ? "Hida is within 6\" of an enemy and in sight" : losText(r) };
}
/* Enemy models in this test costing more than 10 rice (the banner's Vengeance targets) */
function bannerFoes(tm) {
  const tg = curTest(); if (!tg) return null;
  const s = findTM(tg, tm.id)[1]; if (!s) return null;
  return tg.sides[s === "F" ? "E" : "F"].models.filter(x => !xGone(x) && +xDef(x).rice > 10).map(x => xDef(x).name);
}
/* models of one side, killed ones last, with the communal card beside the models that use it */
function xModelsHTML(S, sd) {
  const ordered = [...S.models.filter(m => !xGone(m)), ...S.models.filter(xGone)], html = ordered.map(tm => xModelHTML(tm, S, sd));
  const ci = S.cards.indexOf(communalCard(S.cards));
  if (ci >= 0) { let at = -1; ordered.forEach((m, i) => { if (usesPool(xDef(m), S.cards) && (!xGone(m) || at < 0 || xGone(ordered[at]))) at = i; }); html.splice(at + 1, 0, communalHTML(S.cards[ci], "xpool", sd + ":" + ci)); }
  return html.join("");
}
/* Context for warband-wide rules (The Shiho Return): models of this side, the table's turn when this test is on the table */
function xCtx(side) {
  const tg = curTest(), t = tbl(), turn = t && tg && t.testId === tg.id && t.play ? t.play.turn : 0;
  return { models: side.models, def: xDef, inPlay: x => !xGone(x) && ((tableModel(x.id) || {}).where !== "elsewhere") && !x.elsewhere, turn };
}
function xModelHTML(tm, side, sd) {
  const cards = side.cards, bst = bannerState(tm, side.models, true), ctx = xCtx(side), locked = shameLocked(cards, side.models, xGone), d = bannerDef(themeDef(fixDef(xDef(tm)), tm, cards, ctx), bst), st = d.stats || {}, gone = xGone(tm), ls = xOnLS(tm), w = xW(tm), cap = +d.kiCap || 0;
  const weapons = (d.weapons || []).filter(x => !(!x.s && /,/.test(x.n)));
  const feats = (d.feats || []).map(f => {
    const used = f.lim && (tm.used || {})[f.n], off = featOff(tm, f), can = !gone && !used && !off && kiAvail(tm, cards) >= kiCost(f) && !(shameFeat(f) && (locked || !(tm.states || {}).Shame));
    return `<button class="feat ${used ? "used" : ""} ${off ? "eq-gone" : ""}" data-xfeat="${esc(f.n)}" data-xm="${tm.id}" ${can ? "" : "disabled"} title="${esc(f.d || "")}"><span class="cost">${f.c}</span>${esc(f.n)}${f.lim ? ` · ${f.lim}` : ""}</button>`;
  }).join("");
  const open = xOpen.has(tm.id);
  return `<article class="m ${gone ? "dead" : ""} ${ls ? "on-ls" : ""}">
    <div class="m-head"><div class="m-name">${avatar(d)}<span class="m-nt"><span>${esc(d.name)}</span>${typesLine(d)}</span>${attachTags(tm, { ...d, weapons }, `data-xm="${tm.id}"`)}</div>${rcTag(tm)}
      ${(() => { const q = tableModel(tm.id); return q && !gone ? `<span class="pill xwhere ${q.where}">${WHERE[q.where] || ""}${q.where === "table" && q.act !== undefined ? ` · ${q.act} act` : ""}</span>` : formPill(tm); })()}
      ${gone ? `<span class="pill dead">Killed</span>` : ls ? `<button class="pill ls" data-rule="Last Stand">Last Stand</button>` : ""}</div>
    <div class="statline xstat">
      <div><small>Mel</small><b class="num">${stat(st.mp, st.mb)}</b></div><div><small>Rng</small><b class="num">${stat(st.rp, st.rb)}</b></div>
      <div><small>Mov</small><b class="num">${stat(st.mv, st.mvb)}</b></div><div><small>Ki</small><b class="num">${d.kiGen ?? "–"}/${d.kiCap ?? "–"}</b></div>
      <div><small>Size</small><b class="num">${esc(st.size || "–")}</b></div></div>
    <div class="track w"><span class="track-label">Wounds</span>${xPips(w, tm.dmg || 0, "w", tm.id)}<span class="track-val num"><b>${Math.max(0, w - (tm.dmg || 0))}</b>/${w}</span></div>
    ${cubTrack(tm, d, (n, c) => xPips(n, c, "c", tm.id))}
    ${usesPool(d, cards) ? poolLine(d, cards, "xpool", sd + ":" + cards.indexOf(communalCard(cards))) : cap ? `<div class="track k"><span class="track-label">Ki</span>${xPips(cap, tm.ki || 0, "k", tm.id)}<span class="track-val num"><b>${tm.ki || 0}</b> <span class="muted">+${+d.kiGen || 0} each turn</span></span></div>` : ""}
    ${themeLine(d, tm, cards, ctx)}
    ${shameLockLine(tm, locked, gone)}
    ${gone ? "" : bannerLine(bst, "xbanner", tm.id, bst && bst.on ? bannerFoes(tm) : null)}
    <div class="states">${shameCtl(tm, cards, `data-xshame="1" data-xm="${tm.id}" data-d`, gone, locked)}${xChips(tm, hasPTN(cards))}${gone ? "" : `<button class="add-state" data-xaddstate="${tm.id}">+ State</button>`}${virtueBtns(tm, d, cards, gone, "x")}</div>
    ${feats ? `<div class="feats">${feats}</div>` : ""}
    ${d.traits ? traitBlock(d.traits, "xtraits") : ""}
    <button class="more" data-xdetail="${tm.id}">${open ? "Hide card ▴" : "Full card ▾"}</button>
    ${open ? `<div class="detail">
      ${weapons.length ? `<div><h4>Weapons</h4>${weapons.map(x => `<div class="wpn"><b>${esc(x.n)} ${esc(x.s || "")}${x.range ? ` · ${esc(x.range)}"` : ""}${x.eq ? '<span class="eq">Equip</span>' : ""}</b><em>${ruleList(x.t || "")}</em></div>`).join("")}</div>` : ""}
      ${(d.equip || []).length ? `<div><h4>Attached cards</h4>${d.equip.map(e => `<p class="${eqOff(tm, e.n) ? "eq-off" : ""}"><button class="rule" data-eqcard="${esc(e.n)}" data-xm="${tm.id}">${esc(e.n)}</button>${eqOff(tm, e.n) ? " (discarded)" : ""}: ${esc(e.d)}</p>`).join("")}</div>` : ""}
      ${(d.feats || []).length ? `<div><h4>Ki feats</h4>${d.feats.map(f => `<p><b>${esc(f.n)}</b> (${f.c} Ki${f.tm ? ", " + esc(f.tm) : ""}${f.sub ? ", " + esc(f.sub) : ""}${f.limText ? ", " + esc(f.limText) : ""}): ${esc(f.d)}</p>`).join("")}</div>` : ""}
      ${(d.notes || []).length ? `<div><h4>Unique effects</h4>${d.notes.map(n => `<p><b>${esc(n.n)}</b>: ${esc(n.d).replace(/\n/g, "<br>")}</p>`).join("")}</div>` : ""}
      ${(d.immune || []).length ? `<div><h4>Immune to</h4><p>${d.immune.join(", ")}</p></div>` : ""}
      ${d.rice != null ? `<p class="tap-hint">${esc(String(d.rice))} Rice · underlined rules open their definition.</p>` : ""}
    </div>` : ""}
  </article>`;
}
function renderTest(id) {
  const v = $("testView"), tg = findTest(id);
  if (!tg) { VIEW = "tests"; return renderTests(); }
  const side = s => {
    const S = tg.sides[s], up = S.models.filter(m => !xGone(m)).length, wd = S.models.reduce((a, m) => a + Math.min(m.dmg || 0, xW(m)), 0);
    return `<section class="xside ${s}">
      <div class="xside-h"><b>${esc(S.name)}</b><span>${up} of ${S.models.length} standing · ${wd} wounds taken</span></div>
      ${xModelsHTML(S, s)}
      ${S.cards.length ? `<div class="sec-h"><h2>Cards</h2></div>${S.cards.map((c, i) => communalCard([c]) ? "" : `<div class="card ${c.done ? "done" : ""}"><button class="check ${c.done ? "on" : ""}" data-xcard="${s}:${i}" aria-label="Mark ${esc(c.name)} as resolved">${c.done ? "✓" : ""}</button><div><span class="card-type">${esc(c.type)}</span><b>${esc(c.name)}</b><p>${esc(c.text)}</p></div></div>`).join("")}` : ""}
    </section>`;
  };
  const onTable = !!(tbl() && TBL.testId === tg.id), other = !!tbl() && !onTable, canLink = other && xCanLink(tg);
  /* each side scrolls on its own: keep where each was when the screen redraws */
  const keep = [...v.querySelectorAll(".xside")].map(el => el.scrollTop), keepId = v.dataset.test;
  v.dataset.test = tg.id;
  if (!xHist[tg.id]) xHistReset(tg);
  v.innerHTML = `<div class="thead"><button class="btn small" data-area="tests">‹ Testing lists</button><h1>${esc(tg.name)}</h1><span class="spacer"></span>
      <button class="btn small" data-xundo="${tg.id}" title="Undo the last change (Ctrl+Z)" ${xHist[tg.id].stack.length ? "" : "disabled"}>↶ Undo</button>
      <button class="btn small" data-xallcards="${tg.id}" title="Expand or hide every model's full card">${["F", "E"].every(sd => tg.sides[sd].models.every(m => xOpen.has(m.id))) ? "Hide cards" : "Expand cards"}</button>
      <button class="btn small" data-xki="${tg.id}" title="Ki Generation for every standing model, as at the start of a turn">Generate Ki</button>
      <button class="btn small ${onTable ? "" : "primary"}" data-xtable="${tg.id}">${onTable ? "Open the table" : "Set up the table"}</button></div>
    ${onTable ? xTableStrip() : `<p class="note">Wounds, Ki, feats and states. Turn, scores, positions and activations are on the Table: ${other ? "the table that is set up isn't linked to this test." : "set it up there (this device or another one with your sync code) and pick this test."}${canLink ? ` <button class="btn small" data-xlink="${tg.id}">Link that table to this test</button>` : ""}</p>`}
    <div class="xgrid">${side("F")}${side("E")}</div>`;
  if (keepId === tg.id) v.querySelectorAll(".xside").forEach((el, i) => el.scrollTop = keep[i] || 0);
}

/* ---------- Changes ---------- */
function xChange(tg, tm, fn) { fn(); touchTest(tg, tm); render(); }
function xStateSheet(tg, tm) {
  const cards = tg.sides[findTM(tg, tm.id)[1]].cards, imm = themeDef(xDef(tm), tm, cards).immune || [], isImm = k => imm.includes(baseState(k)) || imm.includes(k);
  sheet(`<h3>${esc(tm.def.name)}</h3><p class="sub">Tap a state to add it. Tap it on the card to change it.</p>
    <div class="grid-states">${stateList(cards).map(([k, c]) => `<button data-xpick="${esc(k)}" data-xm="${tm.id}" ${isImm(k) ? "disabled" : ""}><i style="background:var(--${c === "harm" ? "harm" : c === "fire" ? "fire" : c === "poison" ? "poison" : c === "good" ? "ki" : "muted"})"></i>${esc(k)}${isImm(k) ? "<small>Immune</small>" : tm.states[k] ? `<small>×${tm.states[k]}</small>` : ""}</button>`).join("")}</div>`);
}
function xChipSheet(tm, k) {
  sheet(`<h3>${esc(k)}</h3><p class="sub">${esc(tm.def.name)}</p>
    <div class="row"><button class="btn" data-xst="${esc(k)}" data-xm="${tm.id}" data-d="-1">−1</button><b class="num" style="font-size:20px;padding:0 10px">${tm.states[k] || 0}</b><button class="btn" data-xst="${esc(k)}" data-xm="${tm.id}" data-d="1">+1</button>
    <button class="btn danger" data-xst="${esc(k)}" data-xm="${tm.id}" data-d="-99">Remove</button></div>`);
}
const curTest = () => VIEW.startsWith("test:") ? findTest(VIEW.slice(5)) : null;

document.addEventListener("click", e => {
  if (VIEW !== "tests" && !VIEW.startsWith("test:") && !$("sheetHost").innerHTML) return;
  const t = e.target.closest("button"); if (!t) return;
  const d = t.dataset;
  if (d.xdel === undefined) xConfirm = null;
  if (d.xnew !== undefined) {
    if (!xForm.F || !xForm.E) return;
    const tg = newTest(xForm.F, xForm.E); return go("test:" + tg.id);
  }
  if (d.xopen) return go("test:" + d.xopen);
  if (d.xdel) {
    if (xConfirm !== d.xdel) { xConfirm = d.xdel; return renderTests(); }
    const gone = tests()[d.xdel]; delete tests()[d.xdel]; saveTests(); window.Sync?.remove("tests", d.xdel); xConfirm = null; xDeleted = gone; renderTests();
    return toast(`Deleted ${gone.name}`, false, `<button data-xundel="1">Undo</button>`);
  }
  if (d.xundel !== undefined && xDeleted) {
    const tg = xDeleted; xDeleted = null; tests()[tg.id] = tg; tg.updated = Date.now(); saveTests(); window.Sync?.pushTest?.(tg);
    $("toastHost").innerHTML = ""; return VIEW === "tests" ? renderTests() : render();
  }
  if (d.xundo) {
    const tg = findTest(d.xundo); if (tg && xUndo(tg)) { render(); toast("Undone"); }
    return;
  }
  if (d.xlink) return xLinkTable(findTest(d.xlink));
  if (d.xki) {
    const tg = findTest(d.xki), before = {}, pools = ["F", "E"].map(sd => (communalCard(tg.sides[sd].cards) || {}).pool || 0); let gained = 0;
    for (const sd of ["F", "E"]) for (const tm of tg.sides[sd].models) {
      before[tm.id] = tm.ki || 0; if (xGone(tm)) continue;
      gained += kiGenerate(tm, tg.sides[sd].cards); tm.u = Date.now();
    }
    xKiUndo = { id: tg.id, before, pools }; touchTest(tg); render();
    return toast(`+${gained} Ki generated`, false, `<button data-xkiundo="1">Undo</button>`);
  }
  if (d.xkiundo && xKiUndo) {
    const tg = findTest(xKiUndo.id); if (tg) { for (const sd of ["F", "E"]) { for (const tm of tg.sides[sd].models) if (tm.id in xKiUndo.before) { tm.ki = xKiUndo.before[tm.id]; tm.u = Date.now(); } const c = communalCard(tg.sides[sd].cards); if (c) { c.pool = xKiUndo.pools[sd === "F" ? 0 : 1]; c.u = Date.now(); } } touchTest(tg); }
    xKiUndo = null; $("toastHost").innerHTML = ""; return render();
  }
  if (d.xtable) {
    const tg = findTest(d.xtable);
    if (!(tbl() && TBL.testId === tg.id)) tSetup = { ...(tSetup || { scenario: "sacred-idols", deployment: "baseline", objSize: "small", vim: "Open" }), testId: tg.id, you: tg.sides.F.wbId, them: tg.sides.E.wbId };
    if (tbl() && TBL.testId !== tg.id) toast("A different table is set up on this device. Use New table there to start this one.");
    return go("table");
  }
  const tg = curTest(); if (!tg) return;
  const [tm] = d.xm ? findTM(tg, d.xm) : [null];
  if (d.xpip === "c" && tm) {   /* Kazuo's Cub */
    const i = +d.i, next = (tm.cub || 0) === i + 1 ? i : i + 1;
    if (xLS(tm) && cubFull(tm, xDef(tm)) && next < (tm.cub || 0)) return toast("Last Stand: wounds can't be recovered.");
    xChange(tg, tm, () => { tm.cub = next; if (!xHit(tm)) tm.removed = false; });
    return cubFull(tm, xDef(tm)) && xLS(tm) ? toast(`The Cub's boxes are all marked: ${xDef(tm).name} is on Last Stand until the End Phase`) : undefined;
  }
  if (d.xpbto) { const [t] = findTM(tg, d.xpbto); closeSheet(); if (!t) return; xChange(tg, t, () => poolApply(t, d.xpbk, d.xpbf)); return toast(`${xDef(t).name}: +1 ${d.xpbk === "rp" ? "Ranged" : "Melee"} Pool until the End Phase (${d.xpbf})`); }
  if (d.xvgive || d.xvspend || d.xvto || d.xvuse) {
    const sd = findTM(tg, d.xvgive || d.xvspend || d.xvfrom || d.xvm)[1]; if (!sd) return;
    const ctx = xCtx(tg.sides[sd]), M = id => findTM(tg, id)[0];
    if (d.xvgive) return sheet(virtueGiveSheet(M(d.xvgive), ctx, "x"));
    if (d.xvspend) return sheet(virtueSpendSheet(M(d.xvspend), ctx, "x"));
    closeSheet();
    if (d.xvto) { const m = M(d.xvfrom), t = M(d.xvto); xChange(tg, t, () => { t.states = t.states || {}; t.states.Virtue = 1; }); xChange(tg, m, () => { m.used = m.used || {}; m.used.Virtue = "OpT"; }); return toast(`${xDef(t).name} has a Virtue Token`); }
    const m = M(d.xvm); let msg = ""; xChange(tg, m, () => { msg = virtueUse(m, d.xvuse, ctx); }); return toast(msg);
  }
  if (d.xpip && tm) {
    const i = +d.i, f = d.xpip === "w" ? "dmg" : "ki", next = (tm[f] || 0) === i + 1 ? i : i + 1;
    if (f === "dmg" && xLS(tm) && (tm.dmg || 0) >= xW(tm) && next < tm.dmg) return toast("Last Stand: wounds can't be recovered.");
    let fnotes = [];
    xChange(tg, tm, () => { tm[f] = next; if (f === "dmg" && next < xW(tm)) tm.removed = false; if (f === "dmg") { const sd = findTM(tg, tm.id)[1]; fnotes = formAfterDamage(tg.sides[sd]); fnotes.length && touchTest(tg); } });
    return fnotes.length ? toast(fnotes.join(" ")) : undefined;
  }
  if (d.eqcard && tm) return sheet(attachSheetHTML(tm, tm.def, d.eqcard, `data-xm="${tm.id}"`));
  if (d.eqflip && tm) { closeSheet(); let off; xChange(tg, tm, () => { off = attachFlip(tm, d.eqflip); }); return toast(off ? `${d.eqflip} discarded` : `${d.eqflip} restored`); }
  if (d.xfeat && tm) {
    const f = (tm.def.feats || []).find(x => x.n === d.xfeat); if (!f) return;
    if (featOff(tm, f)) return toast(`${f.from} has been discarded.`);
    if (f.n === "Uncloak" && tm.def.uncloak) {
      if ((tm.dmg || 0) > 0) return toast(`${tm.def.name} is damaged: Uncloak only works while it is undamaged.`);
      if ((tbl() || {}).testId === tg.id && tableModel(tm.id)) return toast("Use the Uncloak list on Heimin's row on the Table: it spends the 2 Ki, swaps the models and moves Heimin's Ki and states.");
    }
    const side = tg.sides[findTM(tg, tm.id)[1]], now = Date.now();
    let eqNote = "";
    xChange(tg, tm, () => {
      eqNote = attachAfterFeat(tm, f);
      if (!xCost(f)) kiSpend(tm, side.cards, f.c);
      if (f.lim) { tm.used = tm.used || {}; tm.used[f.n] = f.lim; }
      useShameFeat(tm, f);
      if (f.n === "Fly High" && isCombined(tm)) formSplit(side, tm, def => ({ def, dmg: 0, ki: 0, used: {}, states: {}, u: now }));
    });
    if (f.n === "Uncloak" && tm.def.uncloak) return toast(UNCLOAK_NOTE);
    if (f.n === "Fly High" && isMizuko(tm)) return toast("Fly High: Mizuko stays (Ki, states and counters), Shōgo-Ryu goes Elsewhere with the dragon's wounds.");
    if (f.n === "Eight Petal Comet" && tm.partOf) return sheet(formSheet(tm, "xform"));
    if (poolFeat(f, side.cards)) return sheet(poolSheet(tm, f, xCtx(side), "x"));
    if (eqNote) return toast(`${tm.def.name}: ${f.n} (−${f.c} Ki).${eqNote}`);
    return toast(xCost(f) ? `${tm.def.name}: ${f.n}. Take off the X Ki you spend on the Ki track.` : `${tm.def.name}: ${f.n} (−${f.c} Ki)`);
  }
  if (d.xbanner) { const [bm] = findTM(tg, d.xbanner); if (bm) return xChange(tg, bm, () => { bm.banner = !bm.banner; }); }
  if (d.xhk) { const [hm] = findTM(tg, d.xhk); $("toastHost").innerHTML = ""; return hm && xChange(tg, hm, () => { if (--hm.states.Shame <= 0) delete hm.states.Shame; }); }
  if (d.xshame && tm) { if (+d.d < 0 && shameLocked(tg.sides[findTM(tg, tm.id)[1]].cards, tg.sides[findTM(tg, tm.id)[1]].models, xGone)) return toast(SHAME_LOCK, false, `<button data-xhk="${tm.id}">Hari-Kiri: remove</button>`); if (+d.d > 0) { const no = stateRefused(tm, "Shame"); if (no) return toast(no); } return xChange(tg, tm, () => { const n = (tm.states.Shame || 0) + +d.d; if (n <= 0) delete tm.states.Shame; else tm.states.Shame = n; }); }
  if (d.xaddstate && tm) return xStateSheet(tg, findTM(tg, d.xaddstate)[0]);
  if (d.xaddstate) return xStateSheet(tg, findTM(tg, d.xaddstate)[0]);
  if (d.xpick && tm) { closeSheet(); const no = stateRefused(tm, d.xpick); if (no) return toast(no); return xChange(tg, tm, () => { tm.states[d.xpick] = (tm.states[d.xpick] || 0) + 1; }); }
  if (d.xchip && tm) return xChipSheet(tm, d.xchip);
  if (d.xst && tm) {
    if (+d.d > 0) { const no = stateRefused(tm, d.xst); if (no) return toast(no); }
    xChange(tg, tm, () => { const n = (tm.states[d.xst] || 0) + +d.d; if (n <= 0) delete tm.states[d.xst]; else tm.states[d.xst] = n; });
    return tm.states[d.xst] ? xChipSheet(tm, d.xst) : closeSheet();
  }
  if (d.xallcards) { const tg = findTest(d.xallcards); if (!tg) return; const ms = [...tg.sides.F.models, ...tg.sides.E.models], all = ms.every(m => xOpen.has(m.id)); ms.forEach(m => all ? xOpen.delete(m.id) : xOpen.add(m.id)); return render(); }
  if (d.xdetail) { xOpen.has(d.xdetail) ? xOpen.delete(d.xdetail) : xOpen.add(d.xdetail); return render(); }
  if (d.xform) {
    closeSheet(); const [s, sd] = findTM(tg, d.fm); if (!s) return;
    xChange(tg, s, () => { if (d.xform === "flyin") formFlyIn(s, (tbl() && TBL.testId === tg.id && TBL.play && TBL.play.turn) || true); else { const m = formRejoin(tg.sides[sd], s); if (m) m.u = Date.now(); } });
    return toast(d.xform === "flyin" ? "Shōgo-Ryu flies in this turn by Flank along a neutral edge (2 Activation Counters)." : "Mizuko & Shōgo-Ryu rejoined: the dragon's wounds are back, Mizuko's stay on her card.");
  }
  if (d.xpool) { const [s, i, n] = d.xpool.split(":"), c = tg.sides[s].cards[+i]; c.pool = Math.max(0, (c.pool || 0) + +n); c.u = Date.now(); touchTest(tg); return render(); }
  if (d.xcard) { const [s, i] = d.xcard.split(":"), c = tg.sides[s].cards[+i]; c.done = !c.done; c.u = Date.now(); touchTest(tg); return render(); }
});
document.addEventListener("change", async e => {
  const d = e.target.dataset;
  if (d.xform) { xForm[d.xform] = e.target.value; return; }
  if (d.xpdf && e.target.files[0]) {
    const note = $("xNote"); note.textContent = "Reading PDF…";
    try {
      const p = await readPdf(e.target.files[0]), g = gameFromPdf(p);
      if (!g.models.length) { note.textContent = "No profile cards found. Is this a newrecruit.eu list PDF?"; return; }
      addToLibrary(p);
      const wb = addWarband(wbFromGame(g));
      xForm[d.xpdf] = wb.id; renderTests();
      $("xNote").textContent = `Imported ${wb.name}: ${g.models.length} models.`;
    } catch (err) { note.textContent = `Couldn't read that PDF (${err.message}).`; }
  }
});

/* Ctrl+Z on a test page */
document.addEventListener("keydown", e => {
  if (!VIEW.startsWith("test:") || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z" || e.shiftKey || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "")) return;
  const tg = curTest(); if (tg && xUndo(tg)) { e.preventDefault(); render(); toast("Undone"); }
});
