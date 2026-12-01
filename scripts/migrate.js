/**
 * Einmalige Übernahme der Einstellungen aus der alten Modul-ID „nsc-generator“.
 * Welt-Einstellungen (eigene Vorlagen, Namenslisten, Bildordner, Namensformat) übernimmt der SL,
 * Client-Einstellungen (Völker-Häufigkeit, Ablauf, Quellen …) jeder Browser für sich.
 * Bestehende Werte unter der neuen ID werden nie überschrieben.
 */
import { T } from "./i18n.js";

const LEGACY_ID = "nsc-generator";
const WORLD_KEYS = ["customTemplates", "nameLists", "artConfig", "nameFormat", "folderName", "useSystemSources", "include2014"];
const CLIENT_KEYS = ["hiddenSources", "speciesWeights", "detailedFlow", "recentTemplates", "autoNames", "nameGender"];

function parse(raw) {
  if (typeof raw !== "string") return raw;
  try { return JSON.parse(raw); } catch { return raw; }
}

function isEmpty(v) {
  if (v === undefined || v === null || v === "") return true;
  if (Array.isArray(v)) return !v.length;
  if (typeof v === "object") return !Object.keys(v).length;
  return false;
}

export async function migrateLegacy(MODULE_ID) {
  const moved = [];

  // Welt: nur der SL darf schreiben
  if (game.user.isGM && !game.settings.get(MODULE_ID, "legacyMigrated")) {
    const store = game.settings.storage.get("world");
    for (const key of WORLD_KEYS) {
      const doc = store?.find?.(s => s.key === `${LEGACY_ID}.${key}`);
      if (!doc) continue;
      const value = parse(doc.value);
      if (isEmpty(value)) continue;
      const current = game.settings.get(MODULE_ID, key);
      const def = game.settings.settings.get(`${MODULE_ID}.${key}`)?.default;
      if (!isEmpty(current) && JSON.stringify(current) !== JSON.stringify(def)) continue;
      await game.settings.set(MODULE_ID, key, value);
      moved.push(key);
    }
    await game.settings.set(MODULE_ID, "legacyMigrated", true);
  }

  // Client: liegt im localStorage dieses Browsers
  const flag = `${MODULE_ID}.legacyMigratedClient`;
  if (!localStorage.getItem(flag)) {
    for (const key of CLIENT_KEYS) {
      const raw = localStorage.getItem(`${LEGACY_ID}.${key}`);
      if (raw === null) continue;
      if (localStorage.getItem(`${MODULE_ID}.${key}`) !== null) continue;
      const value = parse(raw);
      if (isEmpty(value)) continue;
      await game.settings.set(MODULE_ID, key, value);
      moved.push(key);
    }
    localStorage.setItem(flag, "1");
  }

  if (moved.length) {
    console.log(`${MODULE_ID} | Aus ${LEGACY_ID} übernommen: ${moved.join(", ")}`);
    ui.notifications.info(T("NSC-Generator: Einstellungen aus der alten Version übernommen ({n}). Das alte Modul „{id}“ kann deaktiviert werden.", { n: moved.length, id: LEGACY_ID }));
  }
  if (game.user.isGM && game.modules.get(LEGACY_ID)?.active) {
    ui.notifications.warn(T("Das alte Modul „{id}“ ist noch aktiv – bitte deaktivieren, sonst gibt es zwei NSC-Generator-Knöpfe.", { id: LEGACY_ID }), { permanent: true });
  }
}
