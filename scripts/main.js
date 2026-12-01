import { NscGeneratorApp } from "./app.js";
import { DataStore } from "./data.js";
import { migrateLegacy } from "./migrate.js";

export const MODULE_ID = "impcraft-nscgenerator";

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "useSystemSources", {
    name: "Quellenauswahl des Systems verwenden",
    hint: "Nutzt die Auswahl aus dnd5e „Configure Sources“. Aus: alle Item-Kompendien werden durchsucht.",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => DataStore.reset()
  });
  game.settings.register(MODULE_ID, "include2014", {
    name: "Inhalte nach Regeln 2014 anzeigen",
    hint: "Standardmäßig werden nur Inhalte nach den Regeln von 2024 angeboten.",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: () => DataStore.reset()
  });
  game.settings.register(MODULE_ID, "hiddenSources", {
    scope: "client", config: false, type: Array, default: []
  });
  game.settings.register(MODULE_ID, "speciesWeights", {
    scope: "client", config: false, type: Object, default: { human: 3 }
  });
  game.settings.register(MODULE_ID, "customTemplates", {
    scope: "world", config: false, type: Array, default: []
  });
  game.settings.register(MODULE_ID, "detailedFlow", {
    scope: "client", config: false, type: Boolean, default: false
  });
  game.settings.register(MODULE_ID, "recentTemplates", {
    scope: "client", config: false, type: Array, default: []
  });
  game.settings.register(MODULE_ID, "nameFormat", {
    scope: "world", config: false, type: String, default: ""
  });
  game.settings.register(MODULE_ID, "artConfig", {
    scope: "world", config: false, type: Object, default: {}
  });
  game.settings.register(MODULE_ID, "nameLists", {
    scope: "world", config: false, type: Object, default: {}
  });
  game.settings.register(MODULE_ID, "autoNames", {
    scope: "client", config: false, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, "nameGender", {
    scope: "client", config: false, type: String, default: "random"
  });
  game.settings.register(MODULE_ID, "pantheon", {
    scope: "world", config: false, type: Array, default: []
  });
  game.settings.register(MODULE_ID, "fullscreen", {
    scope: "client", config: false, type: Boolean, default: false
  });
  game.settings.register(MODULE_ID, "legacyMigrated", {
    scope: "world", config: false, type: Boolean, default: false
  });
  game.settings.register(MODULE_ID, "folderName", {
    name: "Ordner für erzeugte NSCs",
    scope: "world", config: true, type: String, default: "NSC-Generator"
  });
});

Hooks.once("ready", async () => {
  const mod = game.modules.get(MODULE_ID);
  mod.api = { open: (opts) => NscGeneratorApp.open(opts), reloadData: () => DataStore.reset() };
  try { await migrateLegacy(MODULE_ID); } catch (err) { console.error(`${MODULE_ID} | Übernahme alter Einstellungen fehlgeschlagen`, err); }
});

Hooks.on("renderActorDirectory", (app, html) => {
  if (!game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".impcraft-nscg-open")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "impcraft-nscg-open";
  btn.innerHTML = `<i class="fa-solid fa-user-plus"></i> NSC-Generator`;
  btn.addEventListener("click", ev => {
    ev.preventDefault();
        NscGeneratorApp.open();
  });
  const target = root.querySelector(".header-actions") ?? root.querySelector(".directory-header") ?? root;
  target.append(btn);
});
