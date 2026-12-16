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
/* types from the card; models saved before types were added (tests, imported lists) borrow them from the library by name */
function typesOf(d) {
  if ((d.types || []).length) return d.types;
  const c = typeof LIB !== "undefined" && LIB.cards && LIB.cards[norm(String(d.name || "").replace(/\s*\([A-Z]\)$/, ""))];
  const m = c && (c.models || []).find(x => (x.types || []).length);
  return m ? m.types : [];
}
const typesLine = d => { const t = typesOf(d); return t.length ? `<small class="m-types">${t.map(esc).join(" · ")}</small>` : ""; };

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
/* Ton killed or removed: Friendly models can't have Shame Tokens removed, except by the Hari-Kiri Ki Feat.
   Worked out from the warband each time, so undoing his death lifts it. */
const shameLocked = (cards, models, isGone) => hasPTN(cards) && (models || []).some(x => norm((x.def || {}).name || "") === "ton" && isGone(x));
const SHAME_LOCK = "Ton is gone: Shame can only be removed by the Hari-Kiri Ki Feat.";
const shameLockLine = (m, locked, gone) => locked && !gone && (m.states || {}).Shame ? `<p class="theme-line shamed">${SHAME_LOCK}</p>` : "";
function shameCtl(m, cards, attr, gone, locked) {
  if (!hasPTN(cards) || gone) return "";
  const n = (m.states || {}).Shame || 0, cap = shameCap(m.def);
  return `<span class="shame-ctl ${n ? "on" : ""} ${locked ? "locked" : ""}" title="${locked ? SHAME_LOCK : `Shame Tokens${cap > 1 ? "" : " (one each, only Ton can hold more)"}`}"><span class="shame-l">Shame</span><button class="step" ${attr}="-1" ${n ? "" : "disabled"} aria-label="Remove a Shame Token">−</button><span class="c num">${n}</span><button class="step" ${attr}="1" ${n >= cap ? "disabled" : ""} aria-label="Give a Shame Token">+</button></span>`;
}
/* The card as it plays now: Passing the Night, attached cards that change the profile, The Shiho Return.
   ctx (optional) = { models, def(model), inPlay(model), turn } for rules that look at the rest of the warband. */
function themeDef(d, m, cards, ctx) { return distaffDef(poolDef(virtueDef(cubDef(srDef(equipDef(ptnDef(d, m, cards), m), m, cards, ctx), m), m, cards), m, cards), m, cards, ctx); }
function ptnDef(d, m, cards) {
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
function themeLine(d, m, cards, ctx) {
  if (hasSR(cards)) return srLine(d, m, cards, ctx);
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

/* ---------- Attached cards that change the profile (`adds` on the card, src/cards/*.js) ----------
   adds.traits: trait tokens; "Name (+X)" adds X to a trait the model already has, else it gains "Name (X)".
   adds.weapon: { n, t: [tokens] } for the first melee weapon with that name (else the first melee weapon).
   Nothing is added while the card is discarded. Only the model's own copy counts (today only the Shiho Errata list has `adds`). */
const tokName = t => norm(String(t).replace(/\s*[(\[:].*$/, ""));
function mergeTok(list, tok) {
  const nm = tokName(tok), add = String(tok).match(/\(([+-])(\d+)\)/), i = list.findIndex(t => tokName(t) === nm);
  if (add) {
    const n = (add[1] === "-" ? -1 : 1) * +add[2], label = String(tok).replace(/\s*\(.*$/, "");
    if (i < 0) list.push(`${label} (${n})`);
    else list[i] = list[i].replace(/\((-?\d+)\)/, (_, v) => `(${+v + n})`);
  } else if (i < 0) list.push(String(tok));
  return list;
}
function equipDef(d, m) {
  const eqs = ((d && d.equip) || []).filter(e => e.adds && !eqOff(m, e.n));   /* only cards that carry `adds` themselves: the Shiho Errata list */
  if (!eqs.length) return d;
  const o = JSON.parse(JSON.stringify(d));
  for (const e of eqs) {
    if (e.adds.types) o.types = [...new Set([...(o.types || []), ...e.adds.types])];
    if (e.adds.traits) o.traits = e.adds.traits.reduce(mergeTok, BP.splitTop(o.traits || "").map(t => t.trim())).join(", ");
    if (e.adds.weapon) {
      const mel = (o.weapons || []).filter(w => !w.range), w = mel.find(x => norm(x.n) === norm(e.adds.weapon.n)) || mel[0];
      if (w) w.t = e.adds.weapon.t.reduce(mergeTok, BP.splitTop(w.t || "").map(t => t.trim())).join(", ");
    }
  }
  return o;
}

/* ---------- The Shiho Return (Errata), playtest, Shiho Errata list only ----------
   Applied on the card while the warband has the theme (`srDef`), shown as a line under the tracks (`srLine`):
   - Turn 1: Faction models gain Endurance and suffer no melee penalty for having Run.
   - Loyal & Samurai models (both types): Katana melee weapons gain Reach.
   - A Souke recruited: Loyal & Booted models gain Eagle's Flight Defence (1).
   - A Souke in play (not killed, not Elsewhere): Samurai models' Special Defences cost 1 less (not below 0).
   - Loyal & Samurai models: Katana and Daisho melee weapons gain Reach.
   (Runfile of 16 Dec 2026. The type is spelt "Souke" there and "Soke" in earlier runfiles: both count. Playtest 2 said
   "Shiho Loyal & Booted"; the first runfile gave these to Loyal & Samurai and Loyal models.)
   The Flank parts (facing test, opponent's edge, extra counter) are reminders and Table options. */
const SR = "the shiho return (errata)";   /* only the Shiho Errata list has this card: other Shiho Return lists are untouched */
const hasSR = cards => (cards || []).some(c => c && norm(c.name || "") === SR);
const hasType = (d, t) => ((d && d.types) || []).some(x => norm(x) === t);
const srLoyalSamurai = d => hasType(d, "loyal") && hasType(d, "samurai");
const srFaction = d => !!(d && d.faction) && !/ronin/i.test(d.faction);
const hasTrait = (d, t) => BP.splitTop((d && d.traits) || "").some(x => norm(x.trim()).split(/[\s([]/)[0] === t);
/* "Loyal & Booted": the Loyal type and Booted (trait or type) */
const srShioLoyalBooted = d => hasType(d, "loyal") && (hasType(d, "booted") || hasTrait(d, "booted"));
const SR_REACH = ["katana", "daisho"];
const srReachWeapon = w => !w.range && SR_REACH.includes(norm(w.n));
function srSoke(ctx) {
  if (!ctx || !ctx.models) return { recruited: false, inPlay: false };
  const soke = ctx.models.filter(x => hasType(ctx.def(x), "souke") || hasType(ctx.def(x), "soke"));
  return { recruited: soke.length > 0, inPlay: soke.some(x => ctx.inPlay(x)), names: soke.map(x => ctx.def(x).name) };
}
function srDef(d, m, cards, ctx) {
  if (!hasSR(cards) || !d) return d;
  const ls = srLoyalSamurai(d), lb = srShioLoyalBooted(d), sam = hasType(d, "samurai"), t1 = ctx && ctx.turn === 1 && srFaction(d), sk = srSoke(ctx);
  if (!ls && !t1 && !(lb && sk.recruited) && !(sam && sk.inPlay)) return d;
  const o = JSON.parse(JSON.stringify(d));
  if (t1) o.traits = mergeTok(BP.splitTop(o.traits || "").map(t => t.trim()), "Endurance").join(", ");
  o.weapons = (o.weapons || []).map(w => {
    if (w.range) return w;
    let toks = BP.splitTop(w.t || "").map(t => t.trim());
    if (ls && srReachWeapon(w)) toks = mergeTok(toks, "Reach");
    if (lb && sk.recruited) toks = mergeTok(toks, "Eagle's Flight Defence (1)");
    if (sam && sk.inPlay) toks = toks.map(t => /\bDefence \(\d+\)$/.test(t) && !/^Ranged Defence/i.test(t) ? t.replace(/\((\d+)\)$/, (_, n) => `(${Math.max(0, +n - 1)})`) : t);
    return { ...w, t: toks.join(", ") };
  });
  return o;
}
function srLine(d, m, cards, ctx) {
  const bits = [], sk = srSoke(ctx);
  if (ctx && ctx.turn === 1 && srFaction(d)) bits.push("turn 1: Endurance, no melee penalty for having Run");
  if (srLoyalSamurai(d)) { const rw = (d.weapons || []).filter(srReachWeapon).map(w => w.n); if (rw.length) bits.push(`${rw.join(" and ")} ${rw.length > 1 ? "have" : "has"} Reach`); }
  if (srShioLoyalBooted(d) && sk.recruited) bits.push("Eagle's Flight Defence (1)");
  if (hasType(d, "samurai")) bits.push(sk.inPlay ? "Special Defences cost 1 less (a Souke is in play)" : sk.recruited ? "no Souke in play: Special Defences at full cost" : "");
  const dg = Object.keys((m && m.states) || {}).find(k => /^Disguised\b/.test(k));
  let dgLine = "";
  if (dg) { const x = (dg.match(/\d+/) || ["?"])[0];
    dgLine = `Disguised (${x}): enemies with Ki 1 or less can't Target her or move into BtB with her. An enemy with Ki 2+ makes a Ki Challenge Test (${x}) when its Ranged Attack or Ki Feat is in range, or when it has the movement to reach BtB; failing ends its activation (before the move into BtB) and costs it an Activation Counter, passing removes the marker. Lost when she declares Melee, Ranged Attack, Charge or Scenario Actions, uses Bodyguard or fights. Enemies may ignore her ZoC. Movement from an enemy Special Ability (Throw, Slam, Push, Sidestep...) ignores it. Remove it by hand (tap the chip).`; }
  if (distaffApplies(d, m, cards, ctx)) bits.push("Distaff Wolf: Melee Pool Ki Boost costs 1 less");
  if (virtueRange(d)) bits.push((m && m.used || {}).Virtue ? "Virtue Token given this turn" : `Virtue Token not given yet this turn (${virtueRange(d)[1]}")`);
  if (m && m.virtueFx) bits.push(m.virtueFx === "dodge" ? "Virtue: Dodge (1) and Ranged Defence (1) until the End Phase" : "Virtue: Endurance until the End Phase");
  ((m && m.poolFx) || []).forEach(x => bits.push(`${x.from}: +1 ${x.k === "rp" ? "Ranged" : "Melee"} Pool until the End Phase`));
  const txt = bits.filter(Boolean);
  return (txt.length ? `<p class="theme-line">The Shiho Return: ${txt.map(esc).join(" · ")} (shown on the card).</p>` : "")
    + (dgLine ? `<p class="theme-line">${esc(dgLine)}</p>` : "");
}
const UNCLOAK_NOTE = "Uncloak (−2 Ki): deploy a Loyal Samurai that is Elsewhere in Heimin's place and move Heimin's State Markers, Activation Counters and Ki to it; Heimin goes Elsewhere with Flank and returns later; the enemy model is Surprised.";
/* Starting Phase reminders for a side with the theme (My lists and the Table) */
function srStartNotes(turn) {
  const n = [`The Shiho Return: for each Faction model arriving by Flank this turn, an enemy model takes a Ki Challenge Test (${4 + turn}); if it fails you may change its facing.`];
  if (turn === 1) n.push("The Shiho Return, turn 1: Faction models have Endurance and no melee penalty for having Run (shown on the cards).");
  if (turn >= 3) n.push("The Shiho Return: Flank models may arrive on the opponent's table edge. The first Loyal & Booted model to arrive there this turn gains an extra Activation Counter.");
  return n;
}

/* ---------- Tanaka Kazuo & Heir's Cub (Shiho Errata list: only a card with `cub` has one) ----------
   The Cub has its own wound boxes (`cub` on the card, marked as `m.cub`). Kazuo's boxes are marked first; Last
   Stand triggers when either track is full. Ball or Sword: Aware and Defensive while the Cub has an unmarked box. */
const cubMax = d => +((d && d.cub) || 0);
const cubFull = (m, d) => { const n = cubMax(d || m.def); return !!n && (m.cub || 0) >= n; };
function cubDef(d, m) {
  if (!cubMax(d) || cubFull(m || {}, d)) return d;
  const o = JSON.parse(JSON.stringify(d));
  o.traits = ["Aware", "Defensive"].reduce(mergeTok, BP.splitTop(o.traits || "").map(t => t.trim())).join(", ");
  return o;
}
/* the Cub's track under the wounds; pipsFn draws the boxes for this screen */
function cubTrack(m, d, pipsFn) {
  const n = cubMax(d); if (!n) return "";
  const c = m.cub || 0;
  return `<div class="track w cub"><span class="track-label">Cub</span>${pipsFn(n, c)}<span class="track-val num"><b>${n - c}</b>/${n}</span></div>
    <p class="theme-line">${c < n ? "Ball or Sword: Aware and Defensive while the Cub has an unmarked box (shown on the card). Drop them for a Melee Exchange and that exchange's wounds go on the Cub." : "The Cub's boxes are all marked: Last Stand, and no more Aware or Defensive."}</p>`;
}

/* ---------- Virtue Tokens (Shiho Errata list only) ----------
   A model with Virtue (X") gives a Virtue Token once per turn to a friendly Faction, non-Soulless, non-Insignificant
   model within X" (one token at a time). Spending it offers what the models in play allow: Keita for Loyal models
   (Walk 1", leave BtB, Dodge (1) + Ranged Defence (1) or Endurance until the End Phase), Zanji for Samurai (free Ki
   Boosts once this activation). The until-End-Phase choices are kept as `m.virtueFx` and cleared next Starting Phase. */
const virtueRange = d => ((d && d.traits) || "").match(/\bVirtue \((\d+)"?\)/);
const virtueOK = (cards) => hasSR(cards);
function virtueDef(d, m, cards) {
  const fx = m && m.virtueFx; if (!fx || !hasSR(cards)) return d;
  const o = JSON.parse(JSON.stringify(d));
  const add = fx === "dodge" ? ["Dodge (+1)", "Ranged Defence (+1)"] : fx === "endurance" ? ["Endurance"] : [];
  o.traits = add.reduce(mergeTok, BP.splitTop(o.traits || "").map(t => t.trim())).join(", ");
  return o;
}
/* buttons on a model card: Give (the Virtue model, once a turn) and Spend (a model holding a token) */
function virtueBtns(m, d, cards, gone, attr) {
  if (!virtueOK(cards) || gone) return "";
  let h = "";
  if (virtueRange(d) && !(m.used || {}).Virtue) h += `<button class="add-state" data-${attr}vgive="${m.id}" title="Once per turn, to a friendly Faction model within ${virtueRange(d)[1]}&quot;">Give Virtue</button>`;
  if ((m.states || {}).Virtue) h += `<button class="add-state" data-${attr}vspend="${m.id}">Spend Virtue</button>`;
  return h;
}
function virtueGiveSheet(m, ctx, attr) {
  const r = (virtueRange(ctx.def(m)) || [])[1] || "6";
  const ok = ctx.models.filter(x => x !== m && ctx.inPlay(x) && srFaction(ctx.def(x)) && !/\b(Soulless|Insignificant)\b/.test(ctx.def(x).traits || "") && !(x.states || {}).Virtue);
  return `<h3>Give a Virtue Token</h3><p class="sub">${esc(ctx.def(m).name)} · once per turn · a friendly Faction model within ${r}" (not Soulless or Insignificant, one token each)</p>
    <div class="row form-choice">${ok.map(x => `<button class="btn" data-${attr}vto="${x.id}" data-${attr}vfrom="${m.id}">${esc(ctx.def(x).name)}</button>`).join("") || `<p class="muted">No friendly model can take one now.</p>`}</div>`;
}
function virtueSpendSheet(m, ctx, attr) {
  const d = equipDef(ctx.def(m), m), live = n => ctx.models.find(x => norm(ctx.def(x).name) === n && ctx.inPlay(x)), opts = [];
  const btn = (k, t, sub) => `<button class="btn ${k === "plain" ? "" : "primary"}" data-${attr}vuse="${k}" data-${attr}vm="${m.id}">${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ""}</button>`;
  if (live("shiho keita") && hasType(d, "loyal")) opts.push(`<h4 class="c-h">Keita (Loyal models)</h4>`,
    btn("walk", "Walk this model 1\""), btn("btb", "Move out of BtB with an enemy", "until it leaves that model's ZoC"),
    btn("dodge", "Dodge (1) and Ranged Defence (1)", "until the End Phase, shown on the card"), btn("endurance", "Endurance", "until the End Phase, shown on the card"));
  if (live("shiho zanji") && hasType(d, "samurai")) opts.push(`<h4 class="c-h">Zanji (Samurai models)</h4>`, btn("boost", "Free Ki Boosts", "the next Ki Feat this activation uses all its Ki Boosts at 0 Ki, once"));
  opts.push(`<h4 class="c-h">No bonus</h4>`, btn("plain", "Spend it with no bonus"));
  return `<h3>Spend the Virtue Token</h3><p class="sub">${esc(d.name)} · any time it could use an Instant Ki Feat · one bonus per token</p>
    <div class="row form-choice">${opts.join("")}</div>`;
}
/* apply a spend choice; returns the toast text */
function virtueUse(m, k, ctx) {
  if (m.states) delete m.states.Virtue;
  if (k === "dodge" || k === "endurance") m.virtueFx = k;
  const keita = ctx.models.find(x => norm(ctx.def(x).name) === "shiho keita" && ctx.inPlay(x) && x !== m);
  const after = keita ? " Keita may Walk 1\" at the end of this activation." : "";
  return ({ walk: "Virtue spent: Walk 1\".", btb: "Virtue spent: move out of BtB until it leaves the enemy's ZoC.", dodge: "Virtue spent: Dodge (1) and Ranged Defence (1) until the End Phase (on the card).",
    endurance: "Virtue spent: Endurance until the End Phase (on the card).", boost: "Virtue spent: the next Ki Feat this activation has free Ki Boosts.", plain: "Virtue spent." })[k] + after;
}

/* ---------- Keirō (Sayaka) and Jocho (Zanji), Shiho Errata list only ----------
   After the feat is used, pick the Target (friendly Faction Samurai within 6": Keirō one costing more rice than the user,
   Jocho one costing less) and Melee or Ranged Pool; +1 to it shows on that card until the End Phase (`m.poolFx`). */
const POOL_FEATS = { keiro: 1, jocho: -1 };
const poolFeat = (f, cards) => hasSR(cards) && !!f && POOL_FEATS[norm(f.n)] !== undefined;
function poolSheet(m, f, ctx, attr) {
  const dir = POOL_FEATS[norm(f.n)], r = +ctx.def(m).rice || 0, d0 = ctx.def(m);
  const ok = ctx.models.filter(x => x !== m && ctx.inPlay(x) && srFaction(ctx.def(x)) && hasType(ctx.def(x), "samurai") && (dir > 0 ? +ctx.def(x).rice > r : +ctx.def(x).rice < r));
  const row = x => `<div class="pb-row"><b>${esc(ctx.def(x).name)}</b> <span class="muted">RC ${esc(ctx.def(x).rice)}</span><span class="pb-btns">
    <button class="btn small primary" data-${attr}pbto="${x.id}" data-${attr}pbk="mp" data-${attr}pbf="${esc(f.n)}">+1 Melee Pool</button>
    <button class="btn small" data-${attr}pbto="${x.id}" data-${attr}pbk="rp" data-${attr}pbf="${esc(f.n)}">+1 Ranged Pool</button></span></div>`;
  return `<h3>${esc(f.n)}: choose the Target</h3><p class="sub">${esc(d0.name)} · friendly Faction Samurai within 6" costing ${dir > 0 ? "more" : "less"} than ${r} rice · until the End Phase</p>
    ${ok.map(row).join("") || `<p class="muted">No friendly model qualifies right now.</p>`}`;
}
function poolApply(t, k, from) { t.poolFx = [...(t.poolFx || []), { k: k === "rp" ? "rp" : "mp", from }]; }
function poolDef(d, m, cards) {
  const fx = (m && m.poolFx) || []; if (!fx.length || !hasSR(cards)) return d;
  const o = JSON.parse(JSON.stringify(d)); o.stats = { ...o.stats };
  for (const x of fx) o.stats[x.k] = String((parseInt(o.stats[x.k], 10) || 0) + 1);
  return o;
}

/* States a model starts the game with from its attached cards (`startState`, today only the Shiho Errata
   list's Straw Hat: Sayaka begins Disguised (2)). Used when a game or test is created. */
function startStates(d) {
  const st = {};
  for (const e of (d && d.equip) || []) if (e.startState) st[e.startState] = 1;
  return st;
}

/* ---------- Distaff Wolf (Shiho Errata list: Kazuo) ----------
   The attached model gains Loyal (equipDef, adds.types). While it is in play, it and every friendly Loyal Samurai
   costing less rice pay 1 less Ki for the Melee Pool Ki Boost (never below 1): the card shows the cheaper boost. */
function distaffSource(ctx) {
  if (!ctx || !ctx.models) return null;
  return ctx.models.find(x => ctx.inPlay(x) && ((ctx.def(x).equip) || []).some(e => e.distaff && !eqOff(x, e.n))) || null;
}
function distaffApplies(d, m, cards, ctx) {
  if (!hasSR(cards)) return false;
  const src = distaffSource(ctx); if (!src) return false;
  if (src === m) return true;
  return srLoyalSamurai(d) && +d.rice < +ctx.def(src).rice;
}
function distaffDef(d, m, cards, ctx) {
  if (!distaffApplies(d, m, cards, ctx) || !(parseInt(d.stats && d.stats.mb, 10) > 1)) return d;
  const o = JSON.parse(JSON.stringify(d));
  o.stats.mb = String(Math.max(1, parseInt(o.stats.mb, 10) - 1));
  return o;
}
