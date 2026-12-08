/* Model types (the card's Type line) for models whose card data came without them (lists imported from newrecruit PDFs).
   Taken from the community newrecruit data (github.com/GCT-Studios/bushido-data, categories, 8 Dec 2026), leaving out
   list-building categories that are not types (Faction, Unique, Profile Cards, Element) and traits listed as categories
   (Armour, Booted, Construct, Soulless, Brutal). That data is close to, but not always the same as, the printed Type line:
   a card set that gives its own `types` (transcribed from the card) always wins, and build_seed.js only fills gaps.
   Correct an entry here when the printed card says otherwise. */
module.exports = { types: {
  "Zuǒ Cí": ["Fangshi", "Golden Legion", "Ivory", "Shugenja"],
  "Shìbīng": ["Bǎi Qiān"],
  "Meng Yi": ["Bǎi Qiān"],
  "Golden Sentinel": ["Imperial", "Samurai"],
  "Yūkan'na": ["Imperial", "Prince", "Samurai"],
  "Yu": ["Golden Legion", "Imperial", "Teishin"],
  "Xi": ["Imperial", "Princess"],
  "Yanjing": ["Imperial", "Princess"],
  "Yizhi": ["Imperial", "Princess"],
  "Inoue Kikuko": ["Samurai"],
  "Ōiwa Yoshitaka": ["Samurai"],
  "Taka Toshiyuki": ["Samurai"],
  "Takeda Reiko": ["Samurai", "Sangi"],
  "Watanabe Yuka": ["Samurai"],
  "Tomoto Kazuma": ["Samurai"],
  "Taiyo": ["Peasant", "Villager"],
  "Fuwa Eagle": ["Animal", "Bird", "Eagle"]
} };
