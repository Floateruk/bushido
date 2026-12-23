/* Shiho Errata: The Shiho Return list (Shiho Clan, 100 rice, Weeping Sky cycle).
   4 Dec 2026 "Tunnels and Talons" (Hiroto + Kazuo); 5 Dec Distaff Wolf on Kazuo.
   16 Dec 2026: the newest runfile gives Kazuo Hatred [Shiho Hiroto], so the list is now the Idols list "Eagle's Reach" (Hiroto, Zanji,
   Keita, Sayaka, Misaki, Wimpie, Heimin; Talon Medallion on Keita and Wimpie, both copies for 1 rice; Eyrie, Tunnel, Lay of the Land,
   The Unfurled Wing). The Giant Eagle's card stays below for reference. Kazuo's card and his attached cards stay below
   for reference but are not in the list.
   PLAYTEST: built on the Dev Jan Errata (approved, ready for playtest, not yet released). The profiles below are the
   printed Shiho cards with that errata applied:
   - Shiho Hiroto: 25 rice (card 27), Types add Souke (spelt "Soke" in the first runfiles), Prowess [Melee](2).
   - Shiho Zanji: Types add Souke.
   - Giant Eagle (Ronin): 7 Wound Boxes; Friendly models within 1" gain Aware; its Charge Surprises the target and gives
     its Talons Throw Attack (0) against Small or Tiny models; counts as a Faction model in a Shiho Clan theme.
   - Heimin: the theme now permits Peasant models.
   - Tanaka Kazuo & Heir: Katana +1 (typo on the card), Ranged Defence (1) (card 2), Size Small.
   The theme's benefits are not written into the cards: src/forms.js (`srDef`) applies them from the theme card,
   the turn and the models in play. Attached cards with `adds` change the profile while attached (`equipDef`).
   Kazuo's Cub has its own wound track (`cub: 2`, src/forms.js). `listOnly`: nothing from this set goes into the shared card library (models, cards or attached cards), so every
   other list keeps the printed cards and current rules. The rules switch on only for a warband holding the
   "The Shiho Return (Errata)" theme card, which only this list has.
   Stats, weapons and feats checked against the card images and GCT-Studios/bushido-data. Run by src/build_seed.js. */
const feat = (n, c, tm, sub, lim, d, limText) => ({ n, c, tm, sub, lim, limText: limText ?? lim, d });
const base = { immune: [], zeroKiSlow: false, intimidate: false, group: false, faction: "Shiho Clan" };

const models = {
  "Shiho Hiroto": {
    name: "Shiho Hiroto", card: "Shiho Hiroto, The Black Eagle", rice: 25, riceNote: "Errata: 25 rice (the card prints 27)",
    types: ["Daimyo", "Eagle", "Samurai", "Souke"], ...base, immune: ["Frightened"],
    stats: { name: "Shiho Hiroto", mp: "4", mb: "3", rp: "4", rb: "3", mv: "4", mvb: "3", ki: 3, kib: "", kic: 6, w: 7, size: "Small 30mm" },
    w: 7, kiGen: 3, kiCap: 6,
    traits: "Armour (2), Assassin, Booted, Endurance, Fearless, Flank, Hatred [Drunken Master], Prowess [Melee](2), Tough (1), Vengeance [Prefecture]",
    weapons: [{ n: "Katana", s: "+1", t: "Combo Attack (1), Sweep Attack (1), Eagle's Flight Defence (0)", eq: false }],
    feats: [
      feat("Improvise", 3, "Instant", "Personal", "OpG", "Your opponent may not use Instant or Active Effects until the end of the current Activation. Apply any one non-Exceptional Special Attack and any one non-Exceptional Special Defence to this model's Melee Exchange at no cost this Activation. This model can only use these Special Abilities this Activation. After the Activation ends, this model may Move up to its Move Statistic in inches."),
      feat("Kawasu", 2, "Instant", "Personal", "", "Enemy models cannot declare the use of Special Attacks or Defences in Melee Exchanges with this model until the current activation is resolved."),
      feat("Overrule", 2, "Active", "Target 6\"", "OpT", "Target non-Exhausted Enemy model gains an Impetuous Marker.")
    ],
    notes: [
      { n: "Exceptional Defence", d: "Eagle's Flight Defence: If the Defence is successful this model may Move 3\" after the Melee Exchange is resolved." },
      { n: "Errata (playtest)", d: "Types add Souke. Prowess [Melee](2). 25 rice." }
    ]
  },
  "Tanaka Kazuo & Heir": {
    name: "Tanaka Kazuo & Heir", card: "Tanaka Kazuo & Heir", rice: 25, types: ["Samurai", "Wolf"], ...base, immune: ["Frightened"],
    stats: { name: "Tanaka Kazuo & Heir", mp: "5", mb: "3", rp: "4", rb: "3", mv: "4", mvb: "3", ki: 2, kib: "", kic: 8, w: 6, size: "Small 40mm" },
    w: 6, cub: 2, kiGen: 2, kiCap: 8,
    traits: "Endurance, Fearless, Indomitable (5), Last Stand, Pack (2/6\"), Prowess [Melee](1), Ranged Defence (1), Split Attack, Tireless, Vengeance [Takashi]",
    weapons: [{ n: "Katana", s: "+1", t: "Reach, Sharp (1), Combo Attack (0), Counterstrike Defence (1), Sidestep Defence (0)", eq: false }],
    feats: [
      feat("Absolute Mastery", 1, "Instant", "Personal", "", "For each model that would cause a Melee Assist Penalty on this model (even if it is ignored by the Indomitable trait), this model gains 1 Melee Pool and +1 Melee Weapon Strength until the end of the current Melee Exchange."),
      feat("Intercept", 2, "Instant", "Pulse 1\"", "", "When a Friendly model in the Pulse is selected for a Melee Action or targeted by a Charge Action, this model becomes the new selected or targeted model. If the Enemy model has enough movement to reach the original model, it is instead moved into BtB with this model by the shortest route regardless of its actual movement.")
    ],
    notes: [
      { n: "Cub", d: "The Cub has separate Wound boxes to Kazuo (its own 2-box track under Kazuo's 6). Mark Wound boxes as usual from left to right. You must mark Kazuo's Wound boxes first. This model's Last Stand trait triggers when either Kazuo's 6 Wound boxes or the Cub's 2 boxes are all marked." },
      { n: "Ball or Sword", d: "This model has the Aware and Defensive traits while the Cub has unmarked Wound boxes. You may choose to lose these traits for the duration of a Melee Exchange but, if you do, any Wounds will be marked on the Cub's boxes instead of Kazuo's." },
      { n: "Frenzy", d: "When this model uses its Last Stand trait, it gains Activation Counters up to a maximum of 2 and all its Attacks are Critical Attacks in addition to any chosen Special Ability." },
      { n: "Errata (playtest)", d: "Kazuo: Katana +1 (typo on the card). Ranged Defence (1). Size Small." }
    ]
  },
  "Shiho Zanji": {
    name: "Shiho Zanji", card: "Shiho Zanji", rice: 13, types: ["Loyal", "Samurai", "Souke"], ...base,
    stats: { name: "Shiho Zanji", mp: "2", mb: "3", rp: "2", rb: "", mv: "4", mvb: "", ki: 2, kib: "", kic: 8, w: 5, size: "Small 30mm" },
    w: 5, kiGen: 2, kiCap: 8,
    traits: "Bravery, Booted, Flank, Prowess [Melee](1), Ranged Defence (1), Vengeance [Takashi]",
    weapons: [{ n: "Katana", s: "+1", t: "Parry (1), Weak, Sidestep Attack (0), Counterstrike Defence (0)", eq: false }],
    feats: [
      feat("Forestall", 2, "Simple", "Target 6\"", "OpG", "Target Enemy model may not declare Scenario Actions this turn."),
      feat("Jocho", 2, "Instant", "Target 6\"", "OpT", "Target Friendly Faction Samurai model with a Rice Cost of less than this model gains +1 to its Melee Pool or Ranged Pool until the End Phase."),
      feat("Talon Strike", 3, "Instant", "Personal", "", "When this model successfully uses Counterstrike Defence, after the Success Level has been determined, make the Damage Roll at the Success Level of the Defence, rather than Success Level -2. After successfully defending in a Melee Exchange, once the current Activation is complete, this model may Move 3\".")
    ],
    notes: [
      { n: "Virtue (Samurai models)", d: "While this model is in play, when a Friendly Samurai model spends a Virtue Token you may choose the following effect for that model:\n• When this model uses a Ki Feat, it may use all of its Ki Boosts for zero Ki cost once during that activation." },
      { n: "Errata (playtest)", d: "Types add Souke." }
    ]
  },
  "Shiho Keita": {
    name: "Shiho Keita", card: "Shiho Keita", rice: 14, types: ["Loyal", "Samurai"], ...base,
    stats: { name: "Shiho Keita", mp: "2", mb: "3", rp: "3", rb: "3", mv: "4", mvb: "", ki: 2, kib: "", kic: 8, w: 6, size: "Small 30mm" },
    w: 6, kiGen: 2, kiCap: 8,
    traits: "Bravery, Booted, Flank, Prowess [Melee](1), Ranged Defence (1), Vengeance [Takashi], Virtue (6\")",
    weapons: [{ n: "Katana", s: "+1", t: "Parry (1), Weak, Sidestep Attack (0)", eq: false }],
    feats: [feat("Deference", 1, "Instant", "Personal", "", "When an Enemy model that is not an Ashigaru or Samurai declares an action which will bring it into BtB with, or Targets this model with a Ranged Attack or Ki Feat, it must make a Challenge (5) Ki Test. If the Enemy model is successful, resolve the action as normal. If unsuccessful its activation ends before any movement and it removes an Activation Counter. This is a Trap effect. Only one Trap effect may be declared once per activation.")],
    notes: [
      { n: "After a Virtue Token is spent", d: "At the end of any activation when another Friendly model spends one or more Virtue Tokens, this model may Walk 1\"." },
      { n: "Virtue (Loyal models)", d: "While this model is in play, when a Friendly Loyal model spends a Virtue Token you may choose one of the following effects for that model:\n• Walk this model 1\".\n• Move this model out of BtB with an Enemy model until it leaves that model's ZoC.\n• This model gains Dodge (1) and Ranged Defence (1) until the End Phase.\n• This model gains Endurance until the End Phase." }
    ]
  },
  "Shiho Sayaka": {
    name: "Shiho Sayaka", card: "Shiho Sayaka", rice: 10, types: ["Loyal", "Samurai"], ...base,
    stats: { name: "Shiho Sayaka", mp: "2", mb: "3", rp: "3", rb: "3", mv: "4", mvb: "", ki: 2, kib: "", kic: 6, w: 6, size: "Small 30mm" },
    w: 6, kiGen: 2, kiCap: 6,
    traits: "Bravery, Booted, Endurance, Flank, Prowess [Melee](1), Vengeance [Takashi]",
    weapons: [{ n: "Naginata", s: "+1", t: "Reach, Powerful Attack (1), Sidestep Attack (0)", eq: false }],
    feats: [
      feat("Keirō", 2, "Instant", "Target 6\"", "OpT", "Target Friendly Faction Samurai model with a Rice Cost of more than this model gains +1 to its Melee Pool or Ranged Pool until the End Phase."),
      feat("Umbrella Block", 2, "Instant", "Personal", "", "This model gains Parry (1) until the current action is resolved.")
    ],
    notes: []
  },
  "Shiho Misaki": {
    name: "Shiho Misaki", card: "Shiho Misaki", rice: 12, types: ["Loyal", "Samurai"], ...base,
    stats: { name: "Shiho Misaki", mp: "2", mb: "3", rp: "3", rb: "", mv: "4", mvb: "", ki: 2, kib: "", kic: 6, w: 6, size: "Small 30mm" },
    w: 6, kiGen: 2, kiCap: 6,
    traits: "Bravery, Booted, Dodge (1), Flank, Prowess [Melee](1), Vengeance [Takashi]",
    weapons: [
      { n: "Katana", s: "+1", t: "Combo Attack (1), Counterstrike Defence (1), Sidestep Attack (0)", eq: false },
      { n: "Dai Kyu", s: "+1", range: "5/10/15", t: "Reload (1)", eq: false }
    ],
    feats: [
      feat("Precision", 1, "Instant", "Personal", "OpT", "This model's Weapons gain Pierce (1) until the current action is resolved."),
      feat("Debana", 1, "Instant", "Personal", "", "After causing Damage in a Melee Exchange this model may move away from the Defender until it leaves its ZoC, at which point its movement ends.")
    ],
    notes: [{ n: "Wait", d: "When this model declares a Wait Action to remove Reload Markers, its Ranged Weapons gain Lightweight until the End Phase." }]
  },
  "Shiho Wimpie": {
    name: "Shiho Wimpie", card: "Shiho Wimpie", rice: 12, types: ["Loyal", "Samurai"], ...base,
    stats: { name: "Shiho Wimpie", mp: "2", mb: "3", rp: "3", rb: "", mv: "4", mvb: "", ki: 2, kib: "", kic: 6, w: 6, size: "Small 30mm" },
    w: 6, kiGen: 2, kiCap: 6,
    traits: "Bravery, Booted, Flank, Prowess [Melee](1), Vengeance [Takashi]",
    weapons: [{ n: "Katana", s: "+1", t: "Parry (1), Combo Attack (1), Sidestep Attack (0)", eq: false }],
    feats: [
      feat("Precision", 1, "Instant", "Personal", "OpT", "This model's Weapons gain Pierce (1) until the current action is resolved."),
      feat("Nuki Do", 1, "Instant", "Personal", "OpT", "When this model does not have the Initiative, it gains +1 Melee Pool, Dodge (+1), and Defensive until the end of the current Melee Exchange.")
    ],
    notes: [{ n: "Starting Phase", d: "In the Starting Phase you may place this model within 1\" of its current position." }]
  },
  "Giant Eagle": {
    name: "Giant Eagle", card: "Giant Eagle", rice: 14, types: ["Animal", "Bird", "Eagle"], ...base, flyHigh: true,
    riceNote: "Ronin card (14 rice each). Errata: counts as a Faction model in a Shiho Clan theme.",
    stats: { name: "Giant Eagle", mp: "3", mb: "", rp: "0", rb: "", mv: "6", mvb: "", ki: 2, kib: "", kic: 0, w: 7, size: "Large 50mm" },
    w: 7, kiGen: 2, kiCap: 0,
    traits: "Aloof, Cloudwalk, Flank, Ranged Defence (2)",
    weapons: [{ n: "Talons", s: "+2", t: "Charging Bonus [Sharp (2)], Combo Attack (1), Throw Attack (1), Sidestep Defence (0)", eq: false }],
    feats: [],
    notes: [
      { n: "Fly High", d: "During the Starting Phase, this model's Controller may place this model Elsewhere. This model gains Flank and returns to play using those rules." },
      { n: "Aware aura", d: "While within 1\" of this model, Friendly models gain Aware." },
      { n: "Charge", d: "When this model declares a Charge Action against an Enemy model, that model is Surprised for this activation and this model's Talons gain Throw Attack (0) in a Melee Exchange with a Small or Tiny model." },
      { n: "Errata (playtest)", d: "7 Wound Boxes (card 5). May be included in Themes as if it was a Faction model, and is considered a Faction model when recruited into a Descension or Shiho Clan theme for all effects." }
    ]
  },
  "Heimin": {
    name: "Heimin", card: "Heimin", rice: 4, types: ["Loyal", "Peasant"], ...base, uncloak: true,
    stats: { name: "Heimin", mp: "2", mb: "3", rp: "2", rb: "", mv: "4", mvb: "", ki: 1, kib: "", kic: 6, w: 4, size: "Small 30mm" },
    w: 4, kiGen: 1, kiCap: 6,
    traits: "Cowardly, Insignificant, Scout (0/0\")",
    weapons: [{ n: "Improvised Weapons", s: "-1", t: "", eq: false }],
    feats: [
      feat("Uncloak", 2, "Instant", "Personal", "", "Use this Ki Feat in the Starting Phase or when this model is Targeted by an Enemy effect or an Enemy model declares an action or resolves an effect that will bring it into BtB with this model while this model is undamaged. Replace this model by Deploying a Loyal Samurai you own that is currently Elsewhere, and place this model Elsewhere. This model gains the Flank trait and returns to play using those rules. Any action or effect continues against that model. The Enemy model is now Surprised. Transfer State Markers, Activation Counters and any Tokens to the Samurai's profile card."),
      feat("Duty", 3, "Active", "Personal", "", "This model loses Insignificant until the end of the current activation.")
    ],
    notes: [{ n: "In this list", d: "The Shiho Return now permits Peasant models. Uncloak swaps in Keita, Sayaka, Misaki or Zanji (Loyal Samurai) while they are Elsewhere (Flank or the Hidden Tunnel Entrance); Hiroto is not Loyal. On the Table: the Uncloak button on Heimin's row." }]
  }
};

/* `adds`: what the card changes on the profile while it is attached (src/forms.js equipDef) */
const equip = [
  { n: "Tengu Feather Charm", kind: "Equipment", rice: 1, adds: { traits: ["Ranged Defence (+1)"] },
    d: "Attached model gains Ranged Defence (1). Ranged Defence (1): A model making a Ranged Attack against this model modifies the Challenge Number of the test by 1." },
  { n: "Minimoto Steel Blade", kind: "Equipment", rice: 2, adds: { weapon: { n: "Katana", t: ["Pierce (2)"] } },
    d: "One of the Attached model's Melee Weapons gains Pierce (2). Requirement [Samurai]" },
  { n: "Distaff Wolf", kind: "Enhancement", rice: 2, cycle: "Weeping Sky", adds: { types: ["Loyal"] }, distaff: true,
    d: "Attached model gains the Loyal Type. Attached model and Friendly Loyal Samurai models with a Rice Cost of less than the Attached model reduce the cost of their Melee Pool Ki Boost by one. Requirement [Wolf & Samurai]" },
  { n: "Lord of the Jwar Isles", kind: "Enhancement", rice: 1, discardWhen: "Enemy failed the Ki test",
    d: "When an Enemy model that is not a Samurai or Ashigaru declares an action which will bring it into BtB with the Attached model, or Targets the Attached model with a Ranged Attack or Ki Feat, it must make a Ki Challenge Test (5). If the Enemy model is successful, resolve the action as normal. If unsuccessful, its activation ends before any movement, it removes an Activation Counter, and then this card is discarded. This is a Trap effect. Only one Trap effect may be declared once per activation. Requirement [Loyal & Samurai]" },
  { n: "Straw Hat", kind: "Equipment", rice: 1, cycle: "Weeping Sky", adds: { traits: ["Disguised (2)"] }, startState: "Disguised 2",
    d: "Attached model gains Disguised (2). Requirement [Loyal & Samurai] Exclusion [Hiroto]" },
  { n: "Talon Medallion", kind: "Equipment", rice: 1, discardWhen: "Ignored a Damage Roll",
    d: "The first Enemy Damage Roll, resulting from a Melee Exchange with the Attached model, where the individual dice values of the Damage Roll are the same number is ignored; then discard this card. Requirement [Loyal] (1 rice buys both copies.)" }
];

const cards = [
  { title: "The Shiho Return (Errata)", type: "Theme", rice: 0, text: "Errata version (playtest, runfiles of 16 and 22 Dec 2026, strike-throughs applied). Friendly Faction models that are Elsewhere are ignored when calculating Pass Tokens. Friendly Faction models in this Warband gain Endurance and do not suffer the Melee penalty for having Run. In the Starting Phase, for each Friendly Faction model that is Deployed using the Flank rules, Select an Enemy model to perform a Ki Challenge Test (4 + Turn number). You may only Select each model once each turn. If it fails, you may change that model's facing. Friendly Samurai models gain Reach on Katana and Daisho Melee Weapons. If you have recruited a Souke model, all Friendly Loyal & Booted models gain Eagle's Flight Defence (1). While a Souke model is in play, reduce the cost of Friendly Samurai models' Special Defences by (1). From Turn 3 you may choose your opponent's table edge when Flanking. Then, the first Friendly Loyal & Booted model Deployed from Flank on the opponent's table edge, each turn, gains an additional Activation Counter. Tanaka Kazuo & Heir gain Hatred [Shiho Hiroto]. Permitted: [Peasant, Samurai, Ronin Kami, Ronin Loyal]." },
  { title: "Hidden Eyrie", type: "Terrain", rice: 3, text: "50mm base, [Impassable, Blocking, Large]. Instead of declaring a table edge when using a model with Flank, you may note this Terrain element to be the model's entry point instead of a neutral table edge and Deploy it in contact with this Terrain element. This is Hidden Information. This Terrain must be Deployed on your half of the table and not in a Scenario Zone." },
  { title: "Hidden Tunnel Entrance", type: "Terrain", rice: 2, text: "50mm base, [Open, Clear, Zero] [Destructible]. In the End Phase you may place a Friendly Shiho model in BtB with this Terrain Elsewhere; that model gains Flank and returns to play using those rules." },
  { title: "Lay of the Land", type: "Event", rice: 1, text: "Play before Deploying any terrain recruited by a Warband. You may decide the order recruited terrain (Friendly and Enemy) is Deployed." },
  { title: "The Unfurled Wing", type: "Event", rice: 1, text: "Play during Deployment. For the rest of the game, in the Starting Phase, before the Tactical Test, if a Friendly model will Deploy using the Flank Trait that turn, choose a Friendly model to gain Tactician (1)." }
];

const glossary = {
  "Booted": "When this model is deployed using Flank, it may immediately make a Walk.",
  "Eagle's Flight Defence": "Exceptional Defence. If the Defence is successful this model may Move 3\" after the Melee Exchange is resolved.",
  "Assassin": "If this model either did not begin its activation in BtB with an Enemy model, performs an action that Targets that enemy or brings it into BtB with that Enemy model, and started outside of LoS of that Enemy model and remains outside of its LoS during movement, or if the Enemy model is Surprised, this model may roll three dice for any Damage Rolls caused by any Attack and choose two to add together ignoring Weak and Strong Traits.",
  "Split Attack": "When this model declares a Melee or Charge Action it may move into BtB with 2 or more Enemy models and ignores their ZoC as long as it is moving closer to the point where it is in BtB with both. After its movement, if it is in BtB with two or more Enemy models, the player may resolve a Melee Exchange with two or more of those models. This model has a penalty of -1 die for each additional Melee Exchange it will make this activation on all its Melee Exchanges. Resolve them in the order the Controlling player chooses. Remove Activation Counter(s) from this model only after the last Melee Exchange.",
  "Pack": "Written as Pack (X/Y\"). When this model activates, you may choose up to X non-Exhausted Friendly models with the Pack trait within Y\" to also activate. This model and each model chosen must declare a melee, ranged or charge action against the same target. Each model resolves any movement before any Melee Exchanges are resolved. Melee Exchanges are then resolved in the order the Controlling player chooses. These are Nested Activations.",
  "Defensive": "This model must allocate at least as many dice to Defence as to Attack during Melee Exchanges. If a model has both Aggressive and Defensive traits, the effects of both are cancelled.",
  "Weak": "This model makes Size Tests at -1 Dice. When this model makes a Damage Roll, roll 3D6 and choose the two lowest dice. If a model has both Strong and Weak traits, the effects of both are cancelled.",
  "Sweep Attack": "If the Attack is successful, then the Defender becomes Prone. The Defender suffers half the wounds from the Damage Roll caused by this Attack.",
  "Hatred": "Written as Hatred [Descriptor]. This model cannot be included in a Warband that includes [Descriptor] models.",
  "Tireless": "This model does not remove an activation counter as a result of Melee Exchanges initiated by Enemy models.",
  "Virtue": "Written as Virtue (X\"). Once per turn during this model's activation, it may give a target friendly Faction, non-Soulless, non-Insignificant model within X\" a Virtue Token. A model may only have one Virtue Token at any time. A model may spend a Virtue Token at any time it could use an Instant Ki Feat. The benefits of spending the Token depend on the models in play. A model may benefit from only one Virtue bonus per Token unless otherwise stated.",
  "Disguised": "Written as Disguised (X). This model begins the game with a Disguise (X) marker.",
  "Uncloak": "Heimin's Ki Feat: in the Starting Phase, or when targeted or approached while undamaged, Deploy a Loyal Samurai that is Elsewhere in Heimin's place; Heimin goes Elsewhere with Flank; the Enemy is Surprised; states, Activation Counters and Tokens move to the Samurai.",
  "Aloof": "This model may not perform Scenario Actions.",
  "Cowardly": "This model must re-roll successful Fear tests. It must only re-roll the same Fear test once due to this trait. If a model with Cowardly gains the Bravery trait it is considered to have neither trait.",
  "Insignificant": "This model: has a ZoC that may be ignored at all times; cannot apply Melee assist Modifiers; may not perform Simple Scenario or Complex Scenario actions."
};

const list = {
  name: "Shiho Errata",
  sub: "Risen Sun [100 Rice] (Shiho Clan, The Shiho Return, errata playtest, Weeping Sky)",
  models: [
    ["Shiho Hiroto", ["Tengu Feather Charm"]],
    ["Shiho Zanji", []],
    ["Shiho Keita", ["Talon Medallion"]],
    ["Shiho Sayaka", ["Straw Hat"]],
    ["Shiho Misaki", []],
    ["Shiho Wimpie", ["Talon Medallion"]],
    ["Heimin", []]
  ],
  cards: ["The Shiho Return (Errata)", "Hidden Eyrie", "Hidden Tunnel Entrance", "Lay of the Land", "The Unfurled Wing"]
};

module.exports = { models, equip, cards, list, glossary, listOnly: true };
