/**
 * Bildordner für Token und Portraits.
 * Konfiguration (Welt-Einstellung "artConfig"):
 *   { base, ring, source, species: { [key]: { token, portrait } } }
 * key = Volk-Identifier (z. B. "dwarf") oder "profile:<id>" für Monstervölker.
 *
 * Geschlecht: Unterordner m/f/male/female/männlich/weiblich … oder Hinweise im Dateinamen.
 */
const MODULE_ID = "impcraft-nscgenerator";
const IMG_EXT = /\.(webp|png|jpe?g|gif|svg|avif|webm)$/i;
const M_DIR = /^(m|male|males|man|men|mann|maenner|männer|männlich|maennlich|masculine)$/i;
const F_DIR = /^(f|w|female|females|woman|women|frau|frauen|weiblich|feminine)$/i;
const SKIP_DIR = /^(portraits?|token|tokens|_?thumbs?|\.)/i;
const M_FILE = /(^|[_\-\s.(])(m|male|man|mann|männlich|maennlich)([_\-\s.)\d]|$)/i;
const F_FILE = /(^|[_\-\s.(])(f|w|female|woman|frau|weiblich)([_\-\s.)\d]|$)/i;

const cache = new Map();

export function artConfig() {
  try { return foundry.utils.mergeObject({ base: "", ring: false, source: "data", species: {} }, game.settings.get(MODULE_ID, "artConfig") ?? {}, { inplace: false }); }
  catch (e) { return { base: "", ring: false, source: "data", species: {} }; }
}

function FP() { return foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker; }

async function browse(path, source) {
  const key = `${source}:${path}`;
  if (cache.has(key)) return cache.get(key);
  const p = (async () => {
    try { return await FP().browse(source, path); }
    catch (e) { console.warn("NSC-Generator | Ordner nicht lesbar", path, e?.message); return { files: [], dirs: [] }; }
  })();
  cache.set(key, p);
  return p;
}

export function clearArtCache() { cache.clear(); }

const baseName = f => decodeURIComponent(String(f).split("/").pop()).replace(/\.[^.]+$/, "").toLowerCase();
const dirName = d => decodeURIComponent(String(d).replace(/\/$/, "").split("/").pop());

/** Alle Bilder eines Ordners nach Geschlecht sortiert (2 Ebenen tief) */
export async function scanFolder(path, source = artConfig().source) {
  const out = { m: [], f: [], n: [] };
  if (!path) return out;
  const walk = async (dir, forced, depth) => {
    const res = await browse(dir, source);
    for (const file of res.files ?? []) {
      if (!IMG_EXT.test(file)) continue;
      const name = baseName(file);
      const g = forced ?? (F_FILE.test(name) ? "f" : M_FILE.test(name) ? "m" : "n");
      out[g].push(file);
    }
    if (depth >= 2) return;
    for (const sub of res.dirs ?? []) {
      const n = dirName(sub);
      if (SKIP_DIR.test(n)) continue;
      const g = M_DIR.test(n) ? "m" : F_DIR.test(n) ? "f" : forced;
      await walk(sub, g, depth + 1);
    }
  };
  await walk(path, null, 0);
  return out;
}

/** Unterordner (Namen → Pfad) eines Basisordners */
export async function listSubfolders(path, source = artConfig().source) {
  if (!path) return [];
  const res = await browse(path, source);
  return (res.dirs ?? []).map(d => ({ name: dirName(d), path: d }));
}

/**
 * Token und Portrait für ein Volk würfeln.
 * @returns {Promise<{token: string|null, portrait: string|null}>}
 */
export async function pickArt(key, gender, exclude = new Set()) {
  const cfg = artConfig();
  const entry = cfg.species?.[key];
  if (!entry?.token && !entry?.portrait) return { token: null, portrait: null };
  const choose = (pool) => {
    const g = gender === "f" ? "f" : "m";
    let list = [...pool[g], ...pool.n];
    if (!list.length) list = [...pool.m, ...pool.f, ...pool.n];
    const fresh = list.filter(f => !exclude.has(f));
    const from = fresh.length ? fresh : list;
    return from.length ? from[Math.floor(Math.random() * from.length)] : null;
  };
  const tokens = entry.token ? await scanFolder(entry.token, cfg.source) : null;
  const portraits = entry.portrait ? await scanFolder(entry.portrait, cfg.source) : null;
  let token = tokens ? choose(tokens) : null;
  let portrait = null;
  if (portraits) {
    // gleicher Dateiname wie das Token bevorzugt
    const all = [...portraits.m, ...portraits.f, ...portraits.n];
    portrait = (token && all.find(p => baseName(p) === baseName(token))) || choose(portraits);
    if (!token && tokens === null) token = null;
  }
  return { token, portrait };
}

/** Ordner-/Bildauswahl öffnen */
export function browseFor(type, current, callback) {
  const Cls = FP();
  const fp = new Cls({ type, current: current || "", callback });
  return fp.render?.(true) ?? fp.browse?.();
}

/** Einfache Zuordnung Ordnername → Volk (englisch + deutsch) */
const ALIASES = {
  human: ["human", "humans", "mensch", "menschen"], dwarf: ["dwarf", "dwarves", "dwarfs", "zwerg", "zwerge"],
  elf: ["elf", "elves", "elfen"], halfling: ["halfling", "halflings", "halbling", "halblinge"],
  gnome: ["gnome", "gnomes", "gnom", "gnome-de"], orc: ["orc", "orcs", "ork", "orks", "halforc", "half-orc"],
  tiefling: ["tiefling", "tieflings"], dragonborn: ["dragonborn", "drachenblütige", "drachenbluetige", "drachengeborene"],
  goliath: ["goliath", "goliaths"], aasimar: ["aasimar"]
};
const norm = v => String(v ?? "").toLowerCase().replace(/[^a-z0-9äöüß]/g, "");

export function matchFolder(folderName, candidates) {
  const n = norm(folderName);
  for (const c of candidates) {
    const names = [c.key, c.name, c.id, ...(ALIASES[c.key] ?? []), ...(c.aliases ?? [])].filter(Boolean).map(norm);
    if (names.some(x => x && (x === n || n === `${x}s` || x === `${n}s`))) return c.key;
  }
  return null;
}
