/**
 * Anbindung an „Impcraft · Händler“ (impcraft-merchant).
 * Der Generator schreibt keine Händlerdaten selbst – er ruft nur die Schnittstelle des Händlers auf.
 * Ohne aktives Händler-Modul (oder mit einer Version ohne createMerchant) bleibt alles ausgeblendet.
 */
export const MERCHANT_ID = "impcraft-merchant";

export function merchantApi() {
  const mod = game.modules.get(MERCHANT_ID);
  return mod?.active && typeof mod.api?.createMerchant === "function" ? mod.api : null;
}

/** Beruf (Vorlagen-ID) → Händler-Theme. Alle Priester-Vorlagen → Tempel. */
const ROLE_THEME = {
  blacksmith: "smith", armorer: "armory",
  "component-dealer": "arcane", appraiser: "arcane", "rune-carver": "arcane",
  apothecary: "alchemy", alchemist: "alchemy", herbalist: "herbalist",
  merchant: "general", shopkeeper: "general", trader: "general", peddler: "general", outfitter: "general",
  "spice-merchant": "general", tinker: "general", "relic-peddler": "general", baker: "general", butcher: "general",
  leatherworker: "general", candlemaker: "general", potter: "general", pawnbroker: "general", "caravan-master": "general",
  clothier: "tailor", tailor: "tailor", weaver: "tailor", dyer: "tailor", furrier: "tailor", cobbler: "tailor",
  innkeeper: "tavern", barkeep: "tavern", brewer: "tavern", vintner: "tavern",
  jeweler: "jeweler", goldsmith: "jeweler",
  bowyer: "bowyer",
  scribe: "scribe", cartographer: "scribe",
  stablemaster: "stable",
  fence: "fence", smuggler: "fence",
  "ship-chandler": "harbor", fishmonger: "harbor", harbormaster: "harbor"
};

export function themeForTemplate(id) {
  if (!id) return null;
  if (ROLE_THEME[id]) return ROLE_THEME[id];
  if (/(^|-)priest(-|$)/.test(id)) return "temple";
  return null;
}

/** Alle Vorlagen-IDs, die zu einem Theme passen (für den Ablauf „Laden eröffnen“). */
export function templatesForTheme(theme, templates) {
  return templates.filter(t => themeForTemplate(t.id) === theme || (t.merchantTheme && t.merchantTheme === theme));
}

/* ---------------- Ladennamen (Englisch, wie die NSC-Namen) ---------------- */

const SHOP_WORDS = {
  smith: { a: ["Rusty", "Glowing", "Iron", "Red", "Black", "Ringing", "Tempered"], n: ["Anvil", "Forge", "Hammer", "Hearth", "Tongs", "Bellows"] },
  arcane: { a: ["Inked", "Seventh", "Silver", "Hidden", "Wandering", "Twilight"], n: ["Sigil", "Star", "Quill", "Tome", "Lantern", "Familiar"] },
  alchemy: { a: ["Green", "Bitter", "Bubbling", "Copper", "Willow", "Moonlit"], n: ["Mortar", "Leaf", "Cauldron", "Phial", "Root", "Remedy"] },
  general: { a: ["Crooked", "Honest", "Busy", "Lucky", "Old", "Full"], n: ["Shelf", "Barrel", "Basket", "Scale", "Crate", "Counter"] },
  tavern: { a: ["Drunken", "Laughing", "Sleeping", "Prancing", "Golden", "Thirsty"], n: ["Wyvern", "Lantern", "Pony", "Goblet", "Stag", "Griffon"] },
  temple: { a: ["Silver", "Dawn", "Quiet", "Radiant", "Merciful", "Eternal"], n: ["Chalice", "Light", "Sanctuary", "Altar", "Bell", "Candle"] },
  jeweler: { a: ["Gilded", "Glittering", "Flawless", "Polished", "Royal", "Velvet"], n: ["Gem", "Ring", "Facet", "Crown", "Pearl", "Loupe"] },
  bowyer: { a: ["Keen", "Taut", "Swift", "Green", "Feathered", "True"], n: ["String", "Fletch", "Yew", "Arrow", "Quiver", "Mark"] },
  scribe: { a: ["Patient", "Ink-Stained", "Careful", "Learned", "Silent", "Golden"], n: ["Quill", "Scroll", "Page", "Seal", "Map", "Ledger"] },
  stable: { a: ["Gentle", "Sturdy", "Galloping", "Dusty", "Proud", "Old"], n: ["Mare", "Saddle", "Horseshoe", "Bridle", "Stallion", "Hayloft"] },
  fence: { a: ["Shady", "Quiet", "Crooked", "Hollow", "Last", "Second"], n: ["Corner", "Door", "Pocket", "Candle", "Coin", "Alley"] },
  harbor: { a: ["Salty", "Rolling", "Anchored", "Windy", "Tarred", "Leaky"], n: ["Anchor", "Gull", "Net", "Barrel", "Rope", "Tide"] },
  tailor: { a: ["Silver", "Velvet", "Golden", "Crooked", "Fine", "Woven"], n: ["Needle", "Thimble", "Thread", "Spool", "Cloak", "Button"] },
  herbalist: { a: ["Green", "Wild", "Dewy", "Gentle", "Hidden", "Sleepy"], n: ["Sage", "Nettle", "Willow", "Thyme", "Clover", "Root"] },
  armory: { a: ["Steel", "Iron", "Steadfast", "Polished", "Gleaming", "Ironbound"], n: ["Shield", "Blade", "Helm", "Gauntlet", "Bastion", "Halberd"] }
};

const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export function rollShopName(theme) {
  const w = SHOP_WORDS[theme] ?? SHOP_WORDS.general;
  return `The ${pick(w.a)} ${pick(w.n)}`;
}
