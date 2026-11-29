/* ---------- Models that change profile cards (Mizuko & Shōgo-Ryu) and communal Ki ----------
   A combined profile card carries `forms: {mizuko, shogo}` (src/cards/passing-night.js).
   - Fly High (Main Phase): the model becomes Mizuko. It keeps its id, Ki, states, counters and used feats
     (non-wound effects) and uses her own wound boxes (kept in `mDmg` while combined). Shōgo-Ryu joins the
     side as a second model (`partOf` = Mizuko's id) Elsewhere, carrying the dragon's marked wounds.
   - Eight Petal Comet (Starting Phase, usable Elsewhere): Shōgo-Ryu flies in by Flank (`flyIn`, the table
     puts him in its Flank list with 2 Activation Counters) or rejoins: the combined card replaces Mizuko,
     takes Shōgo-Ryu's wounds, and Mizuko's marked boxes stay on her card for the next split.
   - The combined model removed from play (killed) becomes Mizuko; Mizuko removed removes Shōgo-Ryu.
   Communal Ki: models with `communal: true` (Okami, Ki maximum "*") put their Ki on the "Communion with
   the Dragon" card (`pool`) and pay from it. Everything here works on a side {models, cards}: a My lists
   game (S) or one side of a test. */
const COMMUNAL = "communion with the dragon";
const communalCard = cards => (cards || []).find(c => c && norm(c.name || "") === COMMUNAL) || null;
const usesPool = (d, cards) => !!(d && d.communal) && !!communalCard(cards);
const comboBase = m => m.base || (m.def && m.def.forms ? m.def : null);
const isCombined = m => !!(m.def && m.def.forms);
const isMizuko = m => !!m.base && !m.def.forms;
const formDead = m => (m.dmg || 0) >= (+m.def.w || 1) || !!m.removed;

function kiAvail(m, cards) { const c = usesPool(m.def, cards) ? communalCard(cards) : null; return c ? (c.pool || 0) : (m.ki || 0); }
function kiSpend(m, cards, n) {
  const c = usesPool(m.def, cards) ? communalCard(cards) : null;
  if (c) { c.pool = Math.max(0, (c.pool || 0) - n); c.u = Date.now(); } else m.ki = Math.max(0, (m.ki || 0) - n);
}
/* Ki Generation for one model; returns the Ki gained */
function kiGenerate(m, cards) {
  const d = m.def, gen = +d.kiGen || 0;
  if (usesPool(d, cards)) { const c = communalCard(cards); c.pool = (c.pool || 0) + gen; c.u = Date.now(); return gen; }
  const b = m.ki || 0; m.ki = Math.min(+d.kiCap || 0, b + gen); return m.ki - b;
}

/* Fly High: m is the combined model; mk(def) makes a new model object for this screen */
function formSplit(side, m, mk) {
  const base = comboBase(m); if (!base || !isCombined(m)) return null;
  const dragon = m.dmg || 0;
  m.base = base;
  m.def = JSON.parse(JSON.stringify(base.forms.mizuko));
  m.dmg = m.mDmg || 0; delete m.mDmg; m.removed = false;
  const s = mk(JSON.parse(JSON.stringify(base.forms.shogo)));
  Object.assign(s, { id: m.id + "sr", dmg: dragon, partOf: m.id, elsewhere: true });
  const i = side.models.indexOf(m);
  side.models.splice(i + 1, 0, s);
  return s;
}
/* Eight Petal Comet, rejoin: s is Shōgo-Ryu */
function formRejoin(side, s) {
  const m = side.models.find(x => x.id === s.partOf); if (!m || !m.base) return null;
  m.mDmg = m.dmg || 0;
  m.def = m.base; delete m.base;
  m.dmg = s.dmg || 0;
  side.models.splice(side.models.indexOf(s), 1);
  return m;
}
/* Eight Petal Comet, fly in: he gains Flank and arrives this turn */
function formFlyIn(s, turn) { s.elsewhere = false; s.flyIn = turn || true; }

/* After any wound change: apply the cards' removal rules. Returns notes for a toast. */
function formAfterDamage(side) {
  const notes = [];
  for (const m of [...side.models]) {
    if (isCombined(m) && formDead(m) && !m.dragonGone) {
      /* "If this model is removed from play, replace this model and profile card with Mizuko" */
      m.base = m.def; m.def = JSON.parse(JSON.stringify(m.base.forms.mizuko));
      m.dmg = m.mDmg || 0; delete m.mDmg; m.removed = false; m.dragonGone = true;
      notes.push(`${m.base.name} removed: Mizuko takes its place with her own wounds (${m.def.w - m.dmg} left). Shōgo-Ryu is gone.`);
    }
  }
  for (const s of side.models.filter(x => x.partOf)) {
    const m = side.models.find(x => x.id === s.partOf);
    if (m && formDead(m) && !formDead(s)) { s.dmg = +s.def.w || 10; s.removed = true; notes.push("Mizuko removed from play: Shōgo-Ryu is removed too."); }
  }
  return notes;
}
/* Starting Phase reminder */
function formStartNotes(side) {
  return side.models.filter(s => s.partOf && !formDead(s)).map(s => s.elsewhere
    ? "Shōgo-Ryu is Elsewhere: Eight Petal Comet now (1 Ki) to fly in by Flank or rejoin Mizuko"
    : "Shōgo-Ryu may rejoin Mizuko now with Eight Petal Comet (1 Ki)");
}
/* The choice after Eight Petal Comet; attr is the data attribute prefix the screen listens for */
function formSheet(s, attr) {
  return `<h3>Eight Petal Comet</h3><p class="sub">Choose one (Starting Phase).</p><div class="row form-choice">
    ${s.elsewhere ? `<button class="btn primary" data-${attr}="flyin" data-fm="${s.id}">Fly in by Flank<small>Arrives this turn along a neutral edge you pick, 2 Activation Counters</small></button>` : ""}
    <button class="btn ${s.elsewhere ? "" : "primary"}" data-${attr}="rejoin" data-fm="${s.id}">Rejoin Mizuko<small>Mizuko &amp; Shōgo-Ryu replaces her with the dragon's wounds; hers stay on her card</small></button></div>`;
}
/* The communal card (Communion with the Dragon) shown as a card of its own, like a model's, with the unique effect
   and the Ki feats split out of its text. The pool is the one count shared by every Okami model. */
function communalParts(text) {
  const re = /([A-Z][A-Za-z' ]+?) \((\d+) Ki, ([^)]*)\): /g; const marks = []; let m;
  while ((m = re.exec(text))) marks.push({ i: m.index, end: re.lastIndex, n: m[1], c: +m[2], meta: m[3] });
  const head = marks.length ? text.slice(0, marks[0].i) : text;
  return { rules: head.split(/(?<=\.)\s+(?=[A-Z])/).map(x => x.trim()).filter(Boolean),
    feats: marks.map((k, j) => ({ n: k.n, c: k.c, meta: k.meta, d: text.slice(k.end, j + 1 < marks.length ? marks[j + 1].i : undefined).trim() })) };
}
/* pips for the pool: a tap on pip i sets the pool to i (or i+1 on an empty one); the delta is what the handlers take */
function poolPips(c, attr, key) {
  const p = c.pool || 0, n = Math.max(p, 8);
  return `<div class="pips">${Array.from({ length: n }, (_, i) => `<button class="pip ${i < p ? "on" : ""}" data-${attr}="${key}:${(i < p ? i : i + 1) - p}" aria-label="Set Ki on the card to ${i < p ? i : i + 1}"></button>`).join("")}</div>`;
}
function communalHTML(c, attr, key) {
  if (!c || norm(c.name || "") !== COMMUNAL) return "";
  const p = c.pool || 0, { rules, feats } = communalParts(c.text || "");
  return `<article class="m communal">
    <div class="m-head"><div class="m-name"><span class="seal">龍</span>${esc(c.name)}</div><span class="pill xwhere">Communal card</span></div>
    <div class="track k"><span class="track-label">Ki</span>${poolPips(c, attr, key)}<span class="track-val num"><b>${p}</b></span>
      <span class="pool-btns"><button class="btn small" data-${attr}="${key}:-1" ${p ? "" : "disabled"}>−1</button><button class="btn small" data-${attr}="${key}:1">+1</button></span></div>
    <h4 class="c-h">Unique effect</h4><ul class="c-rules">${rules.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
    ${feats.length ? `<h4 class="c-h">Ki feats</h4>${feats.map(f => `<div class="c-feat"><button class="feat" data-${attr}="${key}:-${f.c}" ${p >= f.c ? "" : "disabled"}><span class="cost">${f.c}</span>${esc(f.n)}</button><div><span class="muted">${esc(f.meta)}</span><p>${esc(f.d)}</p></div></div>`).join("")}` : ""}
  </article>`;
}
/* Ki line on a model that uses the pool: the same count, changed from here too */
const poolLine = (d, cards, attr, key) => { const c = communalCard(cards);
  return `<div class="track k"><span class="track-label">Ki</span>${poolPips(c, attr, key)}<span class="track-val num"><b>${c.pool || 0}</b> +${+d.kiGen || 0}</span></div><p class="pool-note muted">Shared with ${esc(c.name)}: spending here takes it off the card.</p>`; };
const formPill = m => m.partOf ? (formDead(m) ? "" : m.elsewhere ? `<span class="pill xwhere elsewhere">Elsewhere</span>` : m.flyIn && m.flyIn !== true ? `<span class="pill xwhere">Flew in turn ${m.flyIn}</span>` : "")
  : isMizuko(m) && !formDead(m) ? `<span class="pill xwhere">${m.dragonGone ? "Mizuko alone" : "Split from Shōgo-Ryu"}</span>` : "";

/* Model types from the card (Samurai, Shisai, Dragon...), shown under the name */
const typesLine = d => (d.types || []).length ? `<small class="m-types">${d.types.map(esc).join(" · ")}</small>` : "";

/* Rice cost as printed on the card. Mizuko and Shōgo-Ryu only have one while combined (23); split, each shows "Su". */
function riceOf(m) { const n = (m.def || m).rice; return /^\d+$/.test(String(n)) ? +n : null; }
const rcTag = m => { const r = riceOf(m), part = m.base || m.partOf, raw = String((m.def || m).rice ?? "");
  /* Cards printed with a special cost (the princesses' "Sp": Sisterhood, 36 for all three) show it as printed */
  if (r == null && !part && /^[A-Za-z]{2}$/.test(raw)) return `<span class="rc" title="${esc((m.def || m).riceNote || "Special rice cost on the card")}">RC <b class="num">${esc(raw)}</b></span>`;
  return r == null && !part ? "" : `<span class="rc" title="Rice cost on the card">RC <b class="num">${r == null ? "Su" : r}</b></span>`; };

/* ---------- Attached cards: Enhancement and Equipment cards on a model ----------
   Each attached card is an underlined tag on the model's card (My lists, Testing lists, Table) that opens the card:
   its type, rice, text, and Discard / Restore. A discarded card is struck through and its Ki feats can't be used.
   Card data (src/cards/*.js `equip`): kind ("Equipment" or "Enhancement"), rice, cycle, discardWhen (shown on the
   button, e.g. Hotai's Coin "Re-rolled a 1"), and a feat whose `discards: true` discards the card when used
   (Vial of Raijin's Breath). Discards live on the model as `discarded: {name: 1}`. */
const attachNames = d => [...(d.weapons || []).filter(w => w.eq).map(w => w.n), ...(d.equip || []).map(e => e.n)];
const eqOff = (m, n) => !!((m && m.discarded) || {})[n];
const featOff = (m, f) => !!(f && f.from && eqOff(m, f.from));
function attachTags(m, d, attrs) {
  const names = attachNames(d); if (!names.length) return "";
  return `<span class="m-eq">${names.map(n => { const off = eqOff(m, n);
    return `<button class="eq-tag rule ${off ? "off" : ""}" data-eqcard="${esc(n)}" ${attrs} title="${off ? "Discarded. Tap to see the card" : "Tap to see the card"}">${esc(n)}</button>`; }).join("")}</span>`;
}
function attachSheetHTML(m, d, n, attrs) {
  const e = (d.equip || []).find(x => x.n === n), w = (d.weapons || []).find(x => x.eq && x.n === n);
  const lib = (typeof LIB !== "undefined" && LIB.equip && LIB.equip[norm(n)]) || {};
  const info = { ...lib, ...(e || {}) }, off = eqOff(m, n);
  const kind = info.kind || (w ? "Equipment" : "Enhancement");
  const meta = [kind, info.rice != null ? `${info.rice} Rice` : "", info.cycle ? `${info.cycle} cycle` : ""].filter(Boolean).join(" · ");
  const feats = (d.feats || []).filter(f => f.from === n);
  return `<h3>${esc(n)}</h3><p class="sub">${esc(meta)}${off ? " · <b>Discarded</b>" : ""}</p>
    ${info.d ? `<p class="gloss">${esc(info.d)}</p>` : ""}
    ${w ? `<div class="wpn"><b>${esc(w.n)} ${esc(w.s || "")}${w.range ? ` · ${esc(w.range)}"` : ""}</b><em>${ruleList(w.t || "")}</em></div>` : ""}
    ${feats.map(f => `<p class="gloss"><b>${esc(f.n)}</b> (${f.c} Ki${f.tm ? ", " + esc(f.tm) : ""}${f.sub ? ", " + esc(f.sub) : ""}): ${esc(f.d)}</p>`).join("")}
    <p class="tap-hint">${esc(m.def ? m.def.name : d.name)} · attached card</p>
    <div class="sheet-actions"><button class="btn ${off ? "" : "danger"}" data-eqflip="${esc(n)}" ${attrs}>${off ? "Restore card" : info.discardWhen ? `${esc(info.discardWhen)}: discard` : "Discard card"}</button></div>`;
}
/* Flip a card between attached and discarded on model m; returns true when it is now discarded */
function attachFlip(m, n) { m.discarded = m.discarded || {}; const off = !m.discarded[n]; if (off) m.discarded[n] = 1; else delete m.discarded[n]; return off; }
/* After a feat is used: feats that discard their card (Vial of Raijin's Breath) do so. Returns a note for the toast. */
function attachAfterFeat(m, f) {
  if (!f || !f.discards || !f.from) return "";
  m.discarded = m.discarded || {}; m.discarded[f.from] = 1;
  return `${f.note ? " " + f.note + "." : ""} ${f.from} discarded.`;
}

/* ---------- Passing the Night: Shame tokens and the theme's benefits ----------
   Models in a warband with the Passing the Night theme can carry Shame (one each, Ton any number; it is a
   state here). A Friendly Faction Samurai or Shisai with no Shame gains Fearless, Melee Boost (2), Spirit (+1),
   +1 Melee Weapon Strength and loses Slow: `themeDef` shows the card with those applied. Model types come
   from `types` on the card (src/cards/passing-night.js). */
const PTN = "passing the night";
const hasPTN = cards => (cards || []).some(c => c && norm(c.name || "") === PTN);
const shameCap = d => norm((d && d.name) || "") === "ton" ? 99 : 1;
const ptnModel = (d, cards) => hasPTN(cards) && ((d && d.types) || []).some(t => /^(samurai|shisai)$/i.test(t));
/* Shame has a counter of its own on every model card in these warbands (shameCtl), so it is not in the state picker or chips */
const stateList = cards => STATES;
function shameCtl(m, cards, attr, gone) {
  if (!hasPTN(cards) || gone) return "";
  const n = (m.states || {}).Shame || 0, cap = shameCap(m.def);
  return `<span class="shame-ctl ${n ? "on" : ""}" title="Shame Tokens${cap > 1 ? "" : " (one each, only Ton can hold more)"}"><span class="shame-l">Shame</span><button class="step" ${attr}="-1" ${n ? "" : "disabled"} aria-label="Remove a Shame Token">−</button><span class="c num">${n}</span><button class="step" ${attr}="1" ${n >= cap ? "disabled" : ""} aria-label="Give a Shame Token">+</button></span>`;
}
function themeDef(d, m, cards) {
  if (!ptnModel(d, cards) || ((m && m.states) || {}).Shame) return d;
  const o = JSON.parse(JSON.stringify(d));
  let tr = BP.splitTop(o.traits || "").filter(t => !/^Slow\b/i.test(t.trim()));
  if (!tr.some(t => /^Fearless\b/i.test(t))) tr.push("Fearless");
  const sp = tr.findIndex(t => /^Spirit\b/i.test(t));
  if (sp >= 0) tr[sp] = tr[sp].replace(/(-?\d+)/, n => String(+n + 1)); else tr.push("Spirit (1)");
  o.traits = tr.map(t => t.trim()).join(", ");
  o.immune = [...new Set([...(o.immune || []), "Frightened"])];
  o.stats = { ...o.stats, mb: "2" }; /* no Shame: Melee Boost 2 (the printed 3 is the Shamed card) */
  o.weapons = (o.weapons || []).map(w => w.range ? w : { ...w, s: (n => (n >= 0 ? "+" : "") + n)((parseInt(w.s, 10) || 0) + 1) });
  o.zeroKiSlow = false;
  o.ptn = true;
  return o;
}
function themeLine(d, m, cards) {
  if (!ptnModel(d, cards)) return "";
  return ((m && m.states) || {}).Shame
    ? `<p class="theme-line shamed">Shame: no Passing the Night benefits until it is removed.</p>`
    : `<p class="theme-line">Passing the Night, no Shame: Fearless, Melee Boost 2 (3 when Shamed), Spirit +1, +1 melee weapon strength, not Slow (shown on the card).</p>`;
}
/* Adding a state: Shame is capped at one token (Ton any number). Returns a message when refused. */
function stateRefused(m, k, cards) {
  if (k === "Shame" && ((m.states || {}).Shame || 0) >= shameCap(m.def)) return `${m.def.name} can only have one Shame Token (only Ton can hold more).`;
  return "";
}
/* Kazu, Nagisa and Takanibu's feats that start "Remove one/a Shame Token from this model": usable only with
   Shame, and using one removes the token (so the theme's benefits come back on the card) */
const shameFeat = f => /^Remove (one|a) Shame Token from this model/i.test((f && f.d) || "");
function useShameFeat(m, f) { if (!shameFeat(f) || !(m.states || {}).Shame) return; if (--m.states.Shame <= 0) delete m.states.Shame; }

/* ---------- The Dragon Banner (Takashi Hida's equipment) ----------
   "While this model is within 6" of any Enemy model, any Friendly Ashigaru or Samurai model with LoS to this
   model gains Vengeance [Enemy models with RC > 10]. For this ability this model is Medium Sized and Friendly
   models have Aware." Each Samurai/Ashigaru card gets a "Sees the banner" switch; on a Table made from a test
   both conditions are worked out from the board (`bannerTable` in tests.js). Vengeance [X]: melee weapons gain
   Brutal (+1) and +1 Melee Strength in a melee exchange against an X model. */
const BANNER = "the dragon banner";
const BANNER_TRAIT = "Vengeance [Enemy models with RC > 10]";
const bannerModel = d => ((d && d.types) || []).some(t => /^(samurai|ashigaru)$/i.test(t));
function bannerBearer(models) {
  return (models || []).find(x => x.def && (x.def.equip || []).some(e => norm(e.n) === BANNER) && !(x.discarded || {})["The Dragon Banner"] && !formDead(x));
}
/* {on, auto, why} for model m among its side's models, or null when the banner doesn't apply to it */
function bannerState(m, models, useTable) {
  const b = bannerBearer(models);
  if (!b || b === m || !bannerModel(m.def) || formDead(m)) return null;
  const t = useTable && typeof bannerTable === "function" ? bannerTable(m.id, b.id) : null;
  return t || { on: !!m.banner, auto: false, bearer: b.def.name };
}
function bannerDef(d, st) {
  if (!st || !st.on || (d.traits || "").includes(BANNER_TRAIT)) return d;
  const o = JSON.parse(JSON.stringify(d));
  o.traits = [o.traits, BANNER_TRAIT].filter(Boolean).join(", ");
  /* Vengeance: melee weapons gain Brutal (+1) and +1 Melee Strength against the descriptor; it stacks with the theme's +1 */
  o.weapons = (o.weapons || []).map(w => w.range ? w : { ...w, s: (n => (n >= 0 ? "+" : "") + n)((parseInt(w.s, 10) || 0) + 1) });
  return o;
}
/* The line on the card; attr is the data attribute the screen listens for; foes are qualifying enemy names */
function bannerLine(st, attr, id, foes) {
  if (!st) return "";
  const who = foes && foes.length ? ` (${foes.map(esc).join(", ")})` : "";
  const what = st.on ? `<b>Vengeance</b> against enemies over 10 rice${who}: melee weapons +1 strength and Brutal (+1).` : "No Vengeance from the banner.";
  const ctl = st.auto ? `<span class="muted">From the table: ${esc(st.why)}</span>`
    : `<button class="btn small ${st.on ? "primary" : ""}" data-${attr}="${id}" aria-pressed="${st.on}" title="Hida within 6&quot; of an enemy and this model can see him (he counts as Medium, and this model has Aware for it)">${st.on ? "✓ Can see the banner and Hida is within 6\" of an enemy" : "Can see the banner and Hida is within 6\" of an enemy?"}</button>`;
  return `<div class="banner-line ${st.on ? "on" : ""}"><span>Dragon Banner: ${what}</span>${ctl}</div>`;
}
