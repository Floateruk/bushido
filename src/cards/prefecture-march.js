/* Prefecture March: Imperial March idol list (Prefecture of Ryu, 100 rice), the owner's newrecruit list of 29 Nov 2026.
   Transcribed from the Ronin card images (stats, Types, printed rice) and checked against the newrecruit PDF text
   (which loses brackets, numbers and Ki boosts: Yu's Ki boost 3 is only on the card).
   The princesses print "Sp": Sisterhood makes Xi, Yanjing and Yizhi 36 rice for all three.
   Attached cards: Vial of Raijin's Breath (Xi) gives Raijin's Breath and is discarded when it is used;
   Hotai's Coin (Yanjing) is discarded when a re-rolled die is a 1. Run by src/build_seed.js. */
const feat = (n, c, tm, sub, lim, d, limText) => ({ n, c, tm, sub, lim, limText: limText ?? lim, d });
const base = { immune: [], zeroKiSlow: false, intimidate: false, group: false };
const SISTERS = "Sisterhood: Xi, Yanjing and Yizhi cost 36 rice for all three.";
const princess = (name, extra) => ({
  name, card: name, rice: "Sp", riceNote: SISTERS, types: ["Imperial", "Princess"], ...base,
  w: 5, kiGen: 2, kiCap: 8,
  traits: "Bodyguard [Princess](3\"), Bravery, Command [Princess](2/6\"), Co-ordinated Attack [Princess], Prowess [Melee](1), Vengeance [Blood Brother]",
  ...extra,
  feats: [feat("Sworn Sisters", 3, "Active", "Target 3\"", "OpT", "Target other Friendly Princess model gains an Activation Marker."), ...extra.feats],
  notes: [...(extra.notes || []), { n: "Sisterhood", d: "The Rice Cost for Yizhi, Xi and Yanjing is 36 for all three models." }]
});

const models = {
  "Golden Sentinel": {
    name: "Golden Sentinel", card: "Golden Sentinel", rice: 16, types: ["Imperial", "Samurai"], ...base, immune: ["Controlled", "Frightened"],
    stats: { name: "Golden Sentinel", mp: "3", mb: "3", rp: "3", rb: "", mv: "4", mvb: "", ki: 2, kib: "", kic: 6, w: 6, size: "Small 30mm" },
    w: 6, kiGen: 2, kiCap: 6,
    traits: "Armour (3), Bodyguard [Imperial](3\"), Fearless, Immune [Control], Prowess [Melee](1)",
    weapons: [{ n: "Katana", s: "+1", t: "Forceback Attack (0), Push Defence (0)", eq: false }],
    feats: [feat("Tenacious", 2, "Active", "Personal", "", "This model gains Tough (+1) until the End Phase.")],
    notes: [
      { n: "Imperial", d: "This model cannot declare Melee or Charge actions Targeting Imperial models." },
      { n: "Golden Sentinel", d: "While within 3\" of another Friendly Imperial model, this model gains Aware and its Melee Weapons gain Reach." }
    ]
  },
  "Xi": princess("Xi", {
    stats: { name: "Xi", mp: "3", mb: "3", rp: "3", rb: "", mv: "4", mvb: "3", ki: 2, kib: "", kic: 8, w: 5, size: "Small 30mm" },
    weapons: [{ n: "Naginata", s: "+1", t: "Reach, Powerful Attack (1), Push Attack (0), Sweep Defence (1)", eq: false }],
    feats: [feat("Perfect Defence", 3, "Instant", "Personal", "", "This model gains Impenetrable Defence until the end of the current activation.")]
  }),
  "Yanjing": princess("Yanjing", {
    stats: { name: "Yanjing", mp: "3", mb: "3", rp: "3", rb: "3", mv: "4", mvb: "3", ki: 2, kib: "", kic: 8, w: 5, size: "Small 30mm" },
    weapons: [
      { n: "Tantō", s: "+0", t: "Sidestep Defence (0)", eq: false },
      { n: "Dai Kyu", s: "+1", range: "5/10/15", t: "Brutal (1), Reload (1)", eq: false }
    ],
    feats: [feat("Sisterly Bond", 2, "Complex", "Pulse 3\"", "", "Immediately Heal all Friendly Princesses in the Pulse to have the same number of marked Wound boxes as the least Wounded Friendly Princess model.")],
    notes: [{ n: "Yanjing", d: "When making a Ranged Attack, Friendly Princess models are never considered to be in BtB with the Target." }]
  }),
  "Yizhi": princess("Yizhi", {
    stats: { name: "Yizhi", mp: "3", mb: "3", rp: "3", rb: "", mv: "4", mvb: "3", ki: 2, kib: "", kic: 8, w: 5, size: "Small 30mm" },
    traits: "Bodyguard [Princess](3\"), Bravery, Cloudwalk, Command [Princess](2/6\"), Co-ordinated Attack [Princess], Indomitable (1), Prowess [Melee](1), Vengeance [Blood Brother]",
    weapons: [{ n: "Paired Swords", s: "+1", t: "Combo Attack (0), Sidestep Defence (0)", eq: false }],
    feats: [feat("Sister's Succour", 2, "Instant", "Pulse 4\"", "", "During an Enemy model's activation, when that model moves into BtB with another Friendly Princess model in the Pulse, move this model into BtB with that Enemy model by the shortest route. If it is not possible to put this model in BtB with the Enemy model this feat cannot be used.", "noBtB")]
  }),
  "Yu": {
    name: "Yu", card: "Yu", rice: 12, types: ["Golden Legion", "Imperial", "Teishin"], ...base,
    stats: { name: "Yu", mp: "2", mb: "3", rp: "2", rb: "", mv: "4", mvb: "", ki: 2, kib: "3", kic: 8, w: 5, size: "Small 30mm" },
    w: 5, kiGen: 2, kiCap: 8,
    traits: "Bravery, Willpower (1), Strategy [+1 Ki Token]",
    weapons: [{ n: "Daishō", s: "+0", t: "Push Defence (0)", eq: false }],
    feats: [
      feat("Page from the Book", 4, "Instant", "Target 8\" Opposed Ki", "OpG", "When a model declares a Scenario Action, remove an additional Activation Counter for a Simple Action or one fewer Activation Counters if Complex. If the model cannot remove all Activation Counters required, the activation ends without taking effect and the model removes an Activation Counter. This Ki Feat is Opposed Ki when targeting an Enemy model. This is a Trap effect."),
      feat("Fumidashi", 2, "Simple", "Aura 6\"", "OpG", "Choose a model completely within a Scenario Zone. That model does not count as being in the zone when calculating Zone Control this turn.", "noBtB, OpG"),
      feat("To My Side!", 1, "Instant", "Pulse 4\"", "OpT", "When an Enemy model declares an action that would bring it into BtB with this model, move a Friendly Golden Sentinel model within the Pulse into BtB with the Enemy model by the shortest route.")
    ],
    notes: [{ n: "Unique Effects", d: "When another Friendly Imperial model starts its activation BtB with this model, if the Imperial model declares a Scenario Action, it may Walk before or after the Scenario Action." }]
  },
  "Yūkan'na": {
    name: "Yūkan'na", card: "Yūkan'na", rice: 16, types: ["Imperial", "Prince", "Samurai"], ...base, immune: ["Frightened"], intimidate: true,
    stats: { name: "Yūkan'na", mp: "3", mb: "3", rp: "2", rb: "", mv: "4", mvb: "", ki: 2, kib: "", kic: 6, w: 6, size: "Small 40mm" },
    w: 6, kiGen: 2, kiCap: 6,
    traits: "Armour (1), Fearless, Intimidate, Prowess [Melee](1)",
    weapons: [
      { n: "Katana", s: "+1", t: "Parry (1), Push Defence (0), Counterstrike Defence (1)", eq: false },
      { n: "Sword", s: "+1", t: "Feint (1), Powerful Attack (1), Combo Attack (1)", eq: false }
    ],
    feats: [feat("Imperial Favour", 3, "Simple", "Aura 6\"", "", "Other Friendly non-Kami, non-Soulless models in the Aura when this Ki Feat is used gain 1 Ki Token. Friendly Imperial models in the Aura gain Bodyguard [Imperial](3\").", "noBtB")],
    notes: [{ n: "Unique Effects", d: "This model wins all tie breaks regardless of the usual rules for Conflict Resolution. If both models have this ability, resolve the tie break normally." }]
  },
  "Zhongwei": {
    name: "Zhongwei", card: "Zhongwei", rice: 12, types: ["Golden Legion", "Imperial"], ...base, immune: ["Controlled"],
    stats: { name: "Zhongwei", mp: "3", mb: "3", rp: "2", rb: "", mv: "4", mvb: "", ki: 2, kib: "", kic: 6, w: 6, size: "Small 30mm" },
    w: 6, kiGen: 2, kiCap: 6,
    traits: "Armour (3), Aware, Bravery, Immune [Control]",
    weapons: [{ n: "Dadao", s: "+2", t: "Reach, Push Defence (0)", eq: false }],
    feats: [feat("Veteran", 1, "Instant", "Personal", "", "This model does not suffer Melee dice penalties due to States until the current Melee Exchange is resolved.")],
    notes: [
      { n: "Imperial", d: "This model cannot declare Melee or Charge actions Targeting Imperial models." },
      { n: "Favour of the Unconquered Throne", d: "The first time that a model causes Damage to this model in a Melee Exchange or Ranged Attack, after the activation is complete, that model gains a Death Sentence Marker." }
    ]
  }
};

const equip = [
  {
    n: "Vial of Raijin's Breath", kind: "Equipment", rice: 4, d: "Attached model gains the following Ki Feat: Raijin's Breath. Discard this card after using this Ki Feat. Exclusion [Soulless, Minimoto]",
    feat: { n: "Raijin's Breath", c: 1, tm: "Active", sub: "Personal", lim: "", limText: "discards the Vial", discards: true, note: "+2 Move and Cloudwalk until this activation is resolved",
      d: "This model gains +2 Move and Cloudwalk until the current activation is resolved. Discard this card after using this Ki Feat." }
  },
  { n: "Hotai's Coin", kind: "Equipment", rice: 2, discardWhen: "Re-rolled a 1", d: "Attached model can re-roll 1s rolled for a test, once per test. If any of the re-rolled dice is a 1, discard this card." }
];

const cards = [
  { title: "Imperial Censure", type: "Event", rice: 2, text: "Play in the Starting Phase. Choose a non-Animal, non-Insignificant, non-Soulless Enemy model and remove an Activation Counter from that model. Requirement [Warband containing an Imperial & Teishin model]" },
  { title: "The Imperial March", type: "Theme", rice: 0, text: "After Deployment choose 1 Enemy model to gain a Death Sentence Marker. Enemy models cannot spend Ki Tokens to remove Death Sentence Markers. Permitted [Imperial Models]" }
];

const list = {
  name: "Prefecture March",
  sub: "Risen Sun [100 Rice] (Prefecture of Ryu, The Imperial March)",
  models: [
    ["Golden Sentinel", []],
    ["Xi", ["Vial of Raijin's Breath"]],
    ["Yanjing", ["Hotai's Coin"]],
    ["Yizhi", []],
    ["Yu", []],
    ["Yūkan'na", []],
    ["Zhongwei", []]
  ],
  cards: ["The Imperial March", "Imperial Censure"]
};

module.exports = { models, equip, cards, list };
