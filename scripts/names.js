/**
 * Namensgenerator (englische Namen aus eigenen Silben- und Namenslisten).
 * Eigene Listen des Spielleiters (Einstellung "nameLists") haben Vorrang.
 */
const MODULE_ID = "impcraft-nscgenerator";

const pick = a => a[Math.floor(Math.random() * a.length)];
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const syl = (pre, suf) => {
  for (let i = 0; i < 6; i++) {
    const a = pick(pre), b = pick(suf);
    if (a.toLowerCase() !== b.toLowerCase() && !a.toLowerCase().endsWith(b.toLowerCase())) return cap(a + b);
  }
  return cap(pick(pre) + pick(suf));
};

/* ------------------------------------------------------------------ */
/*  Kulturen                                                           */
/* ------------------------------------------------------------------ */
export const NAME_CULTURES = {
  human: {
    label: "Mensch",
    male: () => pick(["Aldric", "Alaric", "Ambrose", "Anselm", "Arthur", "Baldwin", "Bartholomew", "Bertram", "Cedric", "Cuthbert",
      "Desmond", "Duncan", "Edgar", "Edmund", "Edric", "Edwin", "Elias", "Everard", "Fulk", "Gareth", "Geoffrey", "Gilbert",
      "Godfrey", "Hamon", "Harold", "Hugh", "Ivo", "Jasper", "Jocelin", "Lambert", "Leofric", "Lionel", "Matthias", "Miles",
      "Neville", "Nigel", "Odo", "Osric", "Oswin", "Percival", "Ralph", "Randall", "Reginald", "Robin", "Roland", "Rowan",
      "Simon", "Stephen", "Thaddeus", "Tobias", "Tristan", "Walter", "Warin", "Wulfric"]),
    female: () => pick(["Adela", "Agatha", "Agnes", "Alice", "Amice", "Avelina", "Beatrice", "Brianna", "Cecily", "Clarice",
      "Constance", "Edith", "Eleanor", "Elaine", "Elspeth", "Emma", "Ermengarde", "Felicia", "Giselle", "Gwendolyn", "Hawise",
      "Helena", "Ida", "Isabel", "Isolde", "Joan", "Juliana", "Lettice", "Mabel", "Margery", "Matilda", "Maude", "Millicent",
      "Muriel", "Petronella", "Rohesia", "Rosamund", "Rowena", "Sabina", "Sybil", "Tamsin", "Wilhelmina", "Winifred", "Yvette"]),
    family: (ctx) => {
      if (ctx?.trade && Math.random() < 0.45) return ctx.trade;
      if (Math.random() < 0.4) return pick(["Smith", "Baker", "Miller", "Fletcher", "Cooper", "Carter", "Turner", "Mason",
        "Thatcher", "Tanner", "Weaver", "Fisher", "Hunter", "Shepherd", "Wright", "Chandler", "Brewer", "Porter", "Ward",
        "Archer", "Bishop", "Knight", "Marsh", "Brooks", "Hill", "Wood", "Green", "Black", "White", "Grey"]);
      return syl(["Ash", "Black", "Bram", "Brook", "Cald", "Crow", "Elm", "Fair", "Fox", "Gold", "Hart", "Haw", "Holl", "Kings",
        "Lang", "Mar", "Oak", "Raven", "Red", "Stan", "Thorn", "Under", "West", "Whit", "Wolf"],
        ["ford", "wood", "field", "brook", "ley", "ton", "well", "more", "wick", "dale", "worth", "stone", "bury", "hall", "cliff"]);
    }
  },
  dwarf: {
    label: "Zwerg",
    familyChance: 0,
    male: () => syl(["Bal", "Bar", "Bor", "Brom", "Dur", "Dwal", "Gar", "Grim", "Gund", "Har", "Kaz", "Mor", "Nor", "Rur", "Thar",
      "Tor", "Ul", "Vond", "Brann", "Dorn", "Hrolf", "Thrain"], ["dak", "din", "dek", "grim", "gar", "mir", "nar", "rik", "rin",
      "ston", "ur", "vik", "bur", "dal", "brand", "olf", "mund"]),
    female: () => syl(["Ag", "Bel", "Bryn", "Dag", "Eld", "Gund", "Hel", "Hild", "Ing", "Kat", "Mar", "Ris", "Sig", "Tor", "Vis",
      "Yl", "Bris", "Dor", "Fren"], ["dis", "hild", "run", "wyn", "ra", "la", "dra", "na", "ga", "rid", "hel", "da", "gund", "trud"]),
    family: null,
    clanChance: 90,
    clan: () => syl(["Anvil", "Ash", "Basalt", "Coal", "Copper", "Deep", "Ember", "Flint", "Forge", "Granite", "Grey", "Iron",
      "Mithril", "Rock", "Silver", "Slate", "Soot", "Steel", "Stone", "Tin"], ["beard", "brow", "hand", "fist", "helm", "shield",
      "breaker", "delver", "hewer", "smith", "heart", "axe", "mantle", "maul", "bellows", "vein"])
  },
  elf: {
    label: "Elf",
    male: () => syl(["Ael", "Ar", "Cael", "Ela", "Er", "Fae", "Gal", "Ith", "Lae", "Mal", "Nae", "Quel", "Rhy", "Sil", "Tha",
      "Var", "Ili", "Lor", "Sae"], ["andor", "ariel", "dril", "fein", "ion", "ith", "lan", "mir", "nor", "rion", "thas", "vain",
      "wyn", "iel", "ethil", "orin"]),
    female: () => syl(["Ae", "Ana", "Bel", "Cae", "Ela", "Fae", "Ila", "Lia", "Mae", "Nai", "Sha", "Syl", "Tha", "Va", "Xi", "Ny",
      "Elo", "Ria"], ["driel", "lia", "ra", "ndra", "nthe", "ris", "sra", "thiel", "wen", "yra", "nae", "lith", "riel", "ssa"]),
    family: () => Math.random() < 0.6
      ? syl(["Ama", "Cele", "Gala", "Ilphe", "Lia", "Melia", "Nai", "Sian", "Xilo", "Tali", "Ever", "Ilyn", "Vae", "Oro", "Quila"],
        ["kiir", "ndor", "nodel", "don", "lith", "ranthe", "mae", "sar", "thil", "vaen", "vel", "lanis"])
      : syl(["Dawn", "Dew", "Leaf", "Mist", "Moon", "Night", "Rain", "Silver", "Star", "Sun", "Willow", "Wind", "Frost", "Glimmer"],
        ["bloom", "brook", "song", "whisper", "petal", "shade", "fall", "gleam", "frond", "dancer", "weaver", "breeze"])
  },
  drow: {
    label: "Drow",
    familyChance: 0,
    epithetChance: 15,
    clanChance: 85,
    clanWord: "vom Haus",
    male: () => syl(["Ilph", "Nal", "Vel", "Zak", "Ryl", "Dri", "Kel", "Szor", "Ul", "Bel", "Gel", "Mal", "Pha", "Tlu", "Ber", "Dur", "Ghel", "Ki"],
      ["rin", "fein", "kyn", "nar", "dril", "ryn", "vek", "aun", "tar", "ghym", "zrin", "gos", "ozz"]),
    female: () => syl(["Akor", "Bae", "Chal", "Eclav", "Ilha", "Jhul", "Lael", "Myr", "Quav", "Sab", "Shri", "Vlon", "Zes", "Ny", "Ssin", "Thal"],
      ["dra", "ra", "ithra", "ae", "ree", "ndra", "vyss", "sstra", "yrr", "nae", "zara", "lyn"]),
    family: null,
    epithet: () => `the ${pick(["Spider-Kissed", "Shadowblade", "Venomtongue", "Pale", "Silent", "Webweaver", "Outcast", "Moonless", "Cruel", "Faceless"])}`,
    clan: () => syl(["Mae", "Bae", "Del", "Fey", "Hun", "Kil", "Myr", "Oblo", "Rhyl", "Sel", "Tor", "Vand", "Zau", "Ilyth", "Shar", "Ver"],
      ["anth", "dyrr", "ryn", "tlar", "vir", "zynt", "ghym", "raeth", "eld", "auth", "olg", "ssyn"])
  },
  halfling: {
    label: "Halbling",
    male: () => pick(["Ansel", "Bilby", "Bram", "Cobb", "Dob", "Ferris", "Fitch", "Hob", "Jory", "Kip", "Lando", "Merle", "Nob",
      "Olo", "Pip", "Rolo", "Sam", "Tam", "Tibbet", "Wim", "Bertie", "Cobbin", "Ned", "Ottar", "Rufus", "Tobin", "Wendel"]),
    female: () => pick(["Amber", "Bess", "Bluebell", "Clover", "Daisy", "Dora", "Elsie", "Fern", "Hazel", "Hettie", "Ivy", "Jessamy",
      "Kit", "Lottie", "Mabel", "Marjory", "Nell", "Pansy", "Pippa", "Poppy", "Primrose", "Rosie", "Sorrel", "Tansy", "Wren"]),
    family: () => syl(["Apple", "Barley", "Berry", "Bramble", "Butter", "Clover", "Copper", "Fern", "Hazel", "Honey", "Kettle",
      "Meadow", "Mug", "Muffin", "Pickle", "Puddle", "Rabbit", "Thistle", "Tumble", "Turnip"], ["bottom", "brook", "burrow",
      "foot", "hill", "kettle", "leaf", "pot", "toe", "whistle", "dew", "pocket", "mantle", "wick"])
  },
  gnome: {
    label: "Gnom",
    male: () => syl(["Bim", "Bod", "Cog", "Dim", "Fib", "Fiz", "Gim", "Jeb", "Nim", "Pip", "Quil", "Tink", "Wob", "Zip", "Fen",
      "Orn", "Sap"], ["ble", "bo", "dle", "kin", "nock", "wick", "wizz", "pop", "sprock", "ger", "lo", "bert", "nik"]),
    female: () => syl(["Bim", "Car", "Ell", "Fen", "Lil", "Nis", "Orl", "Pan", "Quil", "Sym", "Tip", "Wyl", "Zan", "Rey", "Bree"],
      ["a", "ella", "ina", "ix", "wyn", "otta", "bell", "pop", "ny", "sa"]),
    family: () => syl(["Bobble", "Cog", "Copper", "Fizzle", "Gear", "Giggle", "Glitter", "Jingle", "Nimble", "Puzzle", "Sprocket",
      "Tinker", "Twiddle", "Whirl", "Widget"], ["bottom", "button", "gadget", "nose", "spring", "whistle", "wheel", "wick",
      "sprocket", "top", "spark", "hat"])
  },
  orc: {
    label: "Ork",
    clanWord: "vom Stamm",
    familyChance: 0,
    male: () => syl(["Brak", "Dur", "Gash", "Grom", "Kru", "Mug", "Ruk", "Shag", "Thra", "Ug", "Vor", "Zug", "Gor", "Kar", "Hrog"],
      ["ash", "gar", "gul", "nak", "ok", "rash", "rok", "tuk", "zog", "grim", "dush", "mak"]),
    female: () => syl(["Ba", "Gra", "Kel", "Mog", "Ova", "Sha", "Ur", "Vol", "Yev", "Zag", "Dre", "Hru"],
      ["ga", "ka", "ra", "sha", "tha", "nka", "da", "gra", "zha"]),
    family: null,
    epithetChance: 60,
    epithet: () => Math.random() < 0.6
      ? `the ${cap(pick(["Blood", "Bone", "Gut", "Head", "Iron", "Rot", "Skull", "Throat", "Tooth", "Troll", "Wolf", "Ash", "Ear"]))}${pick(["biter", "breaker", "crusher", "eater", "gnasher", "hewer", "ripper", "smasher", "splitter", "taker"])}`
      : `the ${pick(["Cruel", "Mad", "Grim", "Red", "Black", "Loud", "Quiet", "Old", "Ugly", "Bold", "Unbroken", "Scarred", "One-Eyed"])}`,
    clanChance: 50,
    clan: () => syl(["Black", "Blood", "Bone", "Broken", "Burning", "Dread", "Iron", "Red", "Rotting", "Skull", "Storm", "Thunder"],
      ["axe", "claw", "eye", "fang", "fist", "hand", "maw", "skull", "spear", "tusk", "blade", "hide"])
  },
  tiefling: {
    label: "Tiefling",
    male: () => syl(["Ak", "Am", "Bal", "Cai", "Dam", "Kai", "Lev", "Mal", "Mor", "Nem", "Ori", "Ras", "Sar", "Vel", "Zar", "Bel"],
      ["akos", "eon", "ion", "ius", "os", "ruk", "thas", "azar", "ekh"]),
    female: () => syl(["Ak", "Ana", "Bry", "Dam", "Ka", "Lil", "Mak", "Nem", "Ori", "Phe", "Sey", "Vey", "Zil", "Ira"],
      ["ara", "essa", "ia", "ith", "yra", "ona", "ael", "ika", "eth"]),
    virtue: () => pick(["Ash", "Mercy", "Vengeance", "Dawn", "Shadow", "Truth", "Resolve", "Longing", "Defiance", "Penance",
      "Valor", "Silence", "Ember", "Patience", "Solace", "Spite", "Wander", "Whisper", "Reckoning", "Grace", "Hunger", "Lament"]),
    family: null
  },
  dragonborn: {
    label: "Drachenblütiger",
    familyChance: 0,
    male: () => syl(["Ar", "Bal", "Dra", "Ghe", "Hes", "Kri", "Med", "Nad", "Pan", "Rho", "Sha", "Tar", "Tor", "Vrak", "Zor"],
      ["ash", "dar", "gar", "jhan", "kan", "rash", "thar", "zakh", "ekh", "ion"]),
    female: () => syl(["Ak", "Bir", "Da", "Fa", "Ha", "Jhe", "Ka", "Ko", "Mi", "Na", "Pe", "Rai", "So", "Su", "Tha"],
      ["ra", "ara", "ixa", "thra", "ys", "riel", "nna", "sha", "dith"]),
    family: null,
    clanChance: 100,
    clan: () => cap(pick(["ak", "bar", "dyr", "kal", "myr", "ophi", "ver", "xar", "zor", "thur", "kel"])
      + pick(["an", "ix", "yr", "ol", "en", "ath"]) + pick(["thrax", "nost", "rion", "yxis", "dar", "thyl", "vorn"])),
  },
  goliath: {
    label: "Goliath",
    familyChance: 0,
    male: () => syl(["Aug", "Eg", "Gae", "Ilik", "Kav", "Kev", "Lo", "Man", "Paav", "Tha", "Uth", "Vau", "Keo"],
      ["ak", "an", "o", "ath", "ul", "eth", "ai"]),
    female: () => syl(["Aug", "Ga", "Ila", "Kua", "Na", "Orn", "Tha", "Vau", "Keo", "Lia"], ["ra", "ia", "ea", "thi", "na", "una"]),
    family: null,
    epithetChance: 70,
    epithet: () => syl(["Bear", "Boulder", "Cloud", "Eagle", "Frost", "Peak", "Rock", "Sky", "Storm", "Thunder", "Wind"],
      ["caller", "climber", "fist", "heart", "hunter", "leaper", "runner", "striker", "thrower", "walker", "watcher"])
  },
  monster: {
    label: "Monster (allgemein)",
    familyChance: 0,
    epithetChance: 30,
    male: () => syl(["Gra", "Kru", "Ssa", "Thak", "Vrr", "Zug", "Hrak", "Ksi", "Muk", "Ruk", "Sko", "Ulg", "Yik", "Drog", "Gnar", "Ish"],
      ["ak", "ash", "ek", "ik", "ok", "uk", "grim", "nak", "rak", "ss", "th", "zog", "ul"]),
    female: () => syl(["Gra", "Ksi", "Ssa", "Vey", "Yi", "Zha", "Mra", "Shi", "Thi", "Ulu", "Ree", "Ika"],
      ["ka", "ra", "sha", "ssa", "tha", "na", "ix", "eek", "a"]),
    family: null
  },
  aasimar: {
    label: "Aasimar",
    male: () => syl(["Ari", "Cele", "Gal", "Iri", "Lum", "Ora", "Sera", "Theo", "Zeri", "Ael"], ["el", "iel", "on", "us", "ian", "ath"]),
    female: () => syl(["Ari", "Cele", "Iri", "Lum", "Ora", "Sera", "Zeri", "Ael", "Ama"], ["a", "ia", "ine", "ielle", "wyn", "ara"]),
    family: (ctx) => NAME_CULTURES.human.family(ctx)
  }
};

/** Monstervölker: welche eingebauten Namen sie nutzen (Rest: Profil-Namensliste bzw. Monster-Silben) */
export const PROFILE_NAME_BASE = {
  werewolf: "human", wererat: "human", werebear: "human", wereboar: "human", weretiger: "human", doppelganger: "human",
  "vampire-spawn": "human", drow: "drow", drider: "drow", duergar: "dwarf", azer: "dwarf", "gnome-deep": "gnome"
};
/** Standard-Häufigkeiten für Monstervölker */
export const PROFILE_DEFAULTS = { familyChance: 0, epithetChance: 30 };

/** Volk (Identifier aus dem Kompendium) → Kultur */
export function cultureFor(identifier) {
  const id = String(identifier ?? "").toLowerCase();
  if (!id) return "human";
  if (id.includes("drow")) return "drow";
  for (const k of Object.keys(NAME_CULTURES)) if (id.includes(k)) return k;
  if (id.includes("half-elf")) return "elf";
  if (id.includes("orc") || id.includes("goblin")) return "orc";
  return "human";
}

/** Typische Familiennamen für Berufe (nur Menschen, gelegentlich) */
const TRADE_NAMES = {
  blacksmith: "Smith", armorer: "Smith", baker: "Baker", miller: "Miller", weaver: "Weaver", fisher: "Fisher",
  wheelwright: "Wright", tailor: "Taylor", clothier: "Taylor", carpenter: "Carpenter", cook: "Cook", farmer: "Farmer",
  hunter: "Hunter", shepherd: "Shepherd", tanner: "Tanner", ropemaker: "Roper", shopkeeper: "Chapman", merchant: "Mercer",
  cooper: "Cooper", potter: "Potter", butcher: "Butcher", brewer: "Brewer", mason: "Mason", stonecutter: "Mason",
  coachman: "Carter", innkeeper: "Inman", barkeep: "Inman", sexton: "Sexton", dyer: "Dyer", cobbler: "Cobbler",
  glassblower: "Glazier", locksmith: "Lockyer", bowyer: "Bowyer", forester: "Forester", vintner: "Vintner", herald: "Herald",
  "night-watchman": "Ward", "town-guard": "Ward", furrier: "Skinner", leatherworker: "Saddler", candlemaker: "Chandler",
  archer: "Archer", fletcher: "Fletcher", thatcher: "Thatcher", "ship-chandler": "Chandler", sailor: "Seaman", tinker: "Tinker"
};

/**
 * Eingefügten Text in Namen zerlegen: versteht Zeilen, Kommas, Semikolons,
 * entfernt Würfelbereiche ("01–02"), Überschriften ("d100", "Name", "Male Names:")
 * und Übersetzungen in Klammern ("Amakiir (Gemflower)").
 */
export function parseNameList(raw) {
  const SKIP = /^(d100|d20|names?|female|male|clan|family|child|adult|nicknames?|surnames?|tribe names|virtue|dragonborn|dwarf|elf|gnome|halfling|half-orc|tiefling|human|orc|weiblich|männlich|familie|vorname|nachname)$/i;
  const out = [];
  for (let line of String(raw ?? "").split(/\n+/)) {
    line = line.replace(/\([^)]*\)/g, " ");                           // "(Gemflower)", "(male)"
    line = line.replace(/^[^:]{0,40}:/, " ");                          // "Male Names:", "Clan Names:"
    line = line.replace(/\b\d+\s*[–—-]\s*\d+\b|\b\d+\b/g, ",");        // Würfelbereiche trennen Spalten
    for (let t of line.split(/[,;\t]+/)) {
      t = t.replace(/^["'„“”«»]+|["'„“”«»]+$/g, "").replace(/\s+/g, " ").trim();
      if (!t || !/\p{L}/u.test(t) || t.split(" ").every(w => SKIP.test(w))) continue;
      if (t.length > 32) continue;                                      // Fließtext
      if (t === t.toUpperCase() && t.length > 3) continue;              // Überschriften in Großbuchstaben
      out.push(t);
    }
  }
  return [...new Set(out)];
}

function customList(culture, part) {
  try {
    const lists = game.settings.get(MODULE_ID, "nameLists") ?? {};
    return parseNameList(lists?.[culture]?.[part] ?? "");
  } catch (e) { return []; }
}

/**
 * Namen würfeln.
 * @param {object} o  { species: Identifier, gender: "m"|"f"|"random", template: Template-ID, profileNames: [] }
 */
/** Allgemeine Beinamen (englisch) */
function genericEpithet() {
  const r = Math.random();
  if (r < 0.4) return `the ${cap(pick(["Bear", "Wolf", "Giant", "Troll", "Orc", "Goblin", "Dragon", "Boar", "Ogre", "Wyrm", "Ghoul", "Serpent"]))}${pick(["killer", "slayer", "bane", "hunter", "breaker"])}`;
  if (r < 0.8) return `the ${pick(["Bold", "Red", "Old", "Quiet", "Unlucky", "Wise", "Lame", "Tall", "Short", "Fair", "Grim", "Lucky",
    "Younger", "Elder", "Brave", "Sly", "Stout", "Silent", "Merry", "Wanderer", "Hammer", "Fox", "Crow", "Hound"])}`;
  return cap(pick(["Iron", "Stone", "Swift", "Silver", "Black", "Long", "Quick", "Strong", "Bright", "Grey", "Red", "One"]))
    + pick(["hand", "foot", "beard", "eye", "arm", "tongue", "shanks", "brow", "heart", "fist"]);
}

/** Standard-Format: Teile in [ ] entfallen, wenn ihr Platzhalter leer ist */
export const DEFAULT_NAME_FORMAT = '{given}[ "{epithet}"][ {family}][ {clanWord} {clan}]';

export function formatName(fmt, parts) {
  const fill = str => str.replace(/\{(\w+)\}/g, (_, k) => k === "clanWord" ? (parts.clanWord || "vom Clan") : (parts[k] ?? ""));
  const out = String(fmt || DEFAULT_NAME_FORMAT).replace(/\[([^\]]*)\]/g, (_, grp) => {
    const keys = [...grp.matchAll(/\{(\w+)\}/g)].map(m => m[1]).filter(k => k !== "clanWord");
    return keys.every(k => parts[k]) ? fill(grp) : "";
  });
  return fill(out).replace(/\s+/g, " ").trim();
}

function chance(culture, part, fallback) {
  try {
    const v = game.settings.get(MODULE_ID, "nameLists")?.[culture]?.[`${part}Chance`];
    if (v !== undefined && v !== null && v !== "") return Number(v);
  } catch (e) { /* ignorieren */ }
  return fallback;
}

/**
 * Namen würfeln.
 * @returns {{ full: string, short: string, parts: object }}
 */
export function generateName({ species, gender = "random", template = null, profileNames = null, profileId = null } = {}) {
  // Monstervolk: eigene Listen unter "profile:<id>", Generator der Basiskultur (Standard: Monster-Silben)
  const base = profileId ? (PROFILE_NAME_BASE[profileId] ?? "monster") : cultureFor(species);
  const key = profileId ? `profile:${profileId}` : base;
  const c = profileId ? { ...NAME_CULTURES[base], ...PROFILE_DEFAULTS, ...(PROFILE_NAME_BASE[profileId] ? { familyChance: NAME_CULTURES[base].familyChance } : {}) } : NAME_CULTURES[base];
  const g = gender === "m" || gender === "f" ? gender : (Math.random() < 0.5 ? "m" : "f");
  const parts = { given: "", epithet: "", family: "", clan: "" };

  const listGiven = customList(key, g === "m" ? "male" : "female");
  if (profileNames?.length && !listGiven.length) parts.given = pick(profileNames);
  else if (listGiven.length) parts.given = pick(listGiven);
  else if (base === "tiefling" && Math.random() < 0.3) parts.given = c.virtue();
  else parts.given = g === "m" ? c.male() : c.female();

  const listFamily = customList(key, "family");
  const familyDefault = c.family === null && !listFamily.length ? 0 : 100;
  if ((listFamily.length || c.family) && Math.random() * 100 < chance(key, "family", c.familyChance ?? familyDefault))
    parts.family = listFamily.length ? pick(listFamily) : c.family({ trade: TRADE_NAMES[template] });

  const listEpithet = customList(key, "epithet");
  if (Math.random() * 100 < chance(key, "epithet", c.epithetChance ?? 20))
    parts.epithet = listEpithet.length ? pick(listEpithet) : (c.epithet ? c.epithet() : genericEpithet());

  const listClan = customList(key, "clan");
  const clanDefault = c.clanChance ?? (listClan.length ? 50 : 0);
  if ((listClan.length || c.clan) && Math.random() * 100 < chance(key, "clan", clanDefault))
    parts.clan = listClan.length ? pick(listClan) : c.clan();

  let clanWord = c.clanWord ?? "vom Clan";
  try { clanWord = game.settings.get(MODULE_ID, "nameLists")?.[key]?.clanWord || clanWord; } catch (e) { /* Standard */ }
  parts.clanWord = clanWord;
  let fmt = DEFAULT_NAME_FORMAT;
  try { fmt = game.settings.get(MODULE_ID, "nameFormat") || DEFAULT_NAME_FORMAT; } catch (e) { /* Standard */ }
  return { full: formatName(fmt, parts), short: [parts.given, parts.family].filter(Boolean).join(" "), parts };
}
