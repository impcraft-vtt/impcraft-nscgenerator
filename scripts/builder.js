import { T } from "./i18n.js";
/**
 * Baut einen NPC komplett im Speicher und wendet die Advancements von
 * Volk, Hintergrund und Klasse an. Offene Wahlen werden als "specs"
 * zurückgegeben; bereits getroffene Wahlen (state.choices) werden angewendet.
 */
import { DataStore } from "./data.js";
import { SPECIES_PROFILES } from "./species-profiles.js";
import { artConfig } from "./images.js";
import { loadFeatureLibrary, getFeature, adaptMonsterItem } from "./features.js";

const normName = v => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const ACTIVATION_LABELS = { action: "Aktion", bonus: "Bonusaktion", reaction: "Reaktion", legendary: "Legendär", lair: "Hort", special: "Spezial" };

/** Merkmale eines Monsters als Wahl: Basis = alles behalten, Volk = nur Volksmerkmale vorausgewählt */
function monsterFeatureSpec(mdata, monsterUuid, mode, profile, state) {
  const keepN = new Set((profile?.keep ?? []).map(normName));
  const dropN = new Set((profile?.drop ?? []).map(normName));
  const options = [], defaults = [];
  for (const it of mdata.items ?? []) {
    const n = normName(it.name);
    const isNatural = it.type === "weapon" && it.system?.type?.value === "natural";
    if (mode === "species") {
      if (!["feat", "weapon"].includes(it.type)) continue;          // keine Zauber/Ausrüstung als Volksmerkmal
      if (it.type === "weapon" && !isNatural && ![...keepN].some(k => k && n.startsWith(k))) continue;
    }
    const acts = Object.values(it.system?.activities ?? {});
    const passive = !acts.length;
    const actType = acts[0]?.activation?.type;
    // Präfix-Vergleich: "Bite (Wolf or Hybrid Form Only)" passt zu "Bite"
    const inList = set => [...set].some(k => k && n.startsWith(k));
    let on;
    if (mode === "base") on = true;
    else if (inList(dropN)) on = false;
    else if (inList(keepN)) on = true;
    else if (isNatural) on = !profile;
    else on = passive && !/spellcasting|multiattack|legendary|lair/i.test(it.name);
    const tag = T(passive ? "passiv" : (ACTIVATION_LABELS[actType] ?? (it.type === "weapon" ? "Angriff" : "aktiv")));
    options.push({ value: it._id, label: `${it.name} (${tag})`, img: it.img, isItem: true, info: `${monsterUuid}.Item.${it._id}` });
    if (on) defaults.push(it._id);
  }
  const key = `monster:${monsterUuid}:${mode}`;
  const valid = new Set(options.map(o => o.value));
  const selected = state.choices?.[key] ? state.choices[key].filter(v => valid.has(v)) : defaults;
  return {
    key, kind: "item", optional: true, count: options.length, options, selected,
    title: T(mode === "base" ? "Monster-Merkmale & Aktionen" : "Volksmerkmale vom Monster"),
    source: mdata.name, sourceImg: mdata.img,
    note: T(mode === "base" ? "Alles ist übernommen – abwählen, was dein NSC nicht haben soll."
      : "Vorausgewählt sind die Volksmerkmale. Aktionen und Kampf-Merkmale bei Bedarf dazunehmen.")
  };
}


/** Token-/Portraitbild und Token-Größe setzen */
function applyArt(temp, state) {
  const upd = {};
  const size = temp.system?.traits?.size;
  const t = CONFIG.DND5E.actorSizes?.[size]?.token ?? CONFIG.DND5E.actorSizes?.[size]?.dynamicTokenScale;
  if (t && !(state.monster && state.monsterMode === "base")) { upd["prototypeToken.width"] = Math.max(0.5, t); upd["prototypeToken.height"] = Math.max(0.5, t); }
  if (state.tokenImg) {
    upd["prototypeToken.texture.src"] = state.tokenImg;
    upd["prototypeToken.ring.enabled"] = !!artConfig().ring;
  }
  if (state.portraitImg || state.tokenImg) upd.img = state.portraitImg || state.tokenImg;
  // Biografie: Beruf, Fraktion, Gottheit
  const esc = v => String(v ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
  const rows = [];
  if (state.templateLabel) rows.push([T("Beruf"), state.templateLabel]);
  if (state.factionLabel) rows.push([T("Fraktion"), state.factionLabel]);
  if (state.deity) rows.push([T("Gottheit"), state.deityArea ? `${state.deity} (${state.deityArea})` : state.deity]);
  const sub = temp.items.find(i => i.type === "subclass");
  if (state.deity && sub) rows.push([T("Domäne"), sub.name]);
  if (state.shop?.enabled && state.shop.name) rows.push([T("Laden"), state.shop.name]);
  if (rows.length) {
    const html = rows.map(([k, v]) => `<p><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join("");
    const old = temp._source.system?.details?.biography?.value ?? "";
    upd["system.details.biography.value"] = html + old;
  }
  if (!foundry.utils.isEmpty(upd)) { temp.updateSource(upd); temp.reset(); }
}

export function profileById(id) { return SPECIES_PROFILES.find(p => p.id === id) ?? null; }

const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
const DEFAULT_PRIORITY = ["con", "dex", "wis", "cha", "str", "int"];

export function parseCR(value) {
  if (typeof value === "number") return value;
  const s = String(value ?? "").trim();
  if (s.includes("/")) { const [a, b] = s.split("/").map(Number); return b ? a / b : 0; }
  const n = Number(s);
  return Number.isFinite(n) ? n : 1;
}

/** Faustregel: HG eines NSC mit Klassenstufen ≈ 2/3 der Stufe (Stufe 1 → 1/2) */
export function suggestCR(level) {
  const l = Math.clamp(Number(level) || 1, 1, 20);
  return l <= 1 ? 0.5 : Math.max(1, Math.round(l * 0.65));
}

export function formatCR(cr) {
  return ({ 0.125: "1/8", 0.25: "1/4", 0.5: "1/2" })[cr] ?? String(cr);
}

export function sample(array, count) {
  const copy = [...array];
  const out = [];
  while (copy.length && out.length < count) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  return out;
}

export function abilityPriority(classEntry) {
  const primary = Array.from(classEntry?.primaryAbility?.value ?? []);
  return [...new Set([...primary, ...DEFAULT_PRIORITY])];
}

function sourceOf(item) {
  return item._stats?.compendiumSource ?? item.flags?.dnd5e?.sourceId ?? item.name;
}

/** Verweis (UUID) auf Regeltext/Item zu einem Trait-Schlüssel, falls vorhanden */
export function traitInfoUuid(key) {
  const parts = String(key).split(":");
  const type = parts[0];
  const id = parts.at(-1);
  const C = CONFIG.DND5E;
  const asUuid = v => (typeof v === "string" && v.includes(".")) ? v : (v?.reference ?? v?.id ?? null);
  try {
    switch (type) {
      case "skills": return asUuid(C.skills?.[id]?.reference);
      case "saves": return asUuid(C.abilities?.[id]?.reference);
      case "tool": return asUuid(C.tools?.[id]?.id ?? C.toolIds?.[id]);
      case "weapon": return asUuid(C.weaponIds?.[id]) ?? asUuid(C.weaponProficienciesMap?.[id]);
      case "armor": return asUuid(C.armorIds?.[id]) ?? asUuid(C.shieldIds?.[id]);
      case "dr": case "di": case "dv": return asUuid(C.damageTypes?.[id]?.reference);
      case "ci": return asUuid(C.conditionTypes?.[id]?.reference);
      default: return null;
    }
  } catch (e) { return null; }
}

/** Blätter (wählbare Optionen) aus dem Trait-Auswahlbaum holen */
function flattenTraitTree(tree, out = []) {
  for (const [key, node] of Object.entries(tree ?? {})) {
    if (node?.children && Object.keys(node.children).length) flattenTraitTree(node.children, out);
    else if (node && node.selectable !== false && !key.endsWith(":ALL")) {
      out.push({ value: key, label: node.label ?? key, info: traitInfoUuid(key) });
    }
  }
  return out;
}

async function itemChoiceOptions(adv, lvl, taken = new Set(), hidden = new Set()) {
  const res = await itemChoiceOptionsRaw(adv, lvl);
  const effLevel = Math.max(Number(lvl) || 0, 1);
  res.options = res.options.filter(o => {
    const e = DataStore.get(o.value);
    if (e?.prereqLevel && e.prereqLevel > effLevel) return false;     // Voraussetzung Stufe
    if (taken.has(o.value) && !e?.repeatable) return false;           // schon auf früherer Stufe gewählt
    if (!res.fromPool && e && hidden.has(e.badge)) return false;      // globaler Quellen-Filter
    return true;
  });
  return res;
}

async function itemChoiceOptionsRaw(adv, lvl) {
  const cfg = adv.configuration ?? {};
  const pool = Array.from(cfg.pool ?? []);
  if (pool.length) {
    const opts = [];
    for (const p of pool) {
      const uuid = p?.uuid ?? p;
      const doc = await fromUuid(uuid);
      opts.push({ value: uuid, label: doc?.name ?? uuid, img: doc?.img, isItem: true, info: uuid, level: doc?.type === "spell" ? doc.system?.level : undefined });
    }
    return { options: opts, fromPool: true, isSpell: opts.length > 0 && opts.every(o => o.level !== undefined) };
  }
  const restriction = cfg.restriction ?? {};
  const type = cfg.type || restriction.type;
  const hasLevel = restriction.level !== undefined && restriction.level !== "" && restriction.level !== null;
  if (type === "spell" || (!type && hasLevel)) {
    const level = restriction.level === "" || restriction.level === undefined ? null : Number(restriction.level);
    const lists = Array.from(restriction.list ?? []);
    let ids = null;
    if (lists.length) {
      ids = new Set();
      for (const l of lists) {
        const [t, id] = String(l).split(":");
        const sl = dnd5e.registry?.spellLists?.forType?.(t, id);
        for (const i of sl?.identifiers ?? []) ids.add(i);
      }
    }
    const opts = DataStore.list("spell")
      .filter(s => (level === null || s.level === level) && (!ids || ids.has(s.identifier)))
      .map(s => ({ value: s.uuid, label: s.name, img: s.img, isItem: true, info: s.uuid, level: s.level }));
    return { options: opts, isSpell: true, note: lists.length ? null : T("Keine Zauberliste hinterlegt – alle Zauber dieses Grades werden angeboten.") };
  }
  if (type === "feat") {
    const opts = DataStore.list("feat")
      .filter(f => (!restriction.type || f.subtype === restriction.type)
        && (!restriction.subtype || f.featSubtype === restriction.subtype))
      .map(f => ({ value: f.uuid, label: f.name, img: f.img, isItem: true, info: f.uuid }));
    return { options: opts };
  }
  return { options: [] };
}

function autoAsiAssignments(actor, adv, priority, useCanImprove = true) {
  const cfg = adv.configuration ?? {};
  let remaining = Number(cfg.points ?? 0);
  const cap = Number(cfg.cap ?? 2) || 2;
  const locked = new Set(cfg.locked ?? []);
  const assignments = {};
  for (const key of priority) {
    if (remaining <= 0) break;
    let allowed = !locked.has(key);
    if (useCanImprove && typeof adv.canImprove === "function") {
      try { const r = adv.canImprove(key); if (typeof r === "boolean") allowed = allowed && r; } catch (e) { /* ignore */ }
    }
    if (!allowed) continue;
    const current = actor.system.abilities[key]?.value ?? 10;
    const give = Math.min(cap, remaining, 20 - current);
    if (give > 0) { assignments[key] = give; remaining -= give; }
  }
  // Fallback, falls canImprove() unerwartet alles blockiert
  if (useCanImprove && foundry.utils.isEmpty(assignments) && Number(cfg.points ?? 0) > 0) {
    return autoAsiAssignments(actor, adv, priority, false);
  }
  return assignments;
}

/**
 * @param {object} state  Zustand der Oberfläche
 * @returns {Promise<{actor: Actor, choices: object[], warnings: string[]}>}
 */
export async function buildNpc(state) {
  await DataStore.load();
  const classEntry = DataStore.get(state.class);
  const bgEntry = DataStore.get(state.background);
  const level = Math.clamp(Number(state.level) || 1, 1, 20);

  // Monster als Basis ("base") oder als Volk ("species")
  const monsterEntry = state.monster ? DataStore.get(state.monster) : null;
  let mdata = null, mode = null;
  if (monsterEntry) {
    const mdoc = await fromUuid(monsterEntry.uuid).catch(() => null);
    if (mdoc) { mdata = mdoc.toObject(); mode = state.monsterMode === "base" ? "base" : "species"; }
  }
  const profile = mode === "species" ? profileById(state.speciesProfile) : null;
  const speciesEntry = mode ? null : DataStore.get(state.species);
  const speciesLabel = mode === "base" ? monsterEntry.name : mode === "species" ? (profile?.label ?? monsterEntry.name) : speciesEntry?.name;
  const roleLabel = state.templateLabel || classEntry?.name;
  const autoName = (mode === "base" && !roleLabel) ? monsterEntry.name
    : [speciesLabel, roleLabel].filter(Boolean).join(" ") || "Neuer NSC";

  const result = { actor: null, choices: [], warnings: [], baseScores: {}, monster: null };
  let featSpec = null;
  if (mdata) {
    featSpec = monsterFeatureSpec(mdata, monsterEntry.uuid, mode, profile, state);
    result.choices.push(featSpec);
    result.monster = { mode, name: monsterEntry.name, cr: monsterEntry.cr, uuid: monsterEntry.uuid, profile: profile?.id ?? null };
  }
  const kept = new Set(featSpec?.selected ?? []);

  let temp;
  if (mode === "base") {
    const d = foundry.utils.deepClone(mdata);
    for (const k of ["_id", "folder", "sort", "ownership"]) delete d[k];
    d.items = (d.items ?? []).filter(i => kept.has(i._id));
    d.name = state.name?.trim() || autoName;
    temp = new Actor.implementation(d);
  } else {
    // Frische Listen für alle Set-Felder: verhindert, dass Werte zwischen
    // Vorschau-Durchläufen über geteilte Standardwerte "kleben" (Sprachen-Bug)
    temp = new Actor.implementation({
      name: state.name?.trim() || autoName,
      type: "npc",
      system: {
        traits: {
          languages: { value: [], custom: "" },
          dr: { value: [], custom: "", bypasses: [] },
          di: { value: [], custom: "", bypasses: [] },
          dv: { value: [], custom: "", bypasses: [] },
          ci: { value: [], custom: "" },
          weaponProf: { value: [], custom: "" },
          armorProf: { value: [], custom: "" }
        }
      }
    });
    if (mdata) temp.updateSource({ img: mdata.img, prototypeToken: { texture: { src: mdata.prototypeToken?.texture?.src ?? mdata.img } } });
  }
  result.actor = temp;

  // Attribut-Schwerpunkt: Vorlage > (Monster-Volk: Klasse + Monsterwerte) > Klasse
  const monsterRank = mdata ? Object.entries(mdata.system?.abilities ?? {})
    .sort((a, b) => (b[1]?.value ?? 10) - (a[1]?.value ?? 10)).map(([k]) => k) : [];
  let priority;
  if (state.abilityPriority?.length) priority = [...new Set([...state.abilityPriority, ...abilityPriority(classEntry)])];
  else if (mode === "species") priority = classEntry
    ? [...new Set([...Array.from(classEntry.primaryAbility?.value ?? []), ...monsterRank, ...abilityPriority(classEntry)])]
    : [...new Set([...monsterRank, ...abilityPriority(null)])];
  else priority = abilityPriority(classEntry);

  // Grundwerte: eigene Werte (Schritt Attribute), Monsterwerte (Basis) oder Standard-Array nach Priorität
  const abil = {};
  const custom = state.abilityMethod && state.abilityMethod !== "auto" && state.baseScores;
  if (custom) {
    for (const k of Object.keys(CONFIG.DND5E.abilities)) {
      abil[`system.abilities.${k}.value`] = Math.clamp(Number(state.baseScores[k]) || 10, 1, 30);
    }
  } else if (mode !== "base") {
    priority.forEach((k, i) => { abil[`system.abilities.${k}.value`] = STANDARD_ARRAY[i] ?? 10; });
  }
  if (!foundry.utils.isEmpty(abil)) temp.updateSource(abil);
  temp.reset();
  for (const k of Object.keys(CONFIG.DND5E.abilities)) result.baseScores[k] = temp._source.system.abilities[k]?.value ?? 10;

  // Monster als Volk: Größe, Typ, Bewegung, Sinne, Sprachen, Resistenzen + gewählte Merkmale
  if (mode === "species") {
    const ms = mdata.system ?? {};
    const dc = v => foundry.utils.deepClone(v);
    const upd = {
      "system.traits.size": ms.traits?.size ?? "med",
      "system.details.type": dc(ms.details?.type ?? { value: "humanoid" }),
      "system.attributes.movement": dc(ms.attributes?.movement ?? {}),
      "system.attributes.senses": dc(ms.attributes?.senses ?? {})
    };
    for (const t of ["languages", "dr", "di", "dv", "ci"]) {
      const v = ms.traits?.[t];
      if (v) upd[`system.traits.${t}`] = { ...dc(v), value: [...(v.value ?? [])] };
    }
    temp.updateSource(upd);
    const items = (mdata.items ?? []).filter(i => kept.has(i._id))
      .map(i => adaptMonsterItem(i, monsterEntry.name, temp.system.abilities));
    if (items.length) temp.updateSource({ items });
    temp.reset();
  }

  const processed = new Set();
  const takenByAdv = new Map();
  const hidden = new Set(state.hiddenSources ?? []);

  const addItem = async (uuid, extra = {}) => {
    const src = await fromUuid(uuid);
    if (!src) throw new Error(T("Nicht gefunden: {uuid}", { uuid }));
    const data = foundry.utils.mergeObject(src.toObject(), extra);
    data._id = foundry.utils.randomID();
    foundry.utils.setProperty(data, "_stats.compendiumSource", uuid);
    temp.updateSource({ items: [data] });
    temp.reset();
    return temp.items.get(data._id);
  };

  const runAdvancements = async (item, levels, depth = 0) => {
    if (!item || processed.has(item.id) || depth > 4) return;
    processed.add(item.id);
    const byLevel = item.advancement?.byLevel ?? {};
    for (const lvl of levels) {
      const granted = [];
      for (const adv of (byLevel[lvl] ?? [])) {
        const typ = adv.constructor?.typeName ?? adv.type;
        const baseKey = `${sourceOf(item)}#${adv.id}#${lvl}`;
        const before = new Set(temp.items.keys());
        try {
          switch (typ) {
            case "HitPoints":
              await adv.apply(lvl, { [lvl]: lvl === 1 ? "max" : "avg" });
              break;

            case "Size": {
              const sizes = Array.from(adv.configuration?.sizes ?? []);
              const fallback = sizes.includes("med") ? "med" : sizes[0];
              let size = fallback;
              if (sizes.length > 1) {
                // Wahl anbieten (z. B. Mensch: Klein oder Mittel)
                const options = sizes.map(k => ({ value: k, label: CONFIG.DND5E.actorSizes?.[k]?.label ?? k }));
                const sel = (state.choices[baseKey] ?? []).filter(v => sizes.includes(v)).slice(0, 1);
                if (sel.length) size = sel[0];
                result.choices.push({
                  key: baseKey, kind: "trait", title: T("Größe"), source: item.name, sourceImg: item.img,
                  count: 1, options, selected: sel,
                  note: sel.length ? null : T("Noch nicht gewählt – vorläufig {v}.", { v: CONFIG.DND5E.actorSizes?.[fallback]?.label ?? fallback })
                });
              }
              await adv.apply(lvl, size ? { size } : {}, size ? {} : { initial: true });
              break;
            }

            case "Trait": {
              await adv.apply(lvl, {}, { initial: true });
              temp.reset();
              // Anzahl kommt aus der Konfiguration (eine Gruppe je Konfigurations-Wahl),
              // die verfügbaren Optionen aus unfulfilledChoices()
              const cfgChoices = Array.from(adv.configuration?.choices ?? []);
              if (!cfgChoices.length) break;

              // Waffenmeisterschaft: Das System bietet nur Waffen an, die laut Bogen geübt sind –
              // NPC-Bögen haben dieses Feld nicht. Optionen deshalb selbst aus Kompendium + Klassenübungen bilden.
              if (adv.configuration?.mode === "mastery") {
                const profs = getProficiencies(temp);
                const takenM = takenByAdv.get("__mastery") ?? new Set();
                const chosenM = new Set();
                cfgChoices.forEach((c, idx) => {
                  const count = Number(c.count) || 0;
                  if (!count) return;
                  const key = `${baseKey}#g${idx}`;
                  const options = masteryOptions(Array.from(c.pool ?? []), profs)
                    .filter(o => !takenM.has(o.value) && !chosenM.has(o.value));
                  const valid = new Set(options.map(o => o.value));
                  const sel = [...new Set(state.choices[key] ?? [])].filter(v => valid.has(v)).slice(0, count);
                  sel.forEach(v => { chosenM.add(v); takenM.add(v); });
                  result.choices.push({
                    key, kind: "trait", title: adv.title, source: item.name, sourceImg: item.img,
                    count, options, selected: sel
                  });
                });
                takenByAdv.set("__mastery", takenM);
                if (chosenM.size) await adv.apply(lvl, { chosen: [...chosenM] });
                break;
              }

              const u = await adv.unfulfilledChoices?.();
              const avail = u?.available ?? [];
              const chosen = new Set();
              cfgChoices.forEach((c, idx) => {
                const count = Number(c.count) || 0;
                const entry = avail.find(a => a.choiceIdx === idx);
                if (!count || !entry) return;
                const key = `${baseKey}#g${idx}`;
                const options = flattenTraitTree(entry.choices).filter(o => !chosen.has(o.value));
                const valid = new Set(options.map(o => o.value));
                const sel = [...new Set(state.choices[key] ?? [])].filter(v => valid.has(v)).slice(0, count);
                sel.forEach(v => chosen.add(v));
                result.choices.push({
                  key, kind: "trait", title: adv.title, source: item.name, sourceImg: item.img,
                  count, options, selected: sel
                });
              });
              if (chosen.size) await adv.apply(lvl, { chosen: [...chosen] });
              break;
            }

            case "ItemChoice": {
              const count = Number(adv.configuration?.choices?.[lvl]?.count ?? 0);
              if (!count) break;
              const advKey = `${sourceOf(item)}#${adv.id}`;
              const taken = takenByAdv.get(advKey) ?? new Set();
              const { options, note, isSpell } = await itemChoiceOptions(adv, lvl, taken, hidden);
              const valid = new Set(options.map(o => o.value));
              const sel = [...new Set(state.choices[baseKey] ?? [])].filter(v => valid.has(v)).slice(0, count);
              sel.forEach(v => taken.add(v));
              takenByAdv.set(advKey, taken);
              const lvlLabel = item.type === "feat" && lvl > 0 && Object.keys(adv.configuration?.choices ?? {}).length > 1 ? " " + T("(Stufe {lvl})", { lvl }) : "";
              result.choices.push({
                key: baseKey, kind: "item", title: `${adv.title}${lvlLabel}`, source: item.name, sourceImg: item.img,
                count, options, selected: sel, note, isSpell: !!isSpell
              });
              if (sel.length) {
                const ability = adv.configuration?.spell?.ability?.first?.()
                  ?? Array.from(adv.configuration?.spell?.ability ?? [])[0];
                await adv.apply(lvl, { selected: sel, ability });
              }
              break;
            }

            case "Subclass": {
              const options = DataStore.subclassesFor(item.system.identifier)
                .filter(e => !hidden.has(e.badge))
                .map(s => ({ value: s.uuid, label: s.name, img: s.img, isItem: true, info: s.uuid }));
              const valid = new Set(options.map(o => o.value));
              const sel = (state.choices[baseKey] ?? []).filter(v => valid.has(v)).slice(0, 1);
              result.choices.push({
                key: baseKey, kind: "subclass", title: `${adv.title} ${T("(Stufe {lvl})", { lvl })}`, source: item.name,
                sourceImg: item.img, count: 1, options, selected: sel
              });
              if (sel.length) await adv.apply(lvl, { uuid: sel[0] });
              break;
            }

            case "AbilityScoreImprovement": {
              const fixed = Object.values(adv.configuration?.fixed ?? {}).some(v => v);
              let allowFeat = false;
              try { allowFeat = !!adv.allowFeat; } catch (e) { /* ignore */ }
              if (fixed) {
                await adv.apply(lvl, {}, { initial: true });
              } else if (allowFeat && item.type === "class") {
                // Wahl: Attributswerterhöhung (automatisch) oder Talent
                let epic = false;
                try { epic = !!adv.isEpicBoon; } catch (e) { /* ignore */ }
                const takenFeats = new Set(temp.items.filter(i => i.type === "feat").map(i => i.system.identifier));
                const featOpts = DataStore.list("feat")
                  .filter(f => f.subtype === "feat" && (epic ? f.featSubtype === "epicBoon" : f.featSubtype === "general"))
                  .filter(f => !f.prereqLevel || f.prereqLevel <= lvl)
                  .filter(f => f.repeatable || !takenFeats.has(f.identifier))
                  .filter(f => !hidden.has(f.badge))
                  .map(f => ({ value: f.uuid, label: f.name, img: f.img, isItem: true, info: f.uuid }));
                const preview = autoAsiAssignments(temp, adv, priority);
                const asiText = Object.entries(preview)
                  .map(([k, v]) => `+${v} ${CONFIG.DND5E.abilities[k]?.abbreviation?.toUpperCase?.() ?? k}`).join(", ") || "+2";
                const options = [{ value: "__asi", label: T("Attributswerterhöhung ({v})", { v: asiText }), img: "icons/svg/upgrade.svg" }, ...featOpts];
                const valid = new Set(options.map(o => o.value));
                const sel = (state.choices[baseKey] ?? []).filter(v => valid.has(v)).slice(0, 1);
                result.choices.push({
                  key: baseKey, kind: "item", title: T(epic ? "Epische Gabe (Stufe {lvl})" : "Attributserhöhung oder Talent (Stufe {lvl})", { lvl }),
                  source: item.name, sourceImg: item.img, count: 1, options, selected: sel,
                  note: sel.length ? null : T("Noch nicht gewählt – vorläufig automatische Erhöhung ({v}).", { v: asiText })
                });
                const featUuid = sel[0] && sel[0] !== "__asi" ? sel[0] : null;
                if (featUuid) {
                  const beforeFeat = new Set(temp.items.keys());
                  try { await adv.apply(lvl, { type: "feat", featUuid }); } catch (e) { console.warn("NSC-Generator | ASI-Talent", e); }
                  temp.reset();
                  // Fallback: falls das System das Talent nicht selbst angelegt hat
                  if (![...temp.items.keys()].some(id => !beforeFeat.has(id))) {
                    const doc = await fromUuid(featUuid);
                    if (doc) {
                      const data = doc.toObject();
                      data._id = foundry.utils.randomID();
                      foundry.utils.setProperty(data, "_stats.compendiumSource", featUuid);
                      temp.updateSource({ items: [data] });
                    }
                  }
                } else if (!foundry.utils.isEmpty(preview)) {
                  await adv.apply(lvl, { type: "asi", assignments: preview });
                }
              } else {
                const assignments = autoAsiAssignments(temp, adv, priority);
                if (!foundry.utils.isEmpty(assignments)) await adv.apply(lvl, { type: "asi", assignments });
                const text = Object.entries(assignments)
                  .map(([k, v]) => `+${v} ${CONFIG.DND5E.abilities[k]?.abbreviation?.toUpperCase?.() ?? k}`).join(", ");
                result.choices.push({
                  key: baseKey, kind: "info", title: adv.title || T("Attributswerterhöhung"), source: item.name,
                  sourceImg: item.img, count: 0, options: [], selected: [],
                  note: text ? T("Automatisch nach Primärattribut: {v}", { v: text }) : T("Keine Erhöhung möglich.")
                });
              }
              break;
            }

            default:
              await adv.apply(lvl, {}, { initial: true });
          }
          temp.reset();
        } catch (e) {
          console.warn("NSC-Generator | Advancement-Fehler", item.name, typ, e);
          result.warnings.push(`${item.name} – ${adv.title}: ${e.message}`);
        }

        // Gewährte Items merken – sie werden erst NACH allen Advancements dieser Stufe
        // verarbeitet (z. B. Waffenmeisterschaft braucht die Waffenübungen derselben Stufe)
        for (const id of temp.items.keys()) if (!before.has(id)) granted.push(id);
      }
      for (const id of granted) {
        const ni = temp.items.get(id);
        if (ni?.advancement?.byId && Object.keys(ni.advancement.byId).length) await runAdvancements(ni, levels, depth + 1);
      }
    }
  };

  try {
    if (speciesEntry) {
      const it = await addItem(speciesEntry.uuid);
      temp.updateSource({ "system.details.race": it.id });
      temp.reset();
      await runAdvancements(it, [0, 1]);
    }
    if (bgEntry) {
      const it = await addItem(bgEntry.uuid);
      await runAdvancements(it, [0, 1]);
    }
    if (classEntry) {
      const it = await addItem(classEntry.uuid, { system: { levels: level } });
      await runAdvancements(it, Array.from({ length: level + 1 }, (_, i) => i));
    }
  } catch (e) {
    console.error(e);
    result.warnings.push(e.message);
  }

  // Zusätzliche Talente (frei gewählt) – mit ihren Advancements (Attributs-+1, Zauberwahl …)
  for (const uuid of state.extraFeats ?? []) {
    try {
      if (temp.items.some(i => i._stats?.compendiumSource === uuid || i.flags?.core?.sourceId === uuid)) continue;
      const it = await addItem(uuid);
      await runAdvancements(it, [0, 1]);
    } catch (e) { console.warn("NSC-Generator | Talent", uuid, e); result.warnings.push(T("Talent: {msg}", { msg: e.message })); }
  }
  // Zusätzliche Monster-Merkmale aus der Bibliothek
  if (state.extraFeatures?.length) {
    try {
      await loadFeatureLibrary({ include2014: game.settings.get("impcraft-nscgenerator", "include2014") });
      const add = [];
      for (const key of state.extraFeatures) {
        const f = getFeature(key);
        if (!f) { result.warnings.push(T("Merkmal nicht gefunden: {key}", { key })); continue; }
        if (temp.items.some(i => i.name === f.data.name)) continue;
        add.push(adaptMonsterItem(f.data, f.monster, temp.system.abilities));
      }
      if (add.length) { temp.updateSource({ items: add }); temp.reset(); }
    } catch (e) { console.warn("NSC-Generator | Merkmale", e); result.warnings.push(T("Merkmale: {msg}", { msg: e.message })); }
  }

  try {
    await planClassSpells(temp, state, result, hidden);
  } catch (e) {
    console.error(e);
    result.warnings.push(T("Zauber: {msg}", { msg: e.message }));
  }

  try {
    await applyEquipment(temp, state, result);
  } catch (e) {
    console.error(e);
    result.warnings.push(T("Ausrüstung: {msg}", { msg: e.message }));
  }

  // Zusätzliche Fertigkeiten aus der Vorlage (Berufe)
  const skillUpd = {};
  for (const k of state.extraSkills ?? []) {
    if (temp.system.skills?.[k] && !(temp._source.system.skills?.[k]?.value > 0)) skillUpd[`system.skills.${k}.value`] = 1;
  }
  if (!foundry.utils.isEmpty(skillUpd)) { temp.updateSource(skillUpd); temp.reset(); }

  // Abschluss: TP, Zauberattribut, HG
  const cls = temp.items.find(i => i.type === "class");
  const conMod = temp.system.abilities.con?.mod ?? 0;
  if (mode === "base") {
    const ms = mdata.system ?? {};
    const mHp = Number(state.hpRoll) || Number(ms.attributes?.hp?.max) || 1;
    const cr = state.crAuto !== false
      ? (cls ? Math.max(monsterEntry.cr, suggestCR(level)) : monsterEntry.cr)
      : parseCR(state.cr);
    const upd = { "system.details.cr": cr, "system.attributes.hp.max": mHp, "system.attributes.hp.value": mHp };
    const sa = cls?.system.spellcasting?.ability;
    if (sa) upd["system.attributes.spellcasting"] = sa;
    temp.updateSource(upd);
    temp.reset();
    if (cls) {
      // dnd5e addiert die Klassen-TP zum Grundwert; falls nicht, selbst addieren
      let max = temp.system.attributes.hp.max ?? 0;
      if (!(max > mHp)) {
        const die = Number(String(cls.system.hd?.denomination ?? "d8").replace(/\D/g, "")) || 8;
        const n = cls.system.levels ?? level;
        max = mHp + Math.max(1, die + (n - 1) * (die / 2 + 1) + n * conMod);
        temp.updateSource({ "system.attributes.hp.max": max });
        result.warnings.push(T("Klassen-TP wurden manuell zu den Monster-TP addiert."));
      }
      temp.updateSource({ "system.attributes.hp.value": max });
      temp.reset();
    }
    applyArt(temp, state);
    return result;
  }
  const updates = { "system.details.cr": parseCR(state.cr) };
  if (cls) {
    // Mit Klasse berechnet dnd5e TP und Trefferwürfel selbst aus der Klasse.
    // Eigene Werte würden sonst addiert (→ doppelte TP / Trefferwürfel).
    updates["system.attributes.hp.max"] = 0;
    updates["system.attributes.hp.formula"] = "";
    const sa = cls.system.spellcasting?.ability;
    if (sa) updates["system.attributes.spellcasting"] = sa;
  } else {
    // Ohne Klasse: Trefferwürfel nach Größe (wie bei Monstern), Anzahl = Stufe
    const sizeDie = { tiny: 4, sm: 6, med: 8, lg: 10, huge: 12, grg: 20 }[temp.system.traits?.size] ?? 8;
    const n = level;
    const max = Math.max(1, Math.floor(n * (sizeDie / 2 + 0.5)) + n * conMod);
    updates["system.attributes.hp.max"] = max;
    updates["system.attributes.hp.value"] = max;
    updates["system.attributes.hp.formula"] = `${n}d${sizeDie}${conMod ? ` ${conMod > 0 ? "+" : "-"} ${Math.abs(n * conMod)}` : ""}`;
  }
  temp.updateSource(updates);
  temp.reset();

  if (cls) {
    let max = temp.system.attributes.hp.max ?? 0;
    if (!(max > 0)) {
      // Fallback, falls das System die Klassen-TP bei NPCs doch nicht ableitet
      const die = Number(String(cls.system.hd?.denomination ?? "d8").replace(/\D/g, "")) || 8;
      const n = cls.system.levels ?? level;
      max = Math.max(1, die + (n - 1) * (die / 2 + 1) + n * conMod);
      temp.updateSource({
        "system.attributes.hp.max": max,
        "system.attributes.hp.formula": `${n}d${die}${conMod ? ` ${conMod > 0 ? "+" : "-"} ${Math.abs(n * conMod)}` : ""}`
      });
      result.warnings.push(T("TP wurden manuell berechnet (System lieferte keine Klassen-TP)."));
    }
    temp.updateSource({ "system.attributes.hp.value": max });
    temp.reset();
  }
  applyArt(temp, state);
  return result;
}


/* ------------------------------------------------------------------ */
/*  Klassenzauber: Zaubertricks + vorbereitete Zauber                  */
/* ------------------------------------------------------------------ */

function scaleValue(items, identifier, level) {
  for (const it of items) {
    const list = it.advancement?.byType?.ScaleValue ?? [];
    for (const adv of list) {
      if (adv.configuration?.identifier !== identifier) continue;
      try {
        const v = adv.valueForLevel?.(level);
        const n = Number(v?.value ?? v);
        if (Number.isFinite(n)) return n;
      } catch (e) { /* ignore */ }
    }
  }
  return 0;
}

/** Summe aller "add"-Effekte auf system.scale.<klasse>.<scale> (z. B. Thaumaturg: +1 Zaubertrick) */
function scaleEffectBonus(actor, classId, scaleId) {
  const keys = new Set([`system.scale.${classId}.${scaleId}.value`, `system.scale.${classId}.${scaleId}`]);
  let bonus = 0;
  for (const item of actor.items) {
    for (const eff of item.effects ?? []) {
      if (eff.disabled || eff.transfer === false) continue;
      const changes = eff.system?.changes ?? eff.changes ?? [];
      for (const c of changes) {
        const isAdd = c.type === "add" || c.mode === 2 || c.mode === CONST.ACTIVE_EFFECT_MODES?.ADD;
        if (keys.has(c.key) && isAdd) bonus += Number(c.value) || 0;
      }
    }
  }
  return bonus;
}

function resolveCount(formula, actor, items, level, classId) {
  if (!formula) return 0;
  const pure = String(formula).trim().match(/^@scale\.([\w-]+)\.([\w-]+)$/);
  if (pure) return scaleValue(items, pure[2], level) + scaleEffectBonus(actor, pure[1], pure[2]);
  try {
    const n = Number(dnd5e.utils?.simplifyBonus?.(formula, actor.getRollData()));
    if (Number.isFinite(n) && n > 0) return n;
  } catch (e) { /* ignore */ }
  const m = String(formula).match(/@scale\.([\w-]+)\.([\w-]+)/);
  return m ? scaleValue(items, m[2], level) + scaleEffectBonus(actor, m[1], m[2]) : (Number(formula) || 0);
}

async function planClassSpells(temp, state, result, hidden) {
  const SL = dnd5e.registry?.spellLists;
  const knownIds = () => new Set(temp.items.filter(i => i.type === "spell").map(i => i.system.identifier));
  const casters = temp.items.filter(i => (i.type === "class" || i.type === "subclass")
    && i.system.spellcasting?.progression && i.system.spellcasting.progression !== "none");

  for (const caster of casters) {
    const isSub = caster.type === "subclass";
    const classItem = isSub
      ? temp.items.find(c => c.type === "class" && c.system.identifier === caster.system.classIdentifier)
      : caster;
    const clsLevel = classItem?.system.levels ?? 1;
    const id = caster.system.identifier;
    const sc = caster.system.spellcasting;
    const related = [caster, classItem].filter(Boolean);

    // Anzahl
    const scaleOwner = classItem?.system.identifier ?? id;
    const cantrips = scaleValue(related, "cantrips-known", clsLevel)
      + scaleEffectBonus(temp, scaleOwner, "cantrips-known") + (isSub ? scaleEffectBonus(temp, id, "cantrips-known") : 0);
    const prepared = resolveCount(sc.preparation?.formula, temp, related, clsLevel, scaleOwner);

    // Höchster Zaubergrad
    let maxLevel = 0;
    if (sc.progression === "pact") maxLevel = temp.system.spells?.pact?.level ?? 0;
    else for (let n = 9; n >= 1; n--) if ((temp.system.spells?.[`spell${n}`]?.max ?? 0) > 0) { maxLevel = n; break; }

    // Zauberliste
    let list = SL?.forType?.(isSub ? "subclass" : "class", id);
    if (!list?.identifiers?.size && isSub) list = SL?.forType?.("class", "wizard");
    const ids = list?.identifiers ?? new Set();
    if (!ids.size) { result.warnings.push(T("Keine Zauberliste für {name} gefunden.", { name: caster.name })); continue; }

    const known = knownIds();
    const pool = DataStore.list("spell").filter(s => ids.has(s.identifier) && !known.has(s.identifier) && !hidden.has(s.badge));
    const toOpt = s => ({ value: s.uuid, label: s.name, img: s.img, isItem: true, info: s.uuid, level: s.level });
    const method = sc.progression === "pact" ? "pact" : "spell";
    const sourceItem = `${caster.type}:${id}`;
    const abilityLabel = CONFIG.DND5E.abilities[sc.ability]?.label ?? "";

    const groups = [
      { kind: "cantrips", count: cantrips, title: `Zaubertricks – ${caster.name}`, opts: pool.filter(s => s.level === 0) },
      { kind: "prepared", count: prepared, title: T("Vorbereitete Zauber – {name}", { name: caster.name }),
        opts: pool.filter(s => s.level >= 1 && s.level <= maxLevel),
        note: maxLevel ? T("Grad 1 bis {n}", { n: maxLevel }) + (abilityLabel ? " · " + T("Zauberattribut {v}", { v: abilityLabel }) : "") : T("Noch keine Zauberplätze.") }
    ];

    for (const g of groups) {
      if (!g.count) continue;
      const key = `spells:${id}:${g.kind}`;
      const options = g.opts.map(toOpt);
      const valid = new Set(options.map(o => o.value));
      const sel = [...new Set(state.choices[key] ?? [])].filter(v => valid.has(v)).slice(0, g.count);
      result.choices.push({
        key, kind: "item", isSpell: true, classSpells: true, title: g.title, source: classItem?.name ?? caster.name,
        sourceImg: caster.img, count: g.count, options, selected: sel, note: g.note
      });
      // Gewählte Zauber anlegen
      const items = [];
      for (const uuid of sel) {
        const doc = await fromUuid(uuid);
        if (!doc) continue;
        const data = doc.toObject();
        data._id = foundry.utils.randomID();
        foundry.utils.setProperty(data, "_stats.compendiumSource", uuid);
        foundry.utils.setProperty(data, "system.method", method);
        foundry.utils.setProperty(data, "system.prepared", doc.system.level === 0 ? 0 : 1);
        foundry.utils.setProperty(data, "system.sourceItem", sourceItem);
        items.push(data);
      }
      if (items.length) { temp.updateSource({ items }); temp.reset(); }
    }
  }
}


/* ------------------------------------------------------------------ */
/*  Ausrüstung: Startpakete, Zusatzitems, automatisch anlegen          */
/* ------------------------------------------------------------------ */

const ARMOR_PROF = { light: "lgt", medium: "med", heavy: "hvy", shield: "shl" };

function hashPick(list, seed) {
  if (!list.length) return null;
  let h = 0;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

export function weaponCategory(entryOrItem) {
  const t = entryOrItem.subtype ?? entryOrItem.system?.type?.value ?? "";
  if (t.startsWith("simple")) return "sim";
  if (t.startsWith("martial")) return "mar";
  return null;
}

/**
 * Waffen-/Rüstungsübungen aus den Trait-Advancements aller Items sammeln.
 * NPC-Bögen haben keine weaponProf/armorProf-Felder – die Klasse vergibt sie
 * aber per Advancement, daraus lesen wir sie.
 */
export function getProficiencies(actor) {
  const weapons = new Set(), armor = new Set();
  let hasClass = false;
  for (const item of actor.items) {
    if (item.type === "class") hasClass = true;
    for (const adv of (item.advancement?.byType?.Trait ?? [])) {
      if (adv.configuration?.mode === "mastery") continue;
      for (const key of (adv.value?.chosen ?? [])) {
        const parts = String(key).split(":");
        if (parts[0] === "weapon") weapons.add(parts.at(-1));
        else if (parts[0] === "armor") armor.add(parts.at(-1));
      }
    }
  }
  // Zusätzlich echte Felder berücksichtigen, falls vorhanden
  for (const v of actor.system.traits?.weaponProf?.value ?? []) weapons.add(v);
  for (const v of actor.system.traits?.armorProf?.value ?? []) armor.add(v);
  return { weapons, armor, hasClass };
}

export function isProficient(actor, entryOrItem, profs = null) {
  profs ??= getProficiencies(actor);
  if (!profs.hasClass) return true;     // Statblock-NSC ohne Klasse: wie Monster, mit allem geübt
  const type = entryOrItem.type;
  const sub = entryOrItem.subtype ?? entryOrItem.system?.type?.value ?? "";
  const base = entryOrItem.baseItem ?? entryOrItem.system?.type?.baseItem ?? "";
  if (type === "weapon") {
    const cat = weaponCategory(entryOrItem);
    return (cat && profs.weapons.has(cat)) || (base && profs.weapons.has(base)) || sub === "natural";
  }
  if (type === "equipment" && ARMOR_PROF[sub]) {
    return profs.armor.has(ARMOR_PROF[sub]) || (base && profs.armor.has(base));
  }
  return true;
}

/** Waffen für Waffenmeisterschaft: passend zum Pool (z. B. weapon:sim:*) und zu den Klassenübungen */
function masteryOptions(pools, profs) {
  const matches = key => pools.some(p => p === key || p === "weapon:*" || (p.endsWith(":*") && key.startsWith(p.slice(0, -1))));
  const seen = new Map();
  for (const e of DataStore.list("weapon")) {
    if (e.rarity) continue;                                   // nur normale Waffen
    const cat = weaponCategory(e);
    if (!cat) continue;
    const id = e.baseItem || e.identifier;
    const key = `weapon:${cat}:${id}`;
    if (seen.has(key) || !matches(key)) continue;
    if (profs.hasClass && !(profs.weapons.has(cat) || profs.weapons.has(id))) continue;
    seen.set(key, { value: key, label: e.name, img: e.img, info: e.uuid });
  }
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label, "de"));
}

/** Kategorie-Einträge (z. B. "beliebiges Handwerkszeug") auf ein konkretes Item auflösen */
function resolveCategory(type, key, seed) {
  const C = CONFIG.DND5E;
  const nonMagic = e => !e.rarity;
  if (type === "tool") {
    const direct = C.tools?.[key]?.id;
    if (direct) return direct;
    return hashPick(DataStore.list("tool").filter(e => e.subtype === key && nonMagic(e)), seed)?.uuid ?? null;
  }
  if (type === "focus") {
    const ids = C.focusTypes?.[key]?.itemIds;
    const vals = ids ? Object.values(ids) : [];
    if (vals.length) return vals[0];
    return null;
  }
  if (type === "weapon") {
    const prefix = { sim: "simple", mar: "martial" }[key] ?? key;
    return hashPick(DataStore.list("weapon").filter(e => e.subtype.startsWith(prefix) && nonMagic(e)), seed)?.uuid ?? null;
  }
  if (type === "armor") {
    const sub = { lgt: "light", med: "medium", hvy: "heavy", shl: "shield" }[key] ?? key;
    return hashPick(DataStore.list("equipment").filter(e => e.subtype === sub && nonMagic(e)), seed)?.uuid ?? null;
  }
  return null;
}

function evalGold(formula) {
  if (formula === undefined || formula === null || formula === "") return 0;
  const n = Number(formula);
  if (Number.isFinite(n)) return n;
  try { return Math.round(new Roll(String(formula)).evaluateSync({ strict: false }).total) || 0; } catch (e) { return 0; }
}

/** Startausrüstung eines Items (Klasse/Hintergrund) in Pakete A/B/... + Gold zerlegen */
function parsePackages(item) {
  const raw = foundry.utils.deepClone(item._source?.system?.startingEquipment ?? []);
  const children = id => raw.filter(e => (e.group ?? "") === id).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const flatten = node => {
    switch (node.type) {
      case "AND": return children(node._id).flatMap(flatten);
      case "OR": { const kids = children(node._id); const pick = hashPick(kids, node._id); return pick ? flatten(pick) : []; }
      case "linked": return [{ uuid: node.key, count: node.count || 1 }];
      case "currency": {
        const rate = { pp: 10, gp: 1, ep: 0.5, sp: 0.1, cp: 0.01 }[node.key] ?? 1;
        return [{ gold: (node.count || 0) * rate }];
      }
      case "tool": case "focus": case "weapon": case "armor": {
        const uuid = resolveCategory(node.type, node.key, node._id);
        return uuid ? [{ uuid, count: node.count || 1, category: true }] : [];
      }
      default: return [];
    }
  };
  const top = children("");
  let packages = [];
  if (top.length === 1 && top[0].type === "OR") packages = children(top[0]._id).map(flatten);
  else if (top.length) packages = [top.flatMap(flatten)];
  const result = packages.map((parts, i) => ({
    label: `Paket ${String.fromCharCode(65 + i)}`,
    items: parts.filter(p => p.uuid),
    gold: parts.reduce((sum, p) => sum + (p.gold ?? 0), 0)
  }));
  const wealth = evalGold(item.system?.wealth);
  if (wealth) result.push({ label: `Paket ${String.fromCharCode(65 + result.length)}`, items: [], gold: wealth, goldOnly: true });
  return result;
}

async function itemDataFor(uuid, count = 1) {
  const doc = await fromUuid(uuid);
  if (!doc || doc.documentName !== "Item") return [];
  let datas;
  try {
    datas = doc.type === "container" && dnd5e.documents?.Item5e?.createWithContents
      ? await dnd5e.documents.Item5e.createWithContents([doc])
      : [doc.toObject()];
  } catch (e) { datas = [doc.toObject()]; }
  datas = datas.map(d => (d instanceof foundry.abstract.Document ? d.toObject() : foundry.utils.deepClone(d)));
  const first = datas[0];
  if (first) {
    first._id ??= foundry.utils.randomID();
    foundry.utils.setProperty(first, "_stats.compendiumSource", uuid);
    if (count > 1) foundry.utils.setProperty(first, "system.quantity", (first.system?.quantity ?? 1) * count);
  }
  for (const d of datas) d._id ??= foundry.utils.randomID();
  return datas;
}

async function applyEquipment(temp, state, result) {
  const sources = temp.items.filter(i => i.type === "class" || i.type === "background");
  const equipment = { sources: [], extras: [], equipped: [] };
  const toAdd = [];
  let gold = 0;

  for (const src of sources) {
    const packages = parsePackages(src);
    if (!packages.length) continue;
    const key = src.type;
    const sel = Math.clamp(Number(state.equipPkg?.[key] ?? 0), 0, packages.length - 1);
    const view = [];
    for (const [i, p] of packages.entries()) {
      const items = [];
      for (const it of p.items) {
        const e = DataStore.get(it.uuid);
        let name = e?.name, img = e?.img;
        if (!name) { const d = await fromUuid(it.uuid); name = d?.name ?? "?"; img = d?.img; }
        items.push({ uuid: it.uuid, name, img, count: it.count, countLabel: it.count > 1 ? `×${it.count}` : "", category: it.category });
      }
      view.push({ index: i, label: p.label, items, gold: p.gold, goldOnly: p.goldOnly, selected: i === sel });
    }
    equipment.sources.push({ key, name: src.name, img: src.img, packages: view });
    const chosen = packages[sel];
    gold += chosen.gold;
    for (const it of chosen.items) toAdd.push(...await itemDataFor(it.uuid, it.count));
  }

  for (const uuid of state.extraItems ?? []) {
    const datas = await itemDataFor(uuid, 1);
    if (!datas.length) continue;
    toAdd.push(...datas);
    const e = DataStore.get(uuid) ?? { name: datas[0].name, img: datas[0].img, type: datas[0].type };
    equipment.extras.push({ uuid, name: e.name, img: e.img });
  }

  // Automatisch anlegen: beste geübte Rüstung, Schild, alle Waffen
  const profs = getProficiencies(temp);
  const armors = toAdd.filter(d => d.type === "equipment" && ["light", "medium", "heavy"].includes(d.system?.type?.value));
  const shields = toAdd.filter(d => d.type === "equipment" && d.system?.type?.value === "shield");
  const profArmor = armors.filter(d => isProficient(temp, d, profs))
    .sort((a, b) => (b.system?.armor?.value ?? 0) - (a.system?.armor?.value ?? 0));
  for (const d of [...armors, ...shields]) foundry.utils.setProperty(d, "system.equipped", false);
  if (profArmor[0]) { profArmor[0].system.equipped = true; equipment.equipped.push(profArmor[0].name); }
  const shield = shields.find(d => isProficient(temp, d, profs));
  if (shield) { shield.system.equipped = true; equipment.equipped.push(shield.name); }
  for (const d of toAdd) {
    if (d.type === "weapon") {
      foundry.utils.setProperty(d, "system.equipped", true);
      if (!isProficient(temp, d, profs)) equipment.unproficient = [...(equipment.unproficient ?? []), d.name];
    }
  }

  if (toAdd.length) temp.updateSource({ items: toAdd });
  if (gold) temp.updateSource({ "system.currency.gp": Math.round((temp._source.system.currency?.gp ?? 0) + gold) });
  temp.reset();
  equipment.gold = Math.round(gold);
  result.equipment = equipment;
}
