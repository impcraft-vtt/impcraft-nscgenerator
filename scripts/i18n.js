/**
 * Mehrsprachigkeit (Deutsch/Englisch).
 * Oberflächentexte in templates/app.hbs nutzen {{localize "NSCG.UI.…"}}.
 * Texte im Code stehen lesbar auf Deutsch und laufen durch T(): der Schlüssel wird aus dem
 * deutschen Text gebildet (NSCG.JS.<Slug>_<Prüfsumme>), die Übersetzung steht in lang/*.json.
 * Fehlt ein Schlüssel, erscheint der deutsche Text – nichts bricht.
 * tools/i18n-check.py prüft, dass alle Schlüssel in beiden Sprachdateien vorhanden sind.
 */
const TRANS = { "ä": "ae", "ö": "oe", "ü": "ue", "Ä": "Ae", "Ö": "Oe", "Ü": "Ue", "ß": "ss" };

function hash(str) {
  let h = 5381;
  for (const ch of str) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return h.toString(36).slice(-4).padStart(4, "0");
}

export function i18nKey(de) {
  const tr = de.replace(/[äöüÄÖÜß]/g, c => TRANS[c]);
  const words = (tr.match(/[A-Za-z0-9]+/g) ?? []).slice(0, 5);
  const base = words.map(w => w[0].toUpperCase() + w.slice(1)).join("") || "Text";
  return `NSCG.JS.${base}_${hash(de)}`;
}

/** Übersetzt einen deutschen Code-Text; {name}-Platzhalter werden aus data gefüllt. */
export function T(de, data) {
  if (de === undefined || de === null || de === "") return de;
  const key = i18nKey(String(de));
  let str = globalThis.game?.i18n?.has?.(key, false) ? game.i18n.localize(key) : String(de);
  if (data) str = str.replace(/\{(\w+)\}/g, (m, k) => (data[k] ?? m));
  return str;
}

export const isGerman = () => (globalThis.game?.i18n?.lang ?? "de") === "de";
