/**
 * Lädt und indiziert die relevanten Items aus den Kompendien.
 * - respektiert (optional) die dnd5e-Quellenauswahl
 * - filtert 2014-Inhalte (optional)
 * - entfernt Doppelte über type+identifier (Premium-Buch schlägt SRD)
 */
const MODULE_ID = "impcraft-nscgenerator";
const TYPES = new Set(["race", "background", "class", "subclass", "spell", "feat",
  "weapon", "equipment", "consumable", "tool", "loot", "container"]);

const PACKAGE_BADGES = {
  "dnd-players-handbook": "PHB 2024",
  "dnd-dungeon-masters-guide": "DMG 2024",
  "dnd-monster-manual": "MM 2025",
  "dnd-heroes-faerun": "Heroes of Faerûn",
  "dnd-forge-artificer": "Forge of the Artificer",
  "dnd-tashas-cauldron": "Tasha's",
  "dnd-arcana-unleashed": "Arcana Unleashed",
  dnd5e: "SRD",
  world: "Homebrew"
};

/** Effekt-/Asset-Pakete ohne echte Kreaturen */
const MONSTER_SKIP_PACKAGES = new Set(["jb2a_patreon", "JB2A_DnD5e", "boss-loot-assets-premium", "boss-loot-assets-free"]);
/** Rangfolge bei gleichnamigen Monstern: Homebrew > MM 2025 > andere Bücher > SRD > Tasha's (alte Werte) */
function monsterRank(pkg) {
  if (pkg === "world") return 5;
  if (pkg === "dnd-monster-manual") return 4;
  if (pkg === "dnd-tashas-cauldron") return 1;
  if (pkg === "dnd5e") return 2;
  return 3;
}

export class DataStore {
  static #promise = null;
  static byUuid = new Map();
  static byType = {};
  static usedPacks = [];

  static monsters = [];
  static reset() { this.#promise = null; this._itemIndex = null; this.monsters = []; }

  static load() {
    this.#promise ??= this.#load();
    return this.#promise;
  }

  static #isPackEnabled(pack) {
    if (!game.settings.get(MODULE_ID, "useSystemSources")) return true;
    try {
      const cfg = game.settings.get("dnd5e", "packSourceConfiguration");
      if (cfg && typeof cfg === "object" && pack.collection in cfg) return cfg[pack.collection] !== false;
    } catch (e) { /* Einstellung nicht vorhanden → alles verwenden */ }
    return true;
  }

  static async #load() {
    const include2014 = game.settings.get(MODULE_ID, "include2014");
    const fields = ["system.identifier", "system.source", "system.type", "system.primaryAbility",
      "system.classIdentifier", "system.level", "system.school", "system.prerequisites",
      "system.rarity", "system.armor.value", "system.price"];
    const map = new Map(); // key type:identifier -> entry
    this.byUuid = new Map();
    this.usedPacks = [];

    for (const pack of game.packs) {
      if (pack.documentName !== "Item") continue;
      if (!this.#isPackEnabled(pack)) continue;
      let index;
      try { index = await pack.getIndex({ fields }); } catch (e) { console.warn("NSC-Generator | Index-Fehler", pack.collection, e); continue; }
      let used = 0;
      for (const e of index) {
        if (!TYPES.has(e.type)) continue;
        const rules = e.system?.source?.rules;
        if (rules === "2014" && !include2014) continue;
        const identifier = e.system?.identifier || e.name.slugify({ strict: true });
        const packageName = pack.metadata.packageName ?? pack.metadata.package;
        const entry = {
          uuid: e.uuid ?? `Compendium.${pack.collection}.Item.${e._id}`,
          name: e.name,
          img: e.img || "icons/svg/item-bag.svg",
          type: e.type,
          subtype: e.system?.type?.value ?? "",
          featSubtype: e.system?.type?.subtype ?? "",
          identifier,
          classIdentifier: e.system?.classIdentifier ?? "",
          level: e.system?.level ?? null,
          prereqLevel: Number(e.system?.prerequisites?.level) || 0,
          repeatable: !!e.system?.prerequisites?.repeatable,
          rarity: e.system?.rarity ?? "",
          school: e.system?.school ?? "",
          baseItem: e.system?.type?.baseItem ?? "",
          armorValue: e.system?.armor?.value ?? null,
          price: e.system?.price ?? null,
          pack: pack.collection,
          packageName,
          badge: PACKAGE_BADGES[packageName] || e.system?.source?.book || pack.metadata.label,
          primaryAbility: e.system?.primaryAbility ?? null
        };
        const key = `${e.type}:${identifier}`;
        const existing = map.get(key);
        if (!existing || (existing.packageName === "dnd5e" && packageName !== "dnd5e")) {
          map.set(key, entry);
          used++;
        }
      }
      if (used) this.usedPacks.push(pack.collection);
    }

    await this.#loadMonsters(include2014);

    this.byType = {};
    this._itemIndex = null;
    for (const entry of map.values()) {
      (this.byType[entry.type] ??= []).push(entry);
      this.byUuid.set(entry.uuid, entry);
    }
    for (const list of Object.values(this.byType)) list.sort((a, b) => a.name.localeCompare(b.name, "de"));
    console.log("NSC-Generator | Kompendien geladen", this.usedPacks,
      Object.fromEntries(Object.entries(this.byType).map(([k, v]) => [k, v.length])));
    return this;
  }

  /** NPC-Actors (Monster) aus allen Actor-Kompendien */
  static async #loadMonsters(include2014) {
    const fields = ["system.details.cr", "system.details.type", "system.traits.size", "system.source",
      "system.attributes.hp.formula", "system.attributes.hp.max"];
    const map = new Map();
    for (const pack of game.packs) {
      if (pack.documentName !== "Actor") continue;
      if (!this.#isPackEnabled(pack)) continue;
      let index;
      try { index = await pack.getIndex({ fields }); } catch (e) { console.warn("NSC-Generator | Index-Fehler", pack.collection, e); continue; }
      const packageName = pack.metadata.packageName ?? pack.metadata.package;
      let used = 0;
      if (MONSTER_SKIP_PACKAGES.has(packageName)) continue;
      for (const e of index) {
        if (e.type !== "npc") continue;
        if (e.system?.source?.rules === "2014" && !include2014) continue;
        const t = e.system?.details?.type ?? {};
        // keine Beschwörungen, Fallen, Effekte: brauchen einen echten Kreaturentyp und HG
        const crRaw = e.system?.details?.cr;
        if (!t.value || t.value === "custom" || crRaw === null || crRaw === undefined || crRaw === "") continue;
        if (/\btemplate$/i.test(e.name)) continue;
        const cr = Number(e.system?.details?.cr ?? 0) || 0;
        const entry = {
          uuid: e.uuid ?? `Compendium.${pack.collection}.Actor.${e._id}`,
          name: e.name, img: e.img || "icons/svg/mystery-man.svg", type: "monster",
          identifier: e.name.slugify({ strict: true }),
          cr, creatureType: t.value ?? "", subtypeLabel: t.subtype ?? "",
          size: e.system?.traits?.size ?? "med",
          hpFormula: e.system?.attributes?.hp?.formula ?? "", hpMax: Number(e.system?.attributes?.hp?.max) || 0,
          pack: pack.collection, packageName,
          badge: PACKAGE_BADGES[packageName] || e.system?.source?.book || pack.metadata.label
        };
        const key = entry.identifier;
        const ex = map.get(key);
        if (!ex || monsterRank(packageName) > monsterRank(ex.packageName)) { map.set(key, entry); used++; }
      }
      if (used) this.usedPacks.push(pack.collection);
    }
    this.monsters = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "de"));
    for (const m of this.monsters) this.byUuid.set(m.uuid, m);
  }

  /** Monster für ein Volks-Profil finden: erst exakte Namen, dann „beginnt mit“ (niedrigster HG) */
  static findMonster(profile, hidden = new Set()) {
    const norm = v => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const list = this.monsters.filter(m => !hidden.has(m.badge));
    for (const n of profile.monster ?? []) {
      const hit = list.find(m => norm(m.name) === norm(n));
      if (hit) return hit;
    }
    const kw = String(profile.match ?? "").toLowerCase();
    if (!kw) return null;
    const cands = list.filter(m => {
      const l = m.name.toLowerCase();
      return l.startsWith(kw) && (l.length === kw.length || /[\s,(]/.test(l[kw.length]));
    });
    return cands.sort((a, b) => a.cr - b.cr)[0] ?? null;
  }

  static list(type) { return type === "monster" ? this.monsters : (this.byType[type] ?? []); }
  static get(uuid) { return uuid ? this.byUuid.get(uuid) : null; }
  /** Item per Identifier oder (englischem) Namen finden – für Vorlagen. Alternativen mit "|" */
  static findItem(token, types = ["weapon", "equipment", "consumable", "tool", "loot", "container"], hidden = new Set()) {
    const norm = v => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!this._itemIndex) {
      this._itemIndex = new Map();
      for (const t of ["weapon", "equipment", "consumable", "tool", "loot", "container"]) {
        for (const e of this.list(t)) {
          for (const k of [norm(e.identifier), norm(e.name)]) {
            if (!k) continue;
            const arr = this._itemIndex.get(k) ?? [];
            arr.push(e);
            this._itemIndex.set(k, arr);
          }
        }
      }
    }
    for (const alt of String(token).split("|")) {
      const hits = (this._itemIndex.get(norm(alt)) ?? []).filter(e => types.includes(e.type));
      const best = hits.find(e => !e.rarity && !hidden.has(e.badge)) ?? hits.find(e => !e.rarity) ?? hits[0];
      if (best) return best;
    }
    return null;
  }

  static byIdentifier(type, identifiers, hidden = new Set()) {
    const ids = new Set((identifiers ?? []).map(String));
    return this.list(type).filter(e => ids.has(e.identifier) && !hidden.has(e.badge));
  }

  static subclassesFor(classIdentifier) {
    return this.list("subclass").filter(s => s.classIdentifier === classIdentifier);
  }
}
