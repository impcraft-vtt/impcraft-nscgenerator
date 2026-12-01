import { T } from "./i18n.js";
/**
 * Merkmals-Bibliothek: alle Monster-Merkmale (Talente/Eigenschaften und natürliche Angriffe)
 * aus den Actor-Kompendien, ohne Doppelte. Wird einmalig geladen und zwischengespeichert.
 */
const SKIP_PACKAGES = new Set(["jb2a_patreon", "JB2A_DnD5e", "boss-loot-assets-premium", "boss-loot-assets-free"]);
const SKIP_NAMES = /^(multiattack|spellcasting|innate spellcasting|legendary (actions?|resistance)|lair actions?)\b/i;
const ACT_LABEL = { action: "Aktion", bonus: "Bonusaktion", reaction: "Reaktion", special: "Spezial", turnStart: "Zugbeginn", turnEnd: "Zugende", legendary: "Legendär" };
const rank = pkg => pkg === "world" ? 5 : pkg === "dnd-monster-manual" ? 4 : pkg === "dnd-tashas-cauldron" ? 1 : pkg === "dnd5e" ? 2 : 3;
const norm = v => String(v ?? "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

let library = null;
let loading = null;

export function featureLibrary() { return library; }

export async function loadFeatureLibrary({ include2014 = false, onProgress } = {}) {
  if (library) return library;
  if (loading) return loading;
  loading = (async () => {
    const map = new Map();
    const packs = game.packs.filter(p => p.documentName === "Actor" && !SKIP_PACKAGES.has(p.metadata.packageName ?? p.metadata.package));
    let i = 0;
    for (const pack of packs) {
      i++;
      onProgress?.(i, packs.length, pack.metadata.label);
      const pkg = pack.metadata.packageName ?? pack.metadata.package;
      let entries;
      try {
        const idx = await pack.getIndex({ fields: ["items", "system.source.rules", "system.details.cr"] });
        entries = [...idx];
        // Falls der Index keine eingebetteten Items liefert: Dokumente laden
        if (entries.length && entries.every(e => !Array.isArray(e.items))) {
          entries = (await pack.getDocuments()).map(d => ({ ...d.toObject(), uuid: d.uuid }));
        }
      } catch (e) { console.warn("NSC-Generator | Merkmale nicht lesbar", pack.collection, e); continue; }
      for (const a of entries) {
        if (a.type !== "npc" || !Array.isArray(a.items)) continue;
        if (a.system?.source?.rules === "2014" && !include2014) continue;
        if (a.system?.details?.cr === null || a.system?.details?.cr === undefined || a.system?.details?.cr === "") continue;
        const actorUuid = a.uuid ?? `Compendium.${pack.collection}.Actor.${a._id}`;
        for (const it of a.items) {
          const natural = it.type === "weapon" && it.system?.type?.value === "natural";
          if (it.type !== "feat" && !natural) continue;
          if (SKIP_NAMES.test(it.name)) continue;
          const key = norm(it.name);
          if (!key) continue;
          const acts = Object.values(it.system?.activities ?? {});
          const act = acts[0]?.activation?.type ?? "";
          const prev = map.get(key);
          const entry = prev ?? {
            key, name: it.name.replace(/\s*\(.*?\)\s*/g, " ").trim(), img: it.img, monsters: [], rank: -1,
            passive: !acts.length, natural, activation: T(acts.length ? (ACT_LABEL[act] ?? (natural ? "Angriff" : "aktiv")) : "passiv")
          };
          if (!entry.monsters.includes(a.name)) entry.monsters.push(a.name);
          if (rank(pkg) > entry.rank) {
            Object.assign(entry, { rank: rank(pkg), img: it.img, data: it, monster: a.name, uuid: `${actorUuid}.Item.${it._id}`,
              passive: !acts.length, activation: T(acts.length ? (ACT_LABEL[act] ?? (natural ? "Angriff" : "aktiv")) : "passiv") });
          }
          map.set(key, entry);
        }
      }
    }
    library = [...map.values()].filter(e => e.data).sort((a, b) => a.name.localeCompare(b.name, "en"));
    return library;
  })();
  return loading;
}

export function getFeature(key) { return library?.find(f => f.key === key) ?? null; }

/**
 * Monster-Merkmal an den NSC anpassen:
 *  – fest eingetragener Monstername im Text → [[lookup @name lowercase]]
 *  – fester Rettungswurf-SG → berechnet aus passendem Attribut (8 + Mod + Übung)
 */
export function adaptMonsterItem(data, monsterName, abilities = {}) {
  const d = foundry.utils.deepClone(data);
  d._id = foundry.utils.randomID();
  const desc = d.system?.description?.value;
  if (desc && monsterName) {
    const names = [...new Set([monsterName, monsterName.split(/\s+/).pop()])]
      .filter(n => n && n.length > 2).sort((a, b) => b.length - a.length);
    let html = desc;
    for (const n of names) {
      const esc = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      html = html.replace(new RegExp(`\\b(the) ${esc}\\b`, "gi"), (m, the) => `${the} [[lookup @name lowercase]]`);
    }
    foundry.utils.setProperty(d, "system.description.value", html);
  }
  const best = ["con", "int", "wis", "cha"].sort((a, b) => (abilities[b]?.value ?? 10) - (abilities[a]?.value ?? 10))[0];
  for (const act of Object.values(d.system?.activities ?? {})) {
    const dc = act.save?.dc;
    if (dc && !dc.calculation && /^\s*\d+\s*$/.test(String(dc.formula ?? ""))) {
      const ref = (act.damage?.parts ?? []).map(p => /@abilities\.(\w+)\.mod/.exec(String(p.bonus ?? ""))?.[1]).find(Boolean);
      dc.calculation = ref ?? best;
      dc.formula = "";
    }
  }
  return d;
}
