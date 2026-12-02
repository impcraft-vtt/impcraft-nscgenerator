import { DataStore } from "./data.js";
import { TEMPLATES, TEMPLATE_CATEGORIES } from "./templates-data.js";
/** Pantheon aus der Verwaltung (Welt-Einstellung) – keine Götter im Code. */
function deities() {
  const list = game.settings.get("impcraft-nscgenerator", "pantheon") ?? [];
  return list.filter(d => d?.name).map(d => ({ deity: d.name, area: d.domain ?? "" }))
    .sort((a, b) => a.deity.localeCompare(b.deity, "de"));
}
/** Fraktionen = dnd5e-Akteure vom Typ „faction“ in der Welt. */
function factionActors() {
  return game.actors.filter(a => a.type === "faction").sort((a, b) => a.name.localeCompare(b.name, "de"));
}
import { SPECIES_PROFILES } from "./species-profiles.js";
import { generateName, NAME_CULTURES, cultureFor, parseNameList, DEFAULT_NAME_FORMAT, formatName, PROFILE_NAME_BASE, PROFILE_DEFAULTS } from "./names.js";
import { loadFeatureLibrary, featureLibrary } from "./features.js";
import { artConfig, scanFolder, pickArt, browseFor, listSubfolders, matchFolder, clearArtCache } from "./images.js";
import { T, isGerman } from "./i18n.js";
import { merchantApi, themeForTemplate, templatesForTheme, rollShopName } from "./shop.js";
import { buildNpc, sample, isProficient, getProficiencies, suggestCR, formatCR, abilityPriority, profileById } from "./builder.js";

const MODULE_ID = "impcraft-nscgenerator";
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const STEPS = [
  { id: "basics", svg: "book", label: "Start", icon: "fa-solid fa-flag", title: "Neuer NSC", hint: "Wie möchtest du starten? Alles Weitere wird automatisch sinnvoll gefüllt und lässt sich in der Übersicht anpassen." },
  { id: "species", svg: "head", label: "Volk", icon: "fa-solid fa-person", title: "Volk", hint: "Wähle ein Volk. „Mehr erfahren“ zeigt den vollständigen Kompendiumstext und was das Volk gewährt.", kind: "race" },
  { id: "profession", svg: "role", label: "Rolle", icon: "fa-solid fa-briefcase", title: "Rolle", hint: "Beruf oder Archetyp wählen – oder unter „Frei“ Hintergrund und Klasse selbst bestimmen. Das Volk bleibt, wie du es gewählt hast." },
  { id: "background", svg: "scroll", label: "Hintergrund", icon: "fa-solid fa-scroll", title: "Hintergrund", hint: "Der Hintergrund bringt Fertigkeiten, Werkzeug und ein Herkunftstalent.", kind: "background" },
  { id: "class", svg: "sword", label: "Klasse", icon: "fa-solid fa-hat-wizard", title: "Klasse", hint: "Die Klasse bestimmt Merkmale, Übungen, Trefferpunkte und Zauberei bis zur gewählten Stufe.", kind: "class" },
  { id: "abilities", svg: "bars", label: "Attribute", icon: "fa-solid fa-dumbbell", title: "Attribute", hint: "Grundwerte festlegen – automatisch nach Klasse, Standard-Array, Punktekauf, Würfeln oder frei. Boni aus Hintergrund und Talenten kommen danach dazu." },
  { id: "choices", svg: "check", label: "Wahlen", icon: "fa-solid fa-list-check", title: "Wahlen", hint: "Alle offenen Wahlen aus Volk, Hintergrund und Klasse. Selbst wählen oder würfeln." },
  { id: "spells", svg: "spark", label: "Zauber", icon: "fa-solid fa-wand-sparkles", title: "Zauber", hint: "Alle Zauber an einem Ort: Zaubertricks und vorbereitete Zauber der Klasse sowie Zauber, die Merkmale gewähren." },
  { id: "equipment", svg: "pack", label: "Ausrüstung", icon: "fa-solid fa-shield-halved", title: "Ausrüstung", hint: "Startausrüstung von Klasse und Hintergrund, beliebige Gegenstände aus den Kompendien – Rüstung, Schild und Waffen werden automatisch angelegt." },
  { id: "review", svg: "sheet", label: "Übersicht", icon: "fa-solid fa-clipboard-check", title: "Übersicht", hint: "Prüfen und als NPC-Akteur anlegen." }
];
const SHOP_STEP = { id: "shop", svg: "shop", label: "Laden", icon: "fa-solid fa-store", title: "Laden eröffnen", hint: "Welche Art Laden? Danach wie gewohnt Volk und Rolle – der Abschnitt „Laden“ in der Übersicht ist schon ausgefüllt." };
const EXPORT_WORLD = ["nameLists", "nameFormat", "artConfig", "pantheon", "customTemplates"];
const EXPORT_CLIENT = ["speciesWeights"];
const QUICK_IDS = ["basics", "species", "profession", "review"];
const DETAIL_IDS = ["basics", "species", "profession", "background", "class", "abilities", "choices", "spells", "equipment", "review"];
const MONSTER_STEP = { label: "Monster", title: "Monster wählen", hint: "Der Statblock wird übernommen. Merkmale lassen sich in der Übersicht abwählen, Klasse und Hintergrund kommen optional in „Rolle“ obendrauf." };
const ADMIN_STEP = { id: "admin", svg: "gear", label: "Verwaltung", icon: "fa-solid fa-gear", title: "Verwaltung",
  hint: "Token- und Portraitordner, Namenslisten, Völker-Häufigkeit, eigene Vorlagen und Standards." };
let _localized = false;
/** Feste Texte der Schritt-/Tab-Konstanten einmalig übersetzen (erst nach dem Laden der Sprachdateien möglich). */
function localizeConstants() {
  if (_localized) return;
  _localized = true;
  for (const o of [...STEPS, SHOP_STEP, MONSTER_STEP, ADMIN_STEP, ...ABILITY_METHODS, ...EQUIP_TABS, ...TEMPLATE_CATEGORIES, ...SPECIES_PROFILES])
    for (const f of ["label", "title", "hint"]) if (typeof o[f] === "string") o[f] = T(o[f]);
  for (const c of Object.values(NAME_CULTURES)) {
    if (typeof c.label === "string") c.label = T(c.label);
    if (typeof c.clanWord === "string") c.clanWord = T(c.clanWord);
  }
  // Vorlagen: deutscher Name aus NAMES_DE, sonst der englische
  if (!isGerman()) for (const t of TEMPLATES) if (t.nameEn) t.name = t.nameEn;
}
const IDENTITY_FIELDS = { gender: null, tokenImg: null, portraitImg: null, artPending: false };
const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const POINT_BUDGET = 27;
const ABILITY_METHODS = [
  { id: "auto", label: "Automatisch", icon: "fa-solid fa-wand-magic", hint: "Standard-Array, nach Primärattribut der Klasse verteilt." },
  { id: "standard", label: "Standard-Array", icon: "fa-solid fa-list-ol", hint: "15, 14, 13, 12, 10, 8 – frei zuweisen." },
  { id: "pointbuy", label: "Punktekauf", icon: "fa-solid fa-coins", hint: "27 Punkte, Werte 8–15." },
  { id: "roll", label: "Würfeln", icon: "fa-solid fa-dice", hint: "4W6, niedrigsten streichen – dann zuweisen." },
  { id: "manual", label: "Frei", icon: "fa-solid fa-pen", hint: "Beliebige Werte eintragen (1–30)." }
];
function roll4d6() {
  const d = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => a - b);
  return d[1] + d[2] + d[3];
}
const EQUIP_TABS = [
  { id: "weapon", label: "Waffen", icon: "fa-solid fa-khanda" },
  { id: "armor", label: "Rüstung & Schilde", icon: "fa-solid fa-shield-halved" },
  { id: "gear", label: "Ausrüstung & Werkzeug", icon: "fa-solid fa-toolbox" },
  { id: "consumable", label: "Verbrauchsgüter", icon: "fa-solid fa-flask" },
  { id: "loot", label: "Wertgegenstände", icon: "fa-solid fa-gem" }
];
const ARMOR_SUBS = new Set(["light", "medium", "heavy", "shield"]);
function equipTabFilter(tab, e) {
  switch (tab) {
    case "weapon": return e.type === "weapon" && !["natural", "siege", "improv"].includes(e.subtype);
    case "armor": return e.type === "equipment" && ARMOR_SUBS.has(e.subtype);
    case "gear": return (e.type === "equipment" && !ARMOR_SUBS.has(e.subtype) && e.subtype !== "vehicle")
      || e.type === "tool" || e.type === "container" || (e.type === "loot" && e.subtype === "gear");
    case "consumable": return e.type === "consumable";
    case "loot": return e.type === "loot" && e.subtype !== "gear";
    default: return false;
  }
}
const KIND_TO_FIELD = { race: "species", background: "background", class: "class" };
const MONSTER_FIELDS = { monster: null, monsterMode: "species", speciesProfile: null, hpRoll: null, nameFromProfile: false, profileRolled: false };
const SIZE_LABEL = k => CONFIG.DND5E.actorSizes?.[k]?.label ?? k;
const TYPE_LABEL = k => CONFIG.DND5E.creatureTypes?.[k]?.label ?? k;
async function rollFormula(f) {
  try { const r = await new Roll(String(f)).evaluate(); return Math.max(1, r.total); } catch (e) { return null; }
}

function stripHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = html ?? "";
  return div.textContent?.trim() ?? "";
}

function cardTags(entry) {
  const tags = [];
  if (entry.type === "class" && entry.primaryAbility) {
    const keys = Array.from(entry.primaryAbility.value ?? []);
    const labels = keys.map(k => CONFIG.DND5E.abilities[k]?.label ?? k);
    if (labels.length) tags.push(labels.join(entry.primaryAbility.all ? " & " : " / "));
  }
  if (entry.type === "race" && entry.subtype) {
    const ct = CONFIG.DND5E.creatureTypes?.[entry.subtype];
    tags.push(ct?.label ?? entry.subtype);
  }
  return tags;
}

export class NscGeneratorApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static #instance = null;
  static open() {
    try {
      this.#instance ??= new this();
      const p = this.#instance.render({ force: true });
      p?.catch?.(err => {
        console.error("NSC-Generator | Fehler beim Rendern", err);
        ui.notifications.error(T("NSC-Generator: {msg} (Details in der Konsole, F12)", { msg: err.message }));
      });
    } catch (err) {
      console.error("NSC-Generator | Fehler beim Öffnen", err);
      ui.notifications.error(T("NSC-Generator: {msg} (Details in der Konsole, F12)", { msg: err.message }));
    }
    return this.#instance;
  }

  constructor(options = {}) {
    super(options);
    localizeConstants();
    this.gen = {
      step: "basics", name: "", level: 3, cr: "2", crAuto: true,
      species: null, background: null, class: null,
      choices: {}, detail: null, search: {},
      equipPkg: {}, extraItems: [], equipTab: "weapon", showMagic: false,
      abilityMethod: "auto", baseScores: null, pool: null,
      template: null, templateLabel: "", abilityPriority: null, extraSkills: [], prefs: null, templateMissing: [],
      tplGroup: "profession", batchCount: 1, batchVary: true,
      ...MONSTER_FIELDS, ...IDENTITY_FIELDS, speciesTab: "species", monsterType: "", tplCat: "", speciesLocked: false,
      path: "npc", freeSub: "background", visited: [],
      extraFeats: [], extraFeatures: [], extraTab: "feats", featCat: "general", featureFilter: "all",
      deity: null, deityArea: "", factionLabel: null, factionUuid: null, shopFlow: false, shop: null,
      detailed: game.settings.get(MODULE_ID, "detailedFlow") ?? false,
      autoNames: game.settings.get(MODULE_ID, "autoNames") ?? true,
      nameGender: game.settings.get(MODULE_ID, "nameGender") ?? "random",
      speciesWeights: { ...(game.settings.get(MODULE_ID, "speciesWeights") ?? {}) },
      hiddenSources: [...(game.settings.get(MODULE_ID, "hiddenSources") ?? [])]
    };
    this._preview = null;
    this._previewKey = null;
    // Reine Anzeige-Zustände, die ein Neu-Rendern überleben sollen
    this._ui = { scroll: {}, search: {}, levelFilter: {} };
  }

  _resetScroll() { this._ui.scroll = {}; }

  /** Generator zurücksetzen – Quellen-Filter, Stufe und HG-Einstellung bleiben erhalten */
  _resetGenerator() {
    const keep = { level: this.gen.level, crAuto: this.gen.crAuto, cr: this.gen.cr, hiddenSources: this.gen.hiddenSources,
      keepAfterCreate: this.gen.keepAfterCreate, speciesWeights: this.gen.speciesWeights, tplGroup: this.gen.tplGroup, batchVary: this.gen.batchVary,
      speciesTab: this.gen.speciesTab, monsterType: this.gen.monsterType, tplCat: this.gen.tplCat, detailed: this.gen.detailed,
      autoNames: this.gen.autoNames, nameGender: this.gen.nameGender };
    this.gen = {
      step: "basics", name: "", ...keep,
      species: null, background: null, class: null,
      choices: {}, detail: null, search: {},
      equipPkg: {}, extraItems: [], equipTab: "weapon", showMagic: false,
      abilityMethod: "auto", baseScores: null, pool: null,
      template: null, templateLabel: "", abilityPriority: null, extraSkills: [], prefs: null, templateMissing: [],
      batchCount: 1, ...MONSTER_FIELDS, ...IDENTITY_FIELDS, speciesLocked: false,
      path: "npc", freeSub: "background", visited: [],
      deity: null, deityArea: "", factionLabel: null, factionUuid: null, shopFlow: false, shop: null,
      extraFeats: [], extraFeatures: [], extraTab: this.gen.extraTab, featCat: this.gen.featCat, featureFilter: this.gen.featureFilter
    };
    this._ui = { scroll: {}, search: {}, levelFilter: {} };
    this._preview = null;
    this._previewKey = null;
  }

  async _preRender(context, options) {
    await super._preRender?.(context, options);
    // Scrollpositionen vor dem Neu-Rendern merken
    this.element?.querySelectorAll("[data-scroll-key]").forEach(el => {
      this._ui.scroll[el.dataset.scrollKey] = el.scrollTop;
    });
  }

  static DEFAULT_OPTIONS = {
    id: "impcraft-nscgenerator-app",
    classes: ["nsc-generator"],
    tag: "div",
    window: { title: "NSCG.Title", icon: "fa-solid fa-user-plus", resizable: true },
    position: { width: 1140, height: 800 },
    actions: {
      goStep: this._onGoStep,
      next: this._onNext,
      prev: this._onPrev,
      select: this._onSelect,
      showDetail: this._onShowDetail,
      closeDetail: this._onCloseDetail,
      randomPick: this._onRandomPick,
      toggleSource: this._onToggleSource,
      randomAll: this._onRandomAll,
      toggleChoice: this._onToggleChoice,
      rollChoice: this._onRollChoice,
      rollAll: this._onRollAll,
      createNpc: this._onCreateNpc,
      resetAll: this._onResetAll,
      setAbilityMethod: this._onSetAbilityMethod,
      applyTemplate: this._onApplyTemplate,
      rollName: this._onRollName,
      setFlow: this._onSetFlow,
      setGender: this._onSetGender,
      extraTab: this._onExtraTab,
      featCat: this._onFeatCat,
      featureFilter: this._onFeatureFilter,
      toggleFeat: this._onToggleFeat,
      toggleFeature: this._onToggleFeature,
      loadFeatures: this._onLoadFeatures,
      startNpc: this._onStartNpc,
      startMonster: this._onStartMonster,
      startShop: this._onStartShop,
      pickShopTheme: this._onPickShopTheme,
      toggleShopEnabled: this._onToggleShopEnabled,
      toggleShopOpen: this._onToggleShopOpen,
      rerollShopName: this._onRerollShopName,
      endShopFlow: this._onEndShopFlow,
      toggleFullscreen: this._onToggleFullscreen,
      freeSub: this._onFreeSub,
      goFree: this._onGoFree,
      adminPick: this._onAdminPick,
      adminClear: this._onAdminClear,
      adminAuto: this._onAdminAuto,
      adminRescan: this._onAdminRescan,
      adminSaveNames: this._onAdminSaveNames,
      adminSavePantheon: this._onAdminSavePantheon,
      adminExport: this._onAdminExport,
      adminImport: this._onAdminImport,
      renameTemplate: this._onRenameTemplate,
      rerollArt: this._onRerollArt,
      pickToken: this._onPickToken,
      pickPortrait: this._onPickPortrait,
      unlockSpecies: this._onUnlockSpecies,
      lockSpecies: this._onLockSpecies,
      editNameLists: this._onEditNameLists,
      speciesTab: this._onSpeciesTab,
      monsterMode: this._onMonsterMode,
      monsterType: this._onMonsterType,
      rollProfile: this._onRollProfile,
      rollHp: this._onRollHp,
      clearMonster: this._onClearMonster,
      clearTemplate: this._onClearTemplate,
      tplGroup: this._onTplGroup,
      tplCat: this._onTplCat,
      cycleWeight: this._onCycleWeight,
      saveTemplate: this._onSaveTemplate,
      deleteTemplate: this._onDeleteTemplate,
      rollAbilities: this._onRollAbilities,
      pointBuy: this._onPointBuy,
      selectPackage: this._onSelectPackage,
      rollPackages: this._onRollPackages,
      equipTab: this._onEquipTab,
      toggleMagic: this._onToggleMagic,
      toggleExtra: this._onToggleExtra
    }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/app.hbs`,
      scrollable: []
    }
  };

  /* ---------------------------------------- */
  /*  Daten                                   */
  /* ---------------------------------------- */

  _previewStateKey() {
    const { name, level, cr, species, background, choices, hiddenSources, equipPkg, extraItems, abilityMethod, baseScores,
      templateLabel, abilityPriority, extraSkills, monster, monsterMode, speciesProfile, hpRoll, crAuto, extraFeats, extraFeatures } = this.gen;
    return JSON.stringify({ name, level, cr, species, background, cls: this.gen.class, choices, hiddenSources, equipPkg, extraItems,
      abilityMethod, baseScores, templateLabel, abilityPriority, extraSkills, monster, monsterMode, speciesProfile, hpRoll, crAuto,
      extraFeats, extraFeatures, tokenImg: this.gen.tokenImg, portraitImg: this.gen.portraitImg,
      deity: this.gen.deity, factionLabel: this.gen.factionLabel, shop: this.gen.shop?.enabled ? this.gen.shop.name : null });
  }

  async _getPreview(force = false) {
    const key = this._previewStateKey();
    if (!force && this._preview && this._previewKey === key) return this._preview;
    this._preview = await buildNpc(this.gen);
    this._previewKey = key;
    return this._preview;
  }

  _isDone(stepId) {
    const s = this.gen;
    switch (stepId) {
      case "basics": return true;
      case "shop": return !!this.gen.shop?.theme;
      case "profession": return !!s.template || !!(s.background || s.class);
      case "species": return !!(s.species || s.monster);
      case "background": return !!s.background;
      case "class": return !!s.class;
      case "choices":
      case "spells": {
        if (!this._preview) return false;
        const wantSpell = stepId === "spells";
        return this._preview.choices.filter(c => !!c.isSpell === wantSpell)
          .every(c => c.optional || !c.count || (s.choices[c.key]?.length ?? 0) >= Math.min(c.count, c.options.length));
      }
      case "abilities": return true;
      case "equipment": return !!(this._preview?.equipment?.sources?.length || this.gen.extraItems.length);
      default: return false;
    }
  }

  async _prepareContext(options) {
    if (!DataStore.byUuid.size) ui.notifications.info(T("NSC-Generator: Kompendien werden geladen …"));
    await DataStore.load();
    const s = this.gen;
    if (s.artPending) await this._rollArt();
    const mEntry = s.monster ? DataStore.get(s.monster) : null;
    if (s.crAuto) {
      const hasClass = s.class && s.class !== "none";
      s.cr = formatCR(mEntry && s.monsterMode === "base"
        ? (hasClass ? Math.max(mEntry.cr, suggestCR(s.level)) : mEntry.cr)
        : suggestCR(s.level));
    }
    const STEPLIST = this._steps();
    if (s.step !== "admin" && !STEPLIST.some(x => x.id === s.step)) s.step = "review";
    if (!s.visited.includes(s.step)) s.visited = [...s.visited, s.step];
    if (s.path === "monster") { s.speciesTab = "monsters"; s.monsterMode = "base"; }
    const step = s.step === "admin" ? ADMIN_STEP : (STEPLIST.find(x => x.id === s.step) ?? STEPS[0]);
    const activeIdx = STEPLIST.findIndex(x => x.id === s.step);

    const ctx = {
      state: s,
      step,
      steps: STEPLIST.map((st, i) => { const st8 = this._stepState(st.id); return { ...st, num: i + 1, active: st.id === s.step, done: st8 === "done", auto: st8 === "auto" }; }),
      stepNumber: activeIdx + 1,
      stepCount: STEPLIST.length,
      isFirst: activeIdx <= 0,
      isLast: activeIdx === STEPLIST.length - 1,
      quick: !s.detailed,
      canCreate: !!(s.species || s.monster || s.template || (s.class && s.class !== "none") || (s.background && s.background !== "none")),
      speciesRandom: !!(s.species || s.monster) && !s.speciesLocked,
      isMonsterPath: s.path === "monster",
      levels: Array.from({ length: 20 }, (_, i) => ({ value: i + 1, selected: i + 1 === Number(s.level) })),
      summary: {
        species: mEntry
          ? { name: s.monsterMode === "base" ? `${mEntry.name} (Basis)` : (profileById(s.speciesProfile)?.label ?? mEntry.name), img: mEntry.img }
          : DataStore.get(s.species),
        background: s.background === "none" ? { name: T("Kein Hintergrund"), img: "icons/svg/cancel.svg" } : DataStore.get(s.background),
        class: s.class === "none" ? { name: T("Keine Klasse"), img: "icons/svg/cancel.svg" } : DataStore.get(s.class)
      },
      isBasics: s.step === "basics",
      isShop: s.step === "shop",
      genderFixed: (() => { const g = s.monster && s.monsterMode === "species" ? profileById(s.speciesProfile)?.gender : null; return g ? T(g === "f" ? "weiblich" : "männlich") : null; })(),
      hasMerchant: !!merchantApi(),
      isFull: !!this._full,
      isAdmin: s.step === "admin",
      isProfession: s.step === "profession",
      isGrid: !!(step.kind || (s.step === "profession" && s.tplGroup === "free")),
      isChoices: s.step === "choices",
      isSpells: s.step === "spells",
      isEquipment: s.step === "equipment",
      isAbilities: s.step === "abilities",
      isReview: s.step === "review"
    };

    // Globaler Quellen-Filter (gilt für alle Schritte)
    const hiddenAll = new Set(s.hiddenSources ?? []);
    const allCounts = new Map();
    for (const type of ["race", "background", "class", "subclass", "feat", "spell", "monster"]) {
      for (const e of DataStore.list(type)) allCounts.set(e.badge, (allCounts.get(e.badge) ?? 0) + 1);
    }
    ctx.sources = [...allCounts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], "de"))
      .map(([label, count]) => ({ label, count, active: !hiddenAll.has(label) }));
    ctx.showSources = ctx.sources.length > 1;

    if (ctx.isBasics) {
      const idx = [];
      for (const e of DataStore.list("race").filter(e => !hiddenAll.has(e.badge))) idx.push({ name: e.name, img: e.img, type: T("Volk"), action: "select", kind: "race", uuid: e.uuid });
      for (const p of SPECIES_PROFILES) { const m = DataStore.findMonster(p, hiddenAll); if (m) idx.push({ name: p.label, img: m.img, type: "Monstervolk", action: "select", kind: "profile", uuid: m.uuid, profile: p.id }); }
      for (const t of this._allTemplates()) idx.push({ name: t.name, alt: t.nameEn, icon: t.icon, type: t.group === "archetype" ? T("Archetyp") : t.group === "custom" ? T("Eigene Vorlage") : T("Beruf"), action: "applyTemplate", id: t.id });
      for (const m of DataStore.list("monster").filter(m => !hiddenAll.has(m.badge))) idx.push({ name: m.name, img: m.img, type: `Monster · ${T("HG")} ${formatCR(m.cr)}`, action: "select", kind: "monster", uuid: m.uuid, path: "monster" });
      ctx.searchIndex = idx;
    }

    if (ctx.isShop) {
      const all = this._allTemplates();
      ctx.shopThemes = this._merchantThemes().map(th => {
        const roles = templatesForTheme(th.key, all);
        return { ...th, active: s.shop?.theme === th.key, roles: roles.slice(0, 4).map(t => t.name).join(", ") || T("Rolle frei wählen"),
          more: roles.length > 4 ? `+${roles.length - 4}` : "" };
      });
    }

    if (ctx.isProfession) {
      ctx.professionSpecies = (s.species || s.monster) ? ctx.summary.species : null;
      const all = this._allTemplates();
      const groups = [
        { id: "profession", label: "Berufe" }, { id: "archetype", label: "Kampf-Archetypen" }, { id: "custom", label: "Eigene" }
      ].map(g => ({ ...g, count: all.filter(t => t.group === g.id).length, active: g.id === s.tplGroup }));
      groups.push({ id: "free", label: T("Frei"), count: "", active: s.tplGroup === "free", icon: "fa-solid fa-sliders" });
      ctx.isFree = s.tplGroup === "free";
      const recent = game.settings.get(MODULE_ID, "recentTemplates") ?? [];
      ctx.recentTemplates = recent.map(id => all.find(t => t.id === id)).filter(Boolean).slice(0, 6);
      const clsName = id => DataStore.byIdentifier("class", [id])[0]?.name ?? id;
      ctx.tplGroups = groups;
      const inGroup = all.filter(t => t.group === s.tplGroup);
      ctx.tplCats = s.tplGroup === "custom" ? [] : TEMPLATE_CATEGORIES
        .map(c => ({ ...c, count: inGroup.filter(t => t.cats?.includes(c.id)).length, active: c.id === s.tplCat }))
        .filter(c => c.count);
      ctx.templates = inGroup.filter(t => !s.tplCat || s.tplGroup === "custom" || t.cats?.includes(s.tplCat))
        .sort((a, b) => a.name.localeCompare(b.name, "de"))
        .map(t => ({
          ...t, active: t.id === s.template, custom: t.group === "custom",
          sub: t.class ? `${clsName(t.class)} ${t.level?.[0]}${t.level?.[1] !== t.level?.[0] ? `–${t.level?.[1]}` : ""}`
            : `${T("ohne Klasse")}${t.cr ? ` · ${T("HG")} ${t.cr}` : ""}`
        }));
      if (s.shopFlow && s.shop?.theme) {
        const fit = templatesForTheme(s.shop.theme, all);
        ctx.shopBar = { name: this._merchantThemes().find(t => t.key === s.shop.theme)?.name ?? s.shop.theme };
        if (fit.length) {
          const ids = new Set(fit.map(t => t.id));
          ctx.tplCats = [];
          ctx.templates = all.filter(t => ids.has(t.id)).sort((a, b) => a.name.localeCompare(b.name, "de")).map(t => ({
            ...t, active: t.id === s.template, custom: t.group === "custom",
            sub: t.class ? `${clsName(t.class)} ${t.level?.[0]}${t.level?.[1] !== t.level?.[0] ? `–${t.level?.[1]}` : ""}`
              : `${T("ohne Klasse")}${t.cr ? ` · ${T("HG")} ${t.cr}` : ""}`
          }));
        }
      }
      ctx.activeTemplate = s.template ? all.find(t => t.id === s.template) : null;
    }
    if (ctx.isBasics || ctx.isAdmin) {
      ctx.species = DataStore.list("race").filter(e => !hiddenAll.has(e.badge)).map(e => {
        const w = Number(s.speciesWeights?.[e.identifier] ?? 1);
        return { id: e.identifier, name: e.name, img: e.img, weight: w, off: w === 0, high: w >= 3 };
      });
      ctx.speciesMonsters = SPECIES_PROFILES.map(p => ({ p, m: DataStore.findMonster(p, hiddenAll) })).filter(x => x.m).map(({ p, m }) => {
        const w = Number(s.speciesWeights?.[`profile:${p.id}`] ?? 0);
        return { id: `profile:${p.id}`, name: p.label, img: m.img, weight: w, off: w === 0, high: w >= 3 };
      });
    }
    ctx.templateLabel = s.templateLabel;
    if (ctx.isAdmin) ctx.admin = await this._prepareAdmin(hiddenAll);
    if (ctx.isReview) ctx.art = { token: s.tokenImg, portrait: s.portraitImg, key: this._artKey(),
      configured: !!(artConfig().species?.[this._artKey()]?.token || artConfig().species?.[this._artKey()]?.portrait) };
    ctx.activeSourceCount = ctx.sources.filter(x => x.active).length;

    if (step.kind === "race") {
      const hidden = hiddenAll;
      const profilesAvail = SPECIES_PROFILES.map(p => ({ p, m: DataStore.findMonster(p, hidden) })).filter(x => x.m);
      const monsters = DataStore.list("monster").filter(m => !hidden.has(m.badge));
      ctx.speciesTabs = [
        { id: "species", label: T("Völker"), icon: "fa-solid fa-person", count: DataStore.list("race").filter(e => !hidden.has(e.badge)).length },
        { id: "profiles", label: T("Monstervölker"), icon: "fa-solid fa-mask", count: profilesAvail.length },
        { id: "monsters", label: T("Alle Monster"), icon: "fa-solid fa-dragon", count: monsters.length }
      ].map(t => ({ ...t, active: t.id === s.speciesTab }));
      if (s.path === "monster") ctx.speciesTabs = null;
      ctx.isSpeciesTab = s.speciesTab === "species";
      if (mEntry) ctx.activeMonster = { name: mEntry.name, img: mEntry.img, isBase: s.monsterMode === "base",
        profileLabel: profileById(s.speciesProfile)?.label ?? null };
      if (s.speciesTab === "profiles") {
        ctx.monsterHint = T("Monstervölker übernehmen Größe, Typ, Bewegung, Sinne, Sprachen, Resistenzen und die Volksmerkmale des Monsters. Werte, Klasse und Hintergrund laufen nach den normalen Regeln. Der Würfel baut einen kompletten NSC nach dem Profil.");
        const cards = profilesAvail.map(({ p, m }) => ({
          uuid: m.uuid, name: p.label, img: m.img, type: "profile", profileId: p.id, badge: m.badge, canRoll: true,
          tags: [m.name, TYPE_LABEL(m.creatureType), SIZE_LABEL(m.size)].filter(Boolean),
          selected: s.monster === m.uuid && s.speciesProfile === p.id
        })).sort((a, b) => a.name.localeCompare(b.name, "de"));
        ctx.sections = [{ label: null, cards }];
        ctx.empty = !cards.length;
      } else if (s.speciesTab === "monsters") {
        ctx.monsterMode = s.monsterMode;
        if (s.path !== "monster") ctx.monsterHint = T("Diese Monster werden als Volk genutzt (Volksmerkmale, Werte nach Regeln). Einen Statblock abwandeln: Start → „Monster abwandeln“.");
        ctx.monsterModes = null && [
          { id: "species", label: T("Als Volk"), icon: "fa-solid fa-person", hint: T("Nur Volksmerkmale – Werte, Klasse und Hintergrund nach Regeln") },
          { id: "base", label: T("Als Basis"), icon: "fa-solid fa-dragon", hint: T("Statblock übernehmen und abwandeln – Klasse und Hintergrund kommen obendrauf") }
        ].map(m => ({ ...m, active: m.id === s.monsterMode }));
        const types = [...new Set(monsters.map(m => m.creatureType).filter(Boolean))].sort();
        ctx.monsterTypes = types.map(t => ({ id: t, label: TYPE_LABEL(t), active: t === s.monsterType }));
        const cards = monsters.filter(m => !s.monsterType || m.creatureType === s.monsterType).map(m => ({
          ...m, type: "monster",
          tags: [`${T("HG")} ${formatCR(m.cr)}`, TYPE_LABEL(m.creatureType), SIZE_LABEL(m.size)].filter(Boolean),
          selected: s.monster === m.uuid && !s.speciesProfile
        }));
        ctx.sections = [{ label: null, cards }];
        ctx.empty = !cards.length;
      }
      if (s.speciesTab !== "species") {
        const here = new Set((s.speciesTab === "profiles" ? profilesAvail.map(x => x.m) : DataStore.list("monster")).map(e => e.badge));
        ctx.gridSources = ctx.sources.filter(x => here.has(x.label));
        ctx.kind = s.speciesTab === "profiles" ? "profile" : "monster";
        ctx.searchValue = s.search[ctx.kind] ?? "";
      }
    }

    const gridKind = (s.step === "profession" && s.tplGroup === "free") ? s.freeSub : step.kind;
    if (gridKind && !(gridKind === "race" && s.speciesTab !== "species")) {
      const current = s[KIND_TO_FIELD[gridKind]];
      const all = DataStore.list(gridKind);
      const hidden = hiddenAll;
      // Nur Quellen anzeigen, die in diesem Schritt vorkommen (Filter bleibt global)
      const here = new Set(all.map(e => e.badge));
      ctx.gridSources = ctx.sources.filter(x => here.has(x.label));
      // Alphabetisch, nicht nach Kompendium gruppiert
      const cards = all.filter(e => !hidden.has(e.badge))
        .map(e => ({ ...e, tags: cardTags(e), selected: e.uuid === current }))
        .sort((a, b) => a.name.localeCompare(b.name, "de"));
      ctx.sections = [{ label: null, cards }];
      if (gridKind === "background" || gridKind === "class") {
        ctx.sections.unshift({
          label: "Ohne",
          cards: [{
            uuid: "none", type: gridKind, none: true, badge: "",
            name: gridKind === "class" ? T("Keine Klasse") : T("Kein Hintergrund"),
            tags: [gridKind === "class" ? T("Statblock-NSC") : T("Nur Volk")],
            selected: current === "none"
          }]
        });
      }
      ctx.kind = gridKind;
      ctx.searchValue = s.search[gridKind] ?? "";
      ctx.empty = !cards.length;
      if (s.step === "profession") ctx.freeSubs = [
        { id: "background", label: T("Hintergrund"), icon: "fa-solid fa-scroll", value: ctx.summary.background?.name },
        { id: "class", label: T("Klasse"), icon: "fa-solid fa-hat-wizard", value: ctx.summary.class?.name }
      ].map(x => ({ ...x, active: x.id === s.freeSub }));
    }

    if (ctx.canCreate || ctx.isChoices || ctx.isSpells || ctx.isEquipment || ctx.isAbilities || ctx.isReview) {
      const pv = await this._getPreview();
      ctx.warnings = pv.warnings;
      ctx.steps = STEPLIST.map((st, i) => { const st8 = this._stepState(st.id); return { ...st, num: i + 1, active: st.id === s.step, done: st8 === "done", auto: st8 === "auto" }; });
      if (ctx.isChoices || ctx.isSpells) {
        const wantSpell = ctx.isSpells;
        ctx.choices = pv.choices.filter(c => !!c.isSpell === wantSpell).map(c => this._formatSpec(c));
        ctx.openCount = ctx.choices.filter(c => c.count && !c.done).length;
        ctx.noChoices = !ctx.choices.length;
      }
      const hub = ctx.isReview && !s.detailed;
      if (ctx.isEquipment || hub) ctx.equip = this._prepareEquipment(pv, hiddenAll);
      if (ctx.isAbilities || hub) ctx.abil = this._prepareAbilities(pv);
      if (ctx.isReview) ctx.review = this._prepareReview(pv.actor);
      if (ctx.isReview) ctx.extras = this._prepareExtras(pv, hiddenAll);
      if (ctx.isReview) {
        const isDivine = pv.actor.items.some(i => i.type === "class" && ["cleric", "paladin", "druid"].includes(i.system.identifier));
        const sub = pv.actor.items.find(i => i.type === "subclass");
        ctx.faith = {
          show: true,
          hasPantheon: deities().length > 0, isDivine,
          deities: [{ value: "", label: T("— keine —") }, ...deities().map(d => ({ value: d.deity, label: d.area ? `${d.deity} – ${d.area}` : d.deity, selected: d.deity === s.deity }))],
          hasFactions: factionActors().length > 0,
          factions: [{ value: "", label: T("— keine —") }, ...factionActors().map(a => ({ value: a.uuid, label: a.name, selected: a.uuid === s.factionUuid }))],
          deity: s.deity, area: s.deityArea, domain: isDivine ? sub?.name : null
        };
        ctx.shopSection = this._prepareShopSection();
      }
      if (hub) {
        const pack = wantSpell => {
          const choices = pv.choices.filter(c => !!c.isSpell === wantSpell).map(c => this._formatSpec(c));
          return { choices, openCount: choices.filter(c => c.count && !c.done).length, noChoices: !choices.length, total: choices.length };
        };
        ctx.hub = { choices: pack(false), spells: pack(true), open: this._ui.open ?? {} };
        ctx.hub.abilLine = Object.entries(pv.actor.system.abilities ?? {}).map(([k, a]) => `${k.toUpperCase()} ${a.value}`).join(" · ");
        ctx.hub.equipLine = `RK ${ctx.equip?.ac ?? "?"} · ${ctx.equip?.equipped?.length ?? 0} angelegt · ${ctx.equip?.gold ?? 0} GM`;
        const spellCount = pv.actor.items.filter(i => i.type === "spell").length;
        ctx.hub.spellLine = spellCount ? T("{n} Zauber", { n: spellCount }) : T("keine Zauber");
      }
      // Live-Statblock in der Seitenleiste
      const a = pv.actor;
      ctx.live = {
        token: s.tokenImg || a.prototypeToken?.texture?.src || a.img, name: a.name,
        line: [ctx.summary.species?.name, s.templateLabel || (s.class && s.class !== "none" ? `${ctx.summary.class?.name} ${s.level}` : null)].filter(Boolean).join(" · "),
        ac: a.system.attributes?.ac?.value ?? "?", hp: a.system.attributes?.hp?.max ?? "?",
        cr: formatCR(Number(a.system.details?.cr) || 0),
        open: pv.choices.filter(c => !c.optional && c.count && c.options.length && (s.choices[c.key]?.length ?? 0) < Math.min(c.count, c.options.length)).length
      };
      if (pv.monster) {
        const m = DataStore.get(pv.monster.uuid);
        ctx.monsterInfo = {
          ...pv.monster, isBase: pv.monster.mode === "base", img: m?.img, formula: m?.hpFormula, hpRoll: s.hpRoll,
          profileLabel: profileById(pv.monster.profile)?.label ?? null
        };
      }
    }

    if (s.detail) ctx.detail = await this._prepareDetail(s.detail);
    return ctx;
  }

  _priority() {
    const base = abilityPriority(DataStore.get(this.gen.class));
    return this.gen.abilityPriority?.length ? [...new Set([...this.gen.abilityPriority, ...base])] : base;
  }

  /* ---------------- Ablauf ---------------- */

  _steps() {
    const s = this.gen;
    const ids = [...(s.detailed ? DETAIL_IDS : QUICK_IDS)];
    if (s.shopFlow) ids.splice(1, 0, "shop");
    return ids.map(id => {
      const st = id === "shop" ? SHOP_STEP : STEPS.find(x => x.id === id);
      return (id === "species" && s.path === "monster") ? { ...st, ...MONSTER_STEP } : st;
    });
  }

  _stepState(id) {
    const s = this.gen;
    if (!this._isDone(id)) return "open";
    if (["abilities", "choices", "spells", "equipment"].includes(id) && !s.visited.includes(id)) return "auto";
    if (id === "profession" && !s.template && !s.background && !s.class) return "auto";
    return "done";
  }

  /* ---------------- Talente & Merkmale ---------------- */

  _prepareExtras(pv, hidden) {
    const s = this.gen;
    const CATS = [
      { id: "origin", label: T("Herkunft") }, { id: "general", label: T("Allgemein") }, { id: "fightingStyle", label: T("Kampfstil") },
      { id: "epicBoon", label: "Epic Boon" }, { id: "dragonmark", label: T("Drachenmal") }, { id: "other", label: T("Sonstige") }
    ];
    const feats = DataStore.list("feat").filter(f => f.subtype === "feat" && !hidden.has(f.badge));
    const catOf = f => CATS.some(c => c.id === f.featSubtype) ? f.featSubtype : "other";
    const have = new Set(pv.actor.items.map(i => i.name));
    const level = Number(s.level) || 1;
    const featCats = CATS.map(c => ({ ...c, count: feats.filter(f => catOf(f) === c.id).length, active: c.id === s.featCat })).filter(c => c.count);
    const featRows = feats.filter(f => catOf(f) === s.featCat).sort((a, b) => a.name.localeCompare(b.name, "en")).map(f => ({
      uuid: f.uuid, name: f.name, img: f.img, badge: f.badge,
      prereq: f.prereqLevel ? T("Stufe {n}+", { n: f.prereqLevel }) : "", prereqWarn: f.prereqLevel && f.prereqLevel > level && !!(s.class && s.class !== "none"),
      selected: s.extraFeats.includes(f.uuid), owned: !s.extraFeats.includes(f.uuid) && have.has(f.name)
    }));
    const lib = featureLibrary();
    let featureRows = null;
    if (lib) {
      featureRows = lib.filter(f => s.featureFilter === "all" || (s.featureFilter === "passive" ? f.passive : !f.passive)).map(f => ({
        key: f.key, name: f.name, img: f.img, uuid: f.uuid, activation: f.activation,
        monsters: f.monsters.slice(0, 3).join(", ") + (f.monsters.length > 3 ? ` +${f.monsters.length - 3}` : ""),
        selected: s.extraFeatures.includes(f.key), owned: !s.extraFeatures.includes(f.key) && have.has(f.data?.name)
      }));
    }
    const chosen = [
      ...s.extraFeats.map(u => ({ kind: "feat", id: u, name: DataStore.get(u)?.name ?? "?", img: DataStore.get(u)?.img })),
      ...s.extraFeatures.map(k => { const f = lib?.find(x => x.key === k); return { kind: "feature", id: k, name: f?.name ?? k, img: f?.img }; })
    ];
    return {
      tabs: [{ id: "feats", label: "Talente", icon: "fa-solid fa-medal" }, { id: "features", label: "Monster-Merkmale", icon: "fa-solid fa-dragon" }]
        .map(t => ({ ...t, active: t.id === s.extraTab })),
      isFeats: s.extraTab === "feats", featCats, featRows,
      libLoaded: !!lib, featureRows, featureCount: lib?.length ?? 0,
      featureFilters: [{ id: "all", label: "Alle" }, { id: "passive", label: "Passiv" }, { id: "active", label: "Aktiv" }].map(f => ({ ...f, active: f.id === s.featureFilter })),
      chosen, line: chosen.length ? T("{f} Talent(e) · {m} Merkmal(e)", { f: s.extraFeats.length, m: s.extraFeatures.length }) : T("keine zusätzlichen"),
      open: this._ui.open?.extras
    };
  }

  /* ---------------- Verwaltung ---------------- */

  async _prepareAdmin(hidden) {
    const cfg = artConfig();
    const rows = DataStore.list("race").filter(e => !hidden.has(e.badge)).map(e => ({ key: e.identifier, name: e.name, img: e.img }));
    for (const p of SPECIES_PROFILES) {
      const m = DataStore.findMonster(p, hidden);
      if (m) rows.push({ key: `profile:${p.id}`, name: p.label, img: m.img, monster: true });
    }
    const label = sc => `${sc.m.length} m · ${sc.f.length} w · ${sc.n.length} neutral`;
    await Promise.all(rows.map(async r => {
      const c = cfg.species?.[r.key] ?? {};
      r.token = c.token ?? ""; r.portrait = c.portrait ?? "";
      if (r.token) {
        const sc = await scanFolder(r.token, cfg.source);
        const total = sc.m.length + sc.f.length + sc.n.length;
        r.tokenInfo = total ? label(sc) : T("keine Bilder gefunden"); r.tokenEmpty = !total;
        r.preview = sc.m[0] ?? sc.f[0] ?? sc.n[0] ?? null;
      }
      if (r.portrait) {
        const sc = await scanFolder(r.portrait, cfg.source);
        const total = sc.m.length + sc.f.length + sc.n.length;
        r.portraitInfo = total ? label(sc) : T("keine Bilder gefunden"); r.portraitEmpty = !total;
      }
    }));
    const lists = game.settings.get(MODULE_ID, "nameLists") ?? {};
    const mkCulture = (key, label, c, extra = {}) => {
      const parts = [["male", T("Vornamen männlich")], ["female", T("Vornamen weiblich")], ["family", T("Familiennamen")], ["epithet", T("Beinamen")], ["clan", T("Clannamen")]].map(([p, l]) => ({
        p, label: l, field: `${key}.${p}`, value: lists[key]?.[p] ?? "", count: parseNameList(lists[key]?.[p]).length
      }));
      const builtIn = { male: true, female: true, family: !!c.family, epithet: true, clan: !!c.clan };
      parts.forEach(x => { x.builtIn = builtIn[x.p]; });
      return {
        key, label, parts, total: parts.reduce((a, x) => a + x.count, 0),
        epithetChance: lists[key]?.epithetChance ?? (c.epithetChance ?? 20),
        clanChance: lists[key]?.clanChance ?? (c.clanChance ?? 50),
        familyChance: lists[key]?.familyChance ?? (c.familyChance ?? 100),
        clanBuiltIn: !!c.clan, clanWord: lists[key]?.clanWord ?? "", clanWordDefault: c.clanWord ?? T("vom Clan"), ...extra
      };
    };
    const cultures = Object.entries(NAME_CULTURES).filter(([k]) => k !== "monster").map(([key, c]) => mkCulture(key, c.label, c));
    const monsterCultures = SPECIES_PROFILES.filter(p => DataStore.findMonster(p, hidden)).map(p => {
      const baseKey = PROFILE_NAME_BASE[p.id] ?? "monster";
      const base = NAME_CULTURES[baseKey];
      const c = { ...base, ...PROFILE_DEFAULTS, ...(PROFILE_NAME_BASE[p.id] ? { familyChance: base.familyChance } : {}) };
      return mkCulture(`profile:${p.id}`, p.label, c, {
        img: DataStore.findMonster(p, hidden)?.img,
        hint: p.names?.length ? `Eingebaut: ${p.names.slice(0, 5).join(", ")} …` : `Eingebaut: ${base.label}-Namen`
      });
    });
    const custom = (game.settings.get(MODULE_ID, "customTemplates") ?? []).map(t => ({
      id: t.id, name: t.name, sub: [DataStore.byIdentifier("class", [t.class])[0]?.name ?? (t.class ? t.class : T("ohne Klasse")), t.level?.[0]].filter(Boolean).join(" ")
    }));
    return {
      base: cfg.base ?? "", ring: !!cfg.ring, rows, configured: rows.filter(r => r.token || r.portrait).length,
      cultures, monsterCultures, custom, folderName: game.settings.get(MODULE_ID, "folderName") ?? "",
      pantheonText: (game.settings.get(MODULE_ID, "pantheon") ?? []).map(d => d.domain ? `${d.name} | ${d.domain}` : d.name).join("\n"),
      pantheonCount: (game.settings.get(MODULE_ID, "pantheon") ?? []).length,
      factionCount: factionActors().length,
      nameFormat: game.settings.get(MODULE_ID, "nameFormat") || DEFAULT_NAME_FORMAT,
      formatExample: formatName(game.settings.get(MODULE_ID, "nameFormat") || DEFAULT_NAME_FORMAT, { given: "Alrik", epithet: "the Bearkiller", family: "Lantos", clan: "Loveland", clanWord: T("vom Clan") }),
      formatExampleShort: formatName(game.settings.get(MODULE_ID, "nameFormat") || DEFAULT_NAME_FORMAT, { given: "Alrik", family: "Lantos" })
    };
  }

  async _saveArt(mutate) {
    const cfg = foundry.utils.deepClone(game.settings.get(MODULE_ID, "artConfig") ?? {});
    cfg.species ??= {};
    mutate(cfg);
    for (const [k, v] of Object.entries(cfg.species)) if (!v?.token && !v?.portrait) delete cfg.species[k];
    await game.settings.set(MODULE_ID, "artConfig", cfg);
    clearArtCache();
    this.gen.artPending = !!(this.gen.species || this.gen.monster);
    this.render();
  }

  /* ---------------- Vorlagen ---------------- */

  _allTemplates() {
    const custom = (game.settings.get(MODULE_ID, "customTemplates") ?? []).map(t => ({ ...t, group: "custom" }));
    return [...TEMPLATES, ...custom];
  }

  _pickSpecies() {
    const hidden = new Set(this.gen.hiddenSources ?? []);
    const pool = DataStore.list("race").filter(e => !hidden.has(e.badge))
      .map(e => ({ kind: "species", entry: e, w: Math.max(0, Number(this.gen.speciesWeights?.[e.identifier] ?? 1)) }));
    for (const p of SPECIES_PROFILES) {
      const w = Math.max(0, Number(this.gen.speciesWeights?.[`profile:${p.id}`] ?? 0));
      if (!w) continue;
      const m = DataStore.findMonster(p, hidden);
      if (m) pool.push({ kind: "profile", profile: p, monster: m, w });
    }
    if (!pool.length) return null;
    const total = pool.reduce((a, x) => a + x.w, 0);
    if (total <= 0) return sample(pool, 1)[0];
    let r = Math.random() * total;
    for (const x of pool) { r -= x.w; if (r <= 0) return x; }
    return pool.at(-1);
  }

  _ensureGender() {
    const s = this.gen;
    const fixed = s.monster && s.monsterMode === "species" ? profileById(s.speciesProfile)?.gender : null;
    if (fixed) return (s.gender = fixed);
    if (!s.gender) s.gender = (s.nameGender === "m" || s.nameGender === "f") ? s.nameGender : (Math.random() < 0.5 ? "m" : "f");
    return s.gender;
  }

  /** Volk hat sich geändert: Geschlecht, Bilder neu */
  _speciesChanged() {
    Object.assign(this.gen, { gender: null, tokenImg: null, portraitImg: null, artPending: true });
  }

  _artKey() {
    const s = this.gen;
    if (s.monster) {
      if (s.monsterMode === "species" && s.speciesProfile) return `profile:${s.speciesProfile}`;
      return null;   // Monster-Basis behält das eigene Bild
    }
    return DataStore.get(s.species)?.identifier ?? null;
  }

  async _rollArt(exclude = new Set()) {
    const s = this.gen;
    s.artPending = false;
    const key = this._artKey();
    if (!key) { s.tokenImg = null; s.portraitImg = null; return; }
    this._ensureGender();
    const { token, portrait } = await pickArt(key, s.gender, exclude);
    s.tokenImg = token;
    s.portraitImg = portrait;
  }

  /** Namen passend zu Volk/Monster/Beruf würfeln */
  _rollName() {
    const s = this.gen;
    this._ensureGender();
    const prof = s.monster && s.monsterMode === "species" ? profileById(s.speciesProfile) : null;
    const monster = s.monster ? DataStore.get(s.monster) : null;
    let species = monster ? (prof?.id ?? monster.name) : DataStore.get(s.species)?.identifier;
    // PHB-Elf mit Drow-Abstammung → Drow-Namen
    if (species === "elf" && this._preview?.actor?.items?.some(i => /drow/i.test(i.name))) species = "drow";
    const n = generateName({ species, gender: s.gender, template: s.template, profileNames: prof?.names ?? null, profileId: prof?.id ?? null });
    s.name = n.full;
    s.tokenName = n.short;
    s.nameFromProfile = true;
  }

  _maybeRollName() {
    if (this.gen.autoNames && (!this.gen.name || this.gen.nameFromProfile)) this._rollName();
  }

  _setSpeciesPick(pick) {
    const s = this.gen;
    this._speciesChanged();
    if (s.nameFromProfile) s.name = "";
    Object.assign(s, { ...MONSTER_FIELDS, species: null, speciesLocked: false });
    if (!pick) return;
    if (pick.kind === "species") s.species = pick.entry.uuid;
    else Object.assign(s, { monster: pick.monster.uuid, monsterMode: "species", speciesProfile: pick.profile.id });
  }

  _resolveEquipment(list) {
    const hidden = new Set(this.gen.hiddenSources ?? []);
    const found = [], missing = [];
    for (const token of list ?? []) {
      const e = DataStore.findItem(token, undefined, hidden);
      e ? found.push(e.uuid) : missing.push(token.split("|")[0]);
    }
    this.gen.extraItems = found;
    this.gen.templateMissing = missing;
  }

  async _applyPackages(ownEquipment, fixed = null) {
    const pv = await this._getPreview();
    for (const src of pv.equipment?.sources ?? []) {
      if (fixed && fixed[src.key] !== undefined) this.gen.equipPkg[src.key] = fixed[src.key];
      else if (ownEquipment) {
        // eigene Ausrüstung → Gold-Paket statt Standard-Paket
        const g = src.packages.find(p => p.goldOnly);
        if (g) this.gen.equipPkg[src.key] = g.index;
      }
    }
  }

  /** Volks-Profil komplett anwenden (Baustein 3) */
  async _applyProfile(profile, { navigate = true, vary = false } = {}) {
    const s = this.gen;
    const hidden = new Set(s.hiddenSources ?? []);
    const m = DataStore.findMonster(profile, hidden) ?? DataStore.findMonster(profile);
    if (!m) { ui.notifications.warn(T("Kein passendes Monster für „{name}“ in den Kompendien.", { name: profile.label })); return false; }
    Object.assign(s, { ...MONSTER_FIELDS, monster: m.uuid, monsterMode: "species", speciesProfile: profile.id, species: null,
      template: null, templateLabel: "", prefs: null, profileRolled: true, speciesLocked: true });
    this._speciesChanged();
    const clsId = sample(profile.classes?.length ? profile.classes : ["none"], 1)[0];
    s.class = clsId === "none" ? "none"
      : (DataStore.byIdentifier("class", [clsId], hidden)[0] ?? DataStore.byIdentifier("class", [clsId])[0])?.uuid ?? "none";
    const bgs = DataStore.byIdentifier("background", profile.backgrounds, hidden);
    s.background = bgs.length ? sample(bgs, 1)[0].uuid : "none";
    const [lo, hi] = profile.level ?? [1, 4];
    s.level = lo + Math.floor(Math.random() * (hi - lo + 1));
    s.crAuto = true;
    s.abilityPriority = profile.abilities ?? null;
    if (vary) {
      s.abilityMethod = "roll";
      s.pool = Array.from({ length: 6 }, roll4d6);
      s.baseScores = this._defaultScores("roll");
    } else { s.abilityMethod = "auto"; s.baseScores = null; s.pool = null; }
    s.extraSkills = [...(profile.skills ?? [])];
    this._resolveEquipment(profile.equipment);
    this._rollName();
    s.choices = {};
    s.equipPkg = {};
    await this._fillOpenChoices();
    await this._applyPackages(!!profile.equipment?.length);
    if (navigate) { s.step = "review"; s.detail = null; this._resetScroll(); }
    return true;
  }

  async _applyTemplate(tpl, { navigate = true, vary = false } = {}) {
    const s = this.gen;
    const hidden = new Set(s.hiddenSources ?? []);
    s.template = tpl.id;
    s.templateLabel = tpl.name;
    // Gewähltes Volk bleibt; ohne Volk wird nach Völker-Häufigkeit gewürfelt
    if (!(s.species || s.monster)) this._setSpeciesPick(this._pickSpecies());
    if (vary || !s.name) this._maybeRollName();
    const bgs = DataStore.byIdentifier("background", tpl.background, hidden);
    s.background = bgs.length ? sample(bgs, 1)[0].uuid : "none";
    if (tpl.class) {
      const c = DataStore.byIdentifier("class", [tpl.class], hidden)[0] ?? DataStore.byIdentifier("class", [tpl.class])[0];
      s.class = c?.uuid ?? "none";
    } else s.class = "none";
    const [lo, hi] = tpl.level ?? [1, 1];
    s.level = lo + Math.floor(Math.random() * (hi - lo + 1));
    if (tpl.cr) { s.cr = String(tpl.cr); s.crAuto = false; } else s.crAuto = true;
    s.abilityPriority = tpl.abilities ?? null;
    if (vary) {
      s.abilityMethod = "roll";
      s.pool = Array.from({ length: 6 }, roll4d6);
      s.baseScores = this._defaultScores("roll");
    } else { s.abilityMethod = "auto"; s.baseScores = null; s.pool = null; }
    s.extraSkills = [...(tpl.skills ?? [])];
    this._resolveEquipment(tpl.equipment);
    s.prefs = { feats: tpl.feats ?? [], spells: tpl.spells ?? [], spellSchools: tpl.spellSchools ?? [], subclass: tpl.subclass ?? [] };
    s.deity = tpl.deity ?? null;
    s.deityArea = tpl.domainHint ?? "";
    this._syncShop(tpl, vary);
    // Zusätzliche Talente der Vorlage, nur wenn im Kompendium vorhanden
    s.extraFeats = (tpl.extraFeats ?? []).map(n => DataStore.findItem(n, ["feat"], hidden)?.uuid).filter(Boolean);
    s.choices = {};
    s.equipPkg = {};
    await this._fillOpenChoices();
    await this._applyPackages(!!tpl.equipment?.length, tpl.equipPkg);
    if (navigate) {
      s.step = "review";
      s.detail = null; this._resetScroll();
    }
  }

  /* ---------------- Händler (impcraft-merchant) ---------------- */

  _merchantThemes() {
    const api = merchantApi();
    if (!api?.listThemes) return [];
    try { return api.listThemes() ?? []; } catch (err) { console.error(`${MODULE_ID} | Händler-Themes nicht lesbar`, err); return []; }
  }

  /** Laden-Daten zur gewählten Rolle passend halten. */
  _syncShop(tpl, vary = false) {
    const s = this.gen;
    if (!merchantApi()) { s.shop = null; return; }
    const theme = (s.shopFlow && s.shop?.theme) || themeForTemplate(tpl?.id);
    if (!theme) { if (!s.shopFlow) s.shop = null; return; }
    if (!s.shop || (!s.shop.themeManual && s.shop.theme !== theme)) {
      s.shop = { enabled: !!s.shopFlow, theme, template: "", name: rollShopName(theme), open: !!s.shopFlow, themeManual: !!s.shopFlow, settlement: this._shopSettlement() };
    } else if (vary) s.shop.name = rollShopName(s.shop.theme);
  }

  /** Ortsgrößen des Händler-Moduls (ab 0.12.0); ältere Versionen kennen sie nicht → leer. */
  _merchantSettlements() {
    const api = merchantApi();
    if (typeof api?.listSettlements !== "function") return [];
    try { return api.listSettlements() ?? []; } catch { return []; }
  }

  /** Zuletzt gewählte Ortsgröße (bleibt für die nächsten Händler stehen), sonst Stadt. */
  _shopSettlement() {
    const keys = this._merchantSettlements().map(x => x.key);
    if (!keys.length) return "";
    return this._lastSettlement !== undefined && (this._lastSettlement === "" || keys.includes(this._lastSettlement)) ? this._lastSettlement
      : (keys.includes("town") ? "town" : keys[0]);
  }

  _prepareShopSection() {
    const s = this.gen;
    const api = merchantApi();
    if (!api || !s.shop) return null;
    const themes = this._merchantThemes();
    const th = themes.find(t => t.key === s.shop.theme) ?? themes[0];
    let tpls = [];
    try { tpls = api.listMerchantTemplates?.() ?? []; } catch { tpls = []; }
    const settlements = this._merchantSettlements();
    if (settlements.length && s.shop.settlement === undefined) s.shop.settlement = this._shopSettlement();
    const setName = settlements.find(x => x.key === s.shop.settlement)?.name;
    return {
      ...s.shop,
      themeName: th?.name ?? s.shop.theme,
      ground: th?.ground ?? "#0D1729",
      services: (th?.serviceNames ?? []).join(", "),
      themes: themes.map(t => ({ value: t.key, label: t.name, selected: t.key === s.shop.theme })),
      templates: [{ value: "", label: T("— keine (Theme-Standard) —") }, ...tpls.map(t => ({ value: t.id, label: t.name, selected: t.id === s.shop.template }))],
      hasTemplates: tpls.length > 0,
      hasSettlements: settlements.length > 0,
      settlements: [{ value: "", label: T("— keine (Lager bleibt leer) —") }, ...settlements.map(x => ({ value: x.key, label: x.name, selected: x.key === s.shop.settlement }))],
      summary: s.shop.enabled ? [th?.name ?? s.shop.theme, setName, s.shop.name].filter(Boolean).join(" · ") : T("wird kein Händler")
    };
  }

  async _joinFaction(actor) {
    try {
      const faction = await fromUuid(this.gen.factionUuid);
      if (faction?.type !== "faction") return;
      await faction.system.addMember(actor);
    } catch (err) {
      console.error(`${MODULE_ID} | Fraktions-Mitgliedschaft fehlgeschlagen`, err);
      ui.notifications.warn(T("„{name}“ konnte nicht als Mitglied eingetragen werden – Details in der Konsole (F12).", { name: actor.name }));
    }
  }

  async _makeMerchant(actor) {
    const s = this.gen;
    const api = merchantApi();
    if (!api || !s.shop?.enabled) return false;
    try {
      const opts = { theme: s.shop.theme, template: s.shop.template || null, shopName: s.shop.name };
      // Sortiment passend zur Ortsgröße gleich mit auswürfeln (Händler ab 0.12.0)
      if (s.shop.settlement && typeof api.listSettlements === "function") opts.settlement = s.shop.settlement;
      await api.createMerchant(actor, opts);
      return true;
    } catch (err) {
      console.error(`${MODULE_ID} | Händler konnte nicht eingerichtet werden`, err);
      ui.notifications.warn(T("Laden für „{name}“ konnte nicht eingerichtet werden – Details in der Konsole (F12).", { name: actor.name }));
      return false;
    }
  }

  /* ---------------- Verwaltung: Pantheon, Export/Import ---------------- */

  static async _onAdminSavePantheon() {
    const ta = this.element.querySelector(".nscg-pantheon");
    const list = (ta?.value ?? "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
      const [name, ...rest] = l.split("|");
      return { name: name.trim(), domain: rest.join("|").trim() };
    }).filter(d => d.name);
    await game.settings.set(MODULE_ID, "pantheon", list);
    ui.notifications.info(T("Pantheon gespeichert: {n} Gottheit(en).", { n: list.length }));
    this.render();
  }

  static _onAdminExport() {
    const world = Object.fromEntries(EXPORT_WORLD.map(k => [k, game.settings.get(MODULE_ID, k)]));
    const client = Object.fromEntries(EXPORT_CLIENT.map(k => [k, game.settings.get(MODULE_ID, k)]));
    const data = { module: MODULE_ID, version: game.modules.get(MODULE_ID)?.version, exported: new Date().toISOString(), world, client };
    const stamp = new Date().toISOString().slice(0, 10);
    foundry.utils.saveDataToFile(JSON.stringify(data, null, 2), "application/json", `nscgenerator-${game.world.id}-${stamp}.json`);
  }

  static async _onAdminImport() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = ".json,application/json";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      let data;
      try { data = JSON.parse(await file.text()); } catch { return ui.notifications.error(T("Die Datei ist kein gültiges JSON.")); }
      if (!data?.world && !data?.client) return ui.notifications.error(T("Keine NSC-Generator-Daten in der Datei gefunden."));
      const mode = await foundry.applications.api.DialogV2.wait({
        window: { title: T("NSC-Generator · Import") },
        content: `<p>${T("Wie sollen die Daten aus {file} übernommen werden?", { file: `<strong>${foundry.utils.escapeHTML(file.name)}</strong>` })}</p>
          <p><strong>${T("Ergänzen")}:</strong> ${T("Bestehendes bleibt, Neues kommt dazu (gleiche Einträge werden überschrieben).")}<br><strong>${T("Ersetzen")}:</strong> ${T("Die Bereiche aus der Datei ersetzen deine jetzigen komplett.")}</p>`,
        buttons: [{ action: "merge", label: T("Ergänzen"), default: true }, { action: "replace", label: T("Ersetzen") }, { action: "cancel", label: T("Abbrechen") }],
        rejectClose: false
      });
      if (!mode || mode === "cancel") return;
      let n = 0;
      const apply = async (keys, src) => {
        for (const k of keys) {
          if (src?.[k] === undefined) continue;
          const cur = game.settings.get(MODULE_ID, k);
          let val = src[k];
          if (mode === "merge") {
            if (Array.isArray(cur) && Array.isArray(val)) {
              const keyOf = e => e?.id ?? e?.name ?? JSON.stringify(e);
              const map = new Map(cur.map(e => [keyOf(e), e]));
              for (const e of val) map.set(keyOf(e), e);
              val = [...map.values()];
            } else if (cur && typeof cur === "object" && val && typeof val === "object") {
              val = foundry.utils.mergeObject(foundry.utils.deepClone(cur), val, { inplace: false });
            }
          }
          await game.settings.set(MODULE_ID, k, val);
          n++;
        }
      };
      if (game.user.isGM) await apply(EXPORT_WORLD, data.world);
      await apply(EXPORT_CLIENT, data.client);
      clearArtCache();
      this.gen.speciesWeights = { ...(game.settings.get(MODULE_ID, "speciesWeights") ?? {}) };
      ui.notifications.info(T("Import abgeschlossen: {n} Bereich(e) übernommen.", { n }));
      this.render();
    });
    input.click();
  }

  /** Geschlecht auf der Startseite: zufällig / männlich / weiblich (gleiche Einstellung wie unter Standards). */
  static _onSetGender(event, target) {
    const g = target.dataset.gender;
    if (!["random", "m", "f"].includes(g)) return;
    this.gen.nameGender = g;
    game.settings.set(MODULE_ID, "nameGender", g);
    this.gen.gender = null;
    if (this.gen.nameFromProfile) this._rollName();
    this.gen.artPending = true;
    this.render();
  }

  static _onStartShop() {
    const s = this.gen;
    if (s.path === "monster") Object.assign(s, { ...MONSTER_FIELDS });
    Object.assign(s, { path: "npc", speciesTab: "species", shopFlow: true, step: "shop", detail: null });
    if (s.tplGroup === "free") s.tplGroup = "profession";
    if (s.shop) Object.assign(s.shop, { enabled: true, open: true });
    this._resetScroll(); this.render();
  }

  static _onPickShopTheme(event, target) {
    const s = this.gen;
    const theme = target.dataset.theme;
    s.shopFlow = true;
    s.shop = { enabled: true, theme, template: "", name: rollShopName(theme), open: true, themeManual: true, settlement: this._shopSettlement() };
    s.step = (s.species || s.monster) ? "profession" : "species";
    this._resetScroll(); this.render();
  }

  static _onToggleShopEnabled() {
    const sh = this.gen.shop; if (!sh) return;
    sh.enabled = !sh.enabled; sh.open = true;
    this.render();
  }

  static _onToggleShopOpen() {
    const sh = this.gen.shop; if (!sh) return;
    sh.open = !sh.open;
    this.render();
  }

  static _onRerollShopName() {
    const sh = this.gen.shop; if (!sh) return;
    sh.name = rollShopName(sh.theme);
    this.render();
  }

  static _onEndShopFlow() {
    this.gen.shopFlow = false;
    this.render();
  }

  /* ---------------- Fenster / Vollbild ---------------- */

  static _onToggleFullscreen() { this._setFullscreen(!this._full); }

  _setFullscreen(on, save = true) {
    this._full = on;
    if (on) {
      this._restorePos ??= { left: this.position.left, top: this.position.top, width: this.position.width, height: this.position.height };
      this.setPosition({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });
    } else if (this._restorePos) {
      this.setPosition(this._restorePos);
      this._restorePos = null;
    }
    this.element?.classList.toggle("nscg-full", on);
    const btn = this.element?.querySelector("[data-action='toggleFullscreen']");
    if (btn) {
      btn.classList.toggle("fa-expand", !on);
      btn.classList.toggle("fa-compress", on);
      btn.dataset.tooltip = on ? "Fenster" : "Vollbild";
      btn.setAttribute("aria-label", btn.dataset.tooltip);
    }
    if (save) game.settings.set(MODULE_ID, "fullscreen", on);
  }

  async _renderFrame(options) {
    const frame = await super._renderFrame(options);
    const header = frame.querySelector(".window-header");
    if (header && !header.querySelector("[data-action='toggleFullscreen']")) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "header-control icon fa-solid fa-expand";
      b.dataset.action = "toggleFullscreen";
      b.dataset.tooltip = "Vollbild";
      b.setAttribute("aria-label", "Vollbild");
      header.insertBefore(b, header.querySelector("[data-action='close']"));
    }
    return frame;
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender?.(context, options);
    this._onWinResize = () => { if (this._full) this.setPosition({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }); };
    window.addEventListener("resize", this._onWinResize);
    if (game.settings.get(MODULE_ID, "fullscreen")) this._setFullscreen(true, false);
  }

  _onClose(options) {
    if (this._onWinResize) window.removeEventListener("resize", this._onWinResize);
    this._full = false; this._restorePos = null;
    super._onClose?.(options);
  }

  _defaultScores(method) {
    const pr = this._priority();
    const out = {};
    if (method === "pointbuy") { for (const k of Object.keys(CONFIG.DND5E.abilities)) out[k] = 8; return out; }
    const pool = method === "roll" ? [...this.gen.pool].sort((a, b) => b - a) : STANDARD_ARRAY;
    pr.forEach((k, i) => { out[k] = pool[i] ?? 10; });
    return out;
  }

  _prepareAbilities(pv) {
    const s = this.gen;
    const method = s.abilityMethod ?? "auto";
    const base = method === "auto" ? pv.baseScores : (s.baseScores ?? pv.baseScores);
    const final = pv.actor.system.abilities;
    const primary = new Set(Array.from(DataStore.get(s.class)?.primaryAbility?.value ?? []));
    const pool = method === "standard" ? STANDARD_ARRAY : method === "roll" ? (s.pool ?? []) : null;
    let spent = 0;
    const rows = Object.entries(CONFIG.DND5E.abilities).map(([k, cfg]) => {
      const b = Number(base?.[k] ?? 10);
      const total = final[k]?.value ?? b;
      const mod = final[k]?.mod ?? Math.floor((total - 10) / 2);
      if (method === "pointbuy") spent += POINT_COST[b] ?? 0;
      return {
        key: k, label: cfg.label, abbr: cfg.abbreviation?.toUpperCase?.() ?? k.toUpperCase(),
        base: b, bonus: total - b, bonusLabel: total - b > 0 ? `+${total - b}` : (total - b < 0 ? `${total - b}` : ""),
        total, mod: mod >= 0 ? `+${mod}` : `${mod}`, primary: primary.has(k),
        options: pool ? pool.map((v, i) => ({ value: v, idx: i, selected: v === b })) : null,
        canInc: method === "pointbuy" && b < 15 && (POINT_COST[b + 1] - POINT_COST[b]) <= POINT_BUDGET - 0,
        canDec: method === "pointbuy" && b > 8
      };
    });
    if (method === "pointbuy") {
      const remaining = POINT_BUDGET - spent;
      for (const r of rows) r.canInc = r.base < 15 && (POINT_COST[r.base + 1] - POINT_COST[r.base]) <= remaining;
    }
    return {
      methods: ABILITY_METHODS.map(m => ({ ...m, active: m.id === method })),
      method, rows,
      isAuto: method === "auto", isPool: !!pool, isPointBuy: method === "pointbuy", isManual: method === "manual", isRoll: method === "roll",
      points: method === "pointbuy" ? { spent, remaining: POINT_BUDGET - spent, budget: POINT_BUDGET } : null,
      poolLabel: pool ? pool.join(", ") : ""
    };
  }

  _prepareEquipment(pv, hidden) {
    const s = this.gen;
    const actor = pv.actor;
    const eq = pv.equipment ?? { sources: [], extras: [], equipped: [] };
    const extras = new Set(s.extraItems);
    const profs = getProficiencies(actor);
    const rarityLabel = r => CONFIG.DND5E.itemRarity?.[r]?.label ?? CONFIG.DND5E.itemRarity?.[r] ?? r;
    const priceLabel = p => p?.value ? `${p.value} ${(p.denomination ?? "gp").toUpperCase()}` : "";
    const all = ["weapon", "equipment", "consumable", "tool", "loot", "container"].flatMap(t => DataStore.list(t));
    const items = all
      .filter(e => equipTabFilter(s.equipTab, e))
      .filter(e => s.showMagic || !e.rarity)
      .filter(e => !hidden.has(e.badge))
      .sort((a, b) => a.name.localeCompare(b.name, "de"))
      .map(e => {
        const tags = [];
        const price = priceLabel(e.price);
        if (price) tags.push(price);
        if (e.rarity) tags.push(rarityLabel(e.rarity));
        if (e.type === "equipment" && e.armorValue) tags.push(`RK ${e.armorValue}`);
        const relevant = e.type === "weapon" || (e.type === "equipment" && ARMOR_SUBS.has(e.subtype));
        return {
          ...e, tags, selected: extras.has(e.uuid),
          prof: relevant && profs.hasClass ? (isProficient(actor, e, profs) ? "yes" : "no") : null
        };
      });
    return {
      sources: eq.sources,
      extras: eq.extras,
      equipped: eq.equipped,
      unproficient: eq.unproficient ?? [],
      gold: eq.gold ?? 0,
      ac: actor.system.attributes?.ac?.value ?? "–",
      tabs: EQUIP_TABS.map(t => ({ ...t, active: t.id === s.equipTab })),
      showMagic: s.showMagic,
      items,
      big: items.length > 24,
      empty: !items.length
    };
  }

  _formatSpec(c) {
    const s = this.gen;
    const selected = new Set(s.choices[c.key] ?? c.selected ?? []);
    const options = c.options.map(o => ({
      ...o, selected: selected.has(o.value),
      levelLabel: o.level === undefined ? null : (o.level === 0 ? "Zaubertrick" : `Grad ${o.level}`)
    }));
    const levels = [...new Set(options.map(o => o.level).filter(l => l !== undefined))].sort((a, b) => a - b);
    return {
      ...c,
      selectedCount: options.filter(o => o.selected).length,
      selectedNames: options.filter(o => o.selected).map(o => o.label).join(", "),
      done: c.optional || options.filter(o => o.selected).length >= Math.min(c.count, c.options.length),
      big: c.options.length > 24,
      asCards: c.kind === "item" || c.kind === "subclass",
      levelFilter: levels.length > 1 ? levels.map(l => ({ value: l, label: l === 0 ? "Zaubertricks" : `Grad ${l}` })) : null,
      options
    };
  }

  _prepareReview(actor) {
    const sys = actor.system;
    const abilities = Object.entries(CONFIG.DND5E.abilities).map(([k, cfg]) => {
      const a = sys.abilities[k] ?? {};
      const mod = a.mod ?? 0;
      return { key: k, label: cfg.abbreviation?.toUpperCase?.() ?? k.toUpperCase(), value: a.value, mod: mod >= 0 ? `+${mod}` : `${mod}`, save: !!a.proficient };
    });
    const skills = Object.entries(sys.skills ?? {}).filter(([, v]) => v.value > 0)
      .map(([k, v]) => {
        const total = v.total ?? v.mod ?? 0;
        return `${CONFIG.DND5E.skills[k]?.label ?? k} ${total >= 0 ? "+" : ""}${total}`;
      });
    const traitLabel = key => {
      try { return dnd5e.documents.Trait.keyLabel(key) ?? key; } catch (e) { return key; }
    };
    const languages = Array.from(sys.traits?.languages?.value ?? []).map(l => traitLabel(`languages:${l}`));
    const senses = [];
    for (const [k, v] of Object.entries(sys.attributes?.senses?.ranges ?? {})) {
      if (v) senses.push(`${CONFIG.DND5E.senses?.[k]?.label ?? CONFIG.DND5E.senses?.[k] ?? k} ${v} ${sys.attributes.senses.units ?? "ft"}`);
    }
    const slots = Object.entries(sys.spells ?? {}).filter(([, v]) => v?.max)
      .map(([k, v]) => ({ label: k.replace("spell", "Grad "), max: v.max }));
    const typeLabels = { race: T("Volk"), background: T("Hintergrund"), class: T("Klasse"), subclass: T("Unterklasse"), feat: T("Merkmale"), spell: T("Zauber"), weapon: T("Waffen"), equipment: T("Ausrüstung"), consumable: T("Verbrauchsgüter"), tool: T("Werkzeug"), loot: T("Wertgegenstände"), container: T("Behälter") };
    const groups = new Map();
    for (const it of actor.items) {
      const g = groups.get(it.type) ?? { label: typeLabels[it.type] ?? it.type, items: [] };
      const qty = it.system?.quantity > 1 ? ` ×${it.system.quantity}` : "";
      g.items.push({ name: `${it.name}${qty}`, img: it.img, equipped: !!it.system?.equipped && ["weapon", "equipment"].includes(it.type) });
      groups.set(it.type, g);
    }
    const ctype = sys.details?.type;
    return {
      name: actor.name,
      typeLine: [CONFIG.DND5E.actorSizes?.[sys.traits?.size]?.label, CONFIG.DND5E.creatureTypes?.[ctype?.value]?.label, ctype?.subtype ? `(${ctype.subtype})` : ""].filter(Boolean).join(" "),
      ac: sys.attributes?.ac?.value ?? "–",
      hp: sys.attributes?.hp?.max ?? "–",
      hpFormula: sys.attributes?.hp?.formula ?? "",
      speed: sys.attributes?.movement?.walk ?? "",
      cr: sys.details?.cr,
      prof: sys.attributes?.prof,
      abilities, skills, languages, senses, slots,
      spellAbility: CONFIG.DND5E.abilities[sys.attributes?.spellcasting]?.label ?? "",
      gold: sys.currency?.gp ?? 0,
      groups: [...groups.values()]
    };
  }

  async _prepareDetail(uuid) {
    const doc = await fromUuid(uuid);
    if (!doc) return null;
    const TE = foundry.applications.ux?.TextEditor?.implementation ?? TextEditor;
    // Regeltexte (z. B. Fertigkeiten, Zustände) liegen als Journal-Seiten vor
    if (doc.documentName === "JournalEntryPage" || doc.documentName === "JournalEntry") {
      const page = doc.documentName === "JournalEntry" ? doc.pages.contents[0] : doc;
      const description = await TE.enrichHTML(page?.text?.content ?? "", { relativeTo: page, secrets: false });
      return {
        uuid, name: doc.name, img: "icons/svg/book.svg", badge: "Regeln", tags: [],
        description, advancements: [], selectable: false
      };
    }
    if (doc.documentName === "Actor") {
      const entry = DataStore.get(uuid);
      const sys = doc.system ?? {};
      const description = await TE.enrichHTML(sys.details?.biography?.value ?? "", { relativeTo: doc, secrets: false });
      const hp = sys.attributes?.hp ?? {};
      const tags = [`${T("HG")} ${formatCR(Number(sys.details?.cr) || 0)}`, TYPE_LABEL(sys.details?.type?.value), SIZE_LABEL(sys.traits?.size),
        `TP ${hp.max ?? "?"}${hp.formula ? ` (${hp.formula})` : ""}`, `RK ${sys.attributes?.ac?.value ?? sys.attributes?.ac?.flat ?? "?"}`].filter(Boolean);
      const abil = Object.entries(CONFIG.DND5E.abilities).map(([k, c]) => `${c.abbreviation?.toUpperCase?.() ?? k} ${sys.abilities?.[k]?.value ?? 10}`).join(" · ");
      const advancements = doc.items.filter(i => ["feat", "weapon", "spell"].includes(i.type)).map(i => ({
        level: 0, title: i.name, icon: i.img, hint: stripHtml(i.system?.description?.value).slice(0, 240), grants: ""
      }));
      return {
        uuid, name: doc.name, img: doc.img, badge: entry?.badge ?? "", tags,
        description: `<p><strong>${abil}</strong></p>${description}`,
        advancements, showLevels: false, selectable: !!entry, kind: "monster",
        isSelected: this.gen.monster === uuid
      };
    }
    const description = await TE.enrichHTML(doc.system?.description?.value ?? "", { relativeTo: doc, secrets: false });
    const advList = doc.advancement?.byId ? Object.values(doc.advancement.byId) : [];
    const advancements = advList
      .map(a => {
        let grants = [];
        const items = a.configuration?.items ?? [];
        for (const i of items) {
          try { const n = fromUuidSync(i.uuid ?? i)?.name; if (n) grants.push(n); } catch (e) { /* ignore */ }
        }
        return {
          level: a.level ?? a.levels?.[0] ?? 0,
          title: a.title,
          icon: a.icon,
          hint: stripHtml(a.hint),
          grants: grants.join(", ")
        };
      })
      .sort((a, b) => a.level - b.level);
    const entry = DataStore.get(uuid);
    const field = KIND_TO_FIELD[doc.type];
    return {
      uuid, name: doc.name, img: doc.img,
      badge: entry?.badge ?? doc.system?.source?.book ?? "",
      tags: entry ? cardTags(entry) : [],
      description,
      advancements,
      showLevels: doc.type === "class" || doc.type === "subclass",
      selectable: !!field && !!entry,
      kind: doc.type,
      isSelected: field ? this.gen[field] === uuid : false
    };
  }

  /* ---------------------------------------- */
  /*  Rendering-Hooks                         */
  /* ---------------------------------------- */

  _onRender(context, options) {
    const tplSearch = this.element.querySelector(".nscg-tpl-search");
    if (tplSearch) {
      const apply = () => {
        const q = tplSearch.value.trim().toLowerCase();
        this._ui.tplSearch = tplSearch.value;
        for (const el of this.element.querySelectorAll(".nscg-tpl")) el.classList.toggle("hidden", !!q && !el.dataset.name.toLowerCase().includes(q));
      };
      tplSearch.value = this._ui.tplSearch ?? "";
      tplSearch.addEventListener("input", apply);
      apply();
    }
    super._onRender?.(context, options);
    const root = this.element;

    root.querySelectorAll("[data-shop-field]").forEach(el => el.addEventListener("change", () => {
      const sh = this.gen.shop; if (!sh) return;
      const f = el.dataset.shopField;
      if (f === "name") { sh.name = el.value.trim() || rollShopName(sh.theme); return; }
      if (f === "theme") { sh.theme = el.value; sh.themeManual = true; sh.name = rollShopName(el.value); }
      if (f === "template") sh.template = el.value;
      if (f === "settlement") { sh.settlement = el.value; this._lastSettlement = el.value; }
      this.render();
    }));
    root.querySelectorAll("[data-field]").forEach(el => {
      el.addEventListener("change", () => {
        const f = el.dataset.field;
        if (el.type === "checkbox") this.gen[f] = el.checked;
        else this.gen[f] = (f === "level" || f === "batchCount") ? Number(el.value) : el.value;
        if (f === "cr") this.gen.crAuto = false;
        if (f === "name") { this.gen.nameFromProfile = false; this.gen.tokenName = null; }
        if (f === "factionUuid") {
          this.gen.factionUuid = el.value || null;
          this.gen.factionLabel = el.value ? (fromUuidSync(el.value)?.name ?? null) : null;
        }
        if (f === "deity") {
          this.gen.deity = el.value || null;
          this.gen.deityArea = deities().find(d => d.deity === el.value)?.area ?? "";
          this.render();
        }
        if (f === "autoNames" || f === "nameGender") game.settings.set(MODULE_ID, f, this.gen[f]);
        if (f === "detailed") { game.settings.set(MODULE_ID, "detailedFlow", this.gen.detailed); this.render(); }
        if (f === "nameGender") {
          this.gen.gender = null;
          if (this.gen.nameFromProfile) this._rollName();
          this.gen.artPending = true;
          this.render();
        }
        if (f === "autoNames" && this.gen.autoNames && !this.gen.name && (this.gen.species || this.gen.monster)) { this._rollName(); this.render(); }
        if (f === "name" && this.gen.step === "review") this.render();
        if (f === "level" || f === "crAuto" || f === "cr") this.render();
      });
    });

    // Aufklappbare Bereiche der Übersicht merken
    root.querySelectorAll("details[data-sec]").forEach(d => d.addEventListener("toggle", () => {
      this._ui.open = { ...(this._ui.open ?? {}), [d.dataset.sec]: d.open };
    }));

    // Suche in Talent-/Merkmalslisten (rein clientseitig)
    root.querySelectorAll(".nscg-xsearch").forEach(inp => {
      const list = root.querySelector(`[data-xlist="${inp.dataset.target}"]`);
      if (!list) return;
      const apply = () => {
        const q = inp.value.trim().toLowerCase();
        this._ui[`x_${inp.dataset.target}`] = inp.value;
        list.querySelectorAll(".nscg-xrow").forEach(r => r.classList.toggle("hidden", !!q && !r.dataset.q.includes(q)));
      };
      inp.value = this._ui[`x_${inp.dataset.target}`] ?? "";
      inp.addEventListener("input", apply);
      apply();
    });

    // Suche über alles (Startbildschirm)
    const gs = root.querySelector(".nscg-global-search");
    if (gs) {
      const items = [...root.querySelectorAll(".nscg-gs-item")];
      const apply = () => {
        const q = gs.value.trim().toLowerCase();
        this._ui.globalSearch = gs.value;
        let shown = 0;
        for (const el of items) {
          const hit = q.length >= 2 && el.dataset.q.includes(q) && shown < 40;
          el.classList.toggle("hidden", !hit);
          if (hit) shown++;
        }
        root.querySelector(".nscg-gs-empty")?.classList.toggle("hidden", !(q.length >= 2 && !shown));
      };
      gs.value = this._ui.globalSearch ?? "";
      gs.addEventListener("input", apply);
      apply();
    }

    // Tastatur: Enter = weiter, R = Zufall, Esc = Detail schließen
    if (!this._keysBound) {
      this._keysBound = true;
      this.element.addEventListener("keydown", ev => {
        const tag = ev.target?.tagName;
        if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        const click = sel => { const b = this.element.querySelector(sel); if (b && !b.disabled) { ev.preventDefault(); b.click(); } };
        if (ev.key === "Escape" && this.gen.detail) { ev.preventDefault(); ev.stopPropagation(); this.gen.detail = null; this.render(); }
        else if (ev.key === "Enter" && tag !== "BUTTON" && tag !== "A") click('.nscg-footer [data-action="next"]');
        else if (ev.key === "r" || ev.key === "R") click('[data-action="randomPick"]');
      });
    }

    root.querySelectorAll("[data-art-path]").forEach(inp => inp.addEventListener("change", () => {
      const [key, kind] = inp.dataset.artPath.split("|");
      const v = inp.value.trim();
      this._saveArt(c => { if (v) (c.species[key] ??= {})[kind] = v; else if (c.species[key]) delete c.species[key][kind]; });
    }));
    root.querySelectorAll("[data-art-base]").forEach(inp => inp.addEventListener("change", () => this._saveArt(c => { c.base = inp.value.trim(); })));
    root.querySelectorAll("[data-art-ring]").forEach(inp => inp.addEventListener("change", () => this._saveArt(c => { c.ring = inp.checked; })));
    root.querySelectorAll("[data-setting]").forEach(inp => inp.addEventListener("change", async () => {
      await game.settings.set(MODULE_ID, inp.dataset.setting, inp.value);
      ui.notifications.info("Gespeichert.");
      if (inp.dataset.setting === "nameFormat") this.render();
    }));

    root.querySelectorAll("input[data-search]").forEach(inp => {
      const scope = inp.dataset.search;
      const container = inp.closest("[data-search-root]");
      if (this._ui.search[scope] !== undefined) inp.value = this._ui.search[scope];
      const apply = () => {
        const q = inp.value.trim().toLowerCase();
        this._ui.search[scope] = inp.value;
        container?.querySelectorAll("[data-name]").forEach(el => {
          el.classList.toggle("nscg-hidden", !!q && !el.dataset.name.toLowerCase().includes(q));
        });
        container?.querySelectorAll(".nscg-section").forEach(sec => {
          const any = sec.querySelector("[data-name]:not(.nscg-hidden)");
          sec.classList.toggle("nscg-hidden", !any);
        });
      };
      inp.addEventListener("input", apply);
      if (inp.value) apply();
    });

    // Attribute: Zuweisen aus Pool (tauscht automatisch) und freie Eingabe
    root.querySelectorAll("select[data-ability-assign]").forEach(sel => {
      sel.addEventListener("change", () => {
        const k = sel.dataset.abilityAssign;
        const v = Number(sel.value);
        const scores = { ...(this.gen.baseScores ?? this._defaultScores(this.gen.abilityMethod)) };
        const other = Object.keys(scores).find(o => o !== k && scores[o] === v);
        if (other !== undefined) scores[other] = scores[k];   // tauschen
        scores[k] = v;
        this.gen.baseScores = scores;
        this.render();
      });
    });
    root.querySelectorAll("input[data-ability-input]").forEach(inp => {
      inp.addEventListener("change", () => {
        const k = inp.dataset.abilityInput;
        const scores = { ...(this.gen.baseScores ?? this._defaultScores("standard")) };
        scores[k] = Math.clamp(Number(inp.value) || 10, 1, 30);
        this.gen.baseScores = scores;
        this.render();
      });
    });

    // Grad-Filter in Zauberlisten (nur Anzeige, kein Neu-Rendern) – bleibt gemerkt
    const applyLevel = (block, lvl) => {
      block.querySelectorAll("[data-level-filter]").forEach(b => b.classList.toggle("active", b.dataset.levelFilter === lvl));
      block.querySelectorAll(".nscg-card[data-level]").forEach(card => {
        card.classList.toggle("nscg-level-hidden", lvl !== null && lvl !== undefined && card.dataset.level !== lvl);
      });
    };
    root.querySelectorAll(".nscg-choice[data-choice-key]").forEach(block => {
      const key = block.dataset.choiceKey;
      if (this._ui.levelFilter[key] !== undefined) applyLevel(block, this._ui.levelFilter[key]);
      block.querySelectorAll("[data-level-filter]").forEach(btn => {
        btn.addEventListener("click", () => {
          const lvl = btn.dataset.levelFilter;
          const next = this._ui.levelFilter[key] === lvl ? undefined : lvl;
          this._ui.levelFilter[key] = next;
          applyLevel(block, next);
        });
      });
    });

    // Scrollpositionen wiederherstellen (nach den Filtern)
    root.querySelectorAll("[data-scroll-key]").forEach(el => {
      const top = this._ui.scroll[el.dataset.scrollKey];
      if (top) el.scrollTop = top;
    });
  }

  /* ---------------------------------------- */
  /*  Aktionen                                */
  /* ---------------------------------------- */

  static _onGoStep(event, target) {
    this._resetScroll();
    const st = target.dataset.step === "admin" ? ADMIN_STEP : STEPS.find(s => s.id === target.dataset.step);
    if (!st || st.soon) return;
    this.gen.step = st.id;
    this.gen.detail = null;
    this.render();
  }

  static _onNext() {
    this._resetScroll();
    const steps = this._steps();
    const i = steps.findIndex(s => s.id === this.gen.step);
    if (i < steps.length - 1) { this.gen.step = steps[i + 1].id; this.gen.detail = null; this._resetScroll(); this.render(); }
  }

  static _onPrev() {
    this._resetScroll();
    const steps = this._steps();
    const i = steps.findIndex(s => s.id === this.gen.step);
    if (i > 0) { this.gen.step = steps[i - 1].id; this.gen.detail = null; this._resetScroll(); this.render(); }
  }

  static _onSelect(event, target) {
    const kind = target.dataset.kind;
    const s = this.gen;
    if (kind === "monster" || kind === "profile") {
      const wasGenerated = s.nameFromProfile;
      if (target.dataset.path === "monster") s.path = "monster";
      const mode = kind === "profile" ? "species" : (s.path === "monster" ? "base" : "species");
      Object.assign(s, { ...MONSTER_FIELDS, monsterMode: mode, monster: target.dataset.uuid, species: null,
        speciesProfile: kind === "profile" ? target.dataset.profile : null, speciesLocked: true });
      this._speciesChanged();
      if (mode === "base") {
        s.abilityMethod = "auto"; s.baseScores = null;
        // Basis: ohne Hintergrund/Klasse vorbelegen – kann man im Ablauf ändern
        s.background ??= "none"; s.class ??= "none";
      }
      s.detail = null;
      if (s.autoNames && (!s.name || wasGenerated)) this._rollName();
      s.step = "profession"; this._resetScroll();
      this.render();
      return;
    }
    const field = KIND_TO_FIELD[kind];
    if (!field) return;
    const regen = field === "species" && s.autoNames && (!s.name || s.nameFromProfile);
    if (field === "species") { Object.assign(s, { ...MONSTER_FIELDS, speciesLocked: true }); this._speciesChanged(); }
    this.gen[field] = target.dataset.uuid;
    if (regen) this._rollName();
    this.gen.detail = null;
    if (this.gen.step === "profession") {
      // Rolle → Frei: nach dem Hintergrund direkt zur Klasse
      if (field === "background") { this.gen.freeSub = "class"; this._resetScroll(); }
      this.gen.template = null;   // Vorgaben der Vorlage (Ausrüstung, Fertigkeiten) bleiben, Bezeichnung auch
    } else {
      const steps = this._steps();
      const i = steps.findIndex(s => s.id === this.gen.step);
      if (steps[i]?.kind && i < steps.length - 1) { this.gen.step = steps[i + 1].id; this._resetScroll(); }
    }
    this.render();
  }

  static _onShowDetail(event, target) {
    event.stopPropagation?.();
    if (!target.dataset.uuid || target.dataset.uuid === "none") return;
    this._ui.scroll.detail = 0;
    this.gen.detail = target.dataset.uuid;
    this.render();
  }

  static _onCloseDetail() {
    this.gen.detail = null;
    this.render();
  }

  static _onToggleSource(event, target) {
    const source = target.dataset.source;
    const set = new Set(this.gen.hiddenSources ?? []);
    const allBadges = new Set();
    for (const type of ["race", "background", "class", "subclass", "feat", "spell", "monster"]) {
      for (const e of DataStore.list(type)) allBadges.add(e.badge);
    }
    if (target.dataset.source === "__all") {
      this.gen.hiddenSources = [];
    } else if (event.shiftKey || event.ctrlKey) {
      // Strg/Shift-Klick: nur diese Quelle (erneut: alle wieder an)
      const others = [...allBadges].filter(b => b !== source);
      const onlyThis = others.every(b => set.has(b)) && !set.has(source);
      this.gen.hiddenSources = onlyThis ? [] : others;
    } else {
      set.has(source) ? set.delete(source) : set.add(source);
      this.gen.hiddenSources = [...set];
    }
    game.settings.set(MODULE_ID, "hiddenSources", this.gen.hiddenSources);
    this.render();
  }

  static _onRandomPick(event, target) {
    const kind = target.dataset.kind;
    const hidden = new Set(this.gen.hiddenSources ?? []);
    if (kind === "monster" || kind === "profile") {
      const btns = [...this.element.querySelectorAll(`[data-action="select"][data-kind="${kind}"]`)]
        .filter(b => !b.closest(".nscg-hidden"));
      if (btns.length) NscGeneratorApp._onSelect.call(this, event, sample(btns, 1)[0]);
      return;
    }
    const list = DataStore.list(kind).filter(e => !hidden.has(e.badge));
    if (!list.length) return;
    if (kind === "race") { Object.assign(this.gen, { ...MONSTER_FIELDS, name: this.gen.nameFromProfile ? "" : this.gen.name, speciesLocked: true }); this._speciesChanged(); }
    this.gen[KIND_TO_FIELD[kind]] = sample(list, 1)[0].uuid;
    if (kind === "race") this._maybeRollName();
    this.render();
  }

  async _fillOpenChoices() {
    for (let i = 0; i < 8; i++) {
      const pv = await this._getPreview();
      const open = pv.choices.filter(c => !c.optional && c.count && c.options.length
        && (this.gen.choices[c.key]?.length ?? 0) < Math.min(c.count, c.options.length));
      if (!open.length) break;
      for (const c of open) this._rollSpec(c);
    }
  }

  _rollSpec(spec) {
    const current = (this.gen.choices[spec.key] ?? []).filter(v => spec.options.some(o => o.value === v));
    const rest = spec.options.map(o => o.value).filter(v => !current.includes(v));
    const need = spec.count - current.length;
    const p = this.gen.prefs;
    let picks = [];
    if (p) {
      const ids = new Set([...(p.feats ?? []), ...(p.spells ?? []), ...(p.subclass ?? [])]);
      const schools = new Set(p.spellSchools ?? []);
      const preferred = rest.filter(v => {
        const e = DataStore.get(v);
        return e && (ids.has(e.identifier) || (e.type === "spell" && e.level > 0 && schools.has(e.school)));
      });
      picks = sample(preferred, need);
    }
    // Attributserhöhung bevorzugen, wenn kein Wunsch-Talent dabei ist
    if (picks.length < need && rest.includes("__asi")) picks.push("__asi");
    const remaining = rest.filter(v => !picks.includes(v) && v !== "__asi");
    picks.push(...sample(remaining, need - picks.length));
    this.gen.choices[spec.key] = [...current, ...picks];
  }

  static async _onRandomAll() {
    const hidden = new Set(this.gen.hiddenSources ?? []);
    this.gen.path = "npc";
    this.gen.shopFlow = false; this.gen.shop = null;
    this._setSpeciesPick(this._pickSpecies());
    for (const kind of ["background", "class"]) {
      const list = DataStore.list(kind).filter(e => !hidden.has(e.badge));
      if (list.length) this.gen[KIND_TO_FIELD[kind]] = sample(list, 1)[0].uuid;
    }
    Object.assign(this.gen, { template: null, templateLabel: "", abilityPriority: null, extraSkills: [], prefs: null, extraItems: [] });
    this._maybeRollName();
    this.gen.choices = {};
    this.gen.equipPkg = {};
    await this._fillOpenChoices();
    const pv = await this._getPreview();
    for (const src of pv.equipment?.sources ?? []) {
      // Pakete mit Gegenständen bevorzugen (reine Gold-Pakete nur selten)
      const withItems = src.packages.filter(p => !p.goldOnly);
      const pick = withItems.length ? sample(withItems, 1)[0] : src.packages[0];
      this.gen.equipPkg[src.key] = pick.index;
    }
    this.gen.step = "review";
    this._resetScroll();
    this.render();
  }

  static _onToggleChoice(event, target) {
    const { key, value } = target.dataset;
    const count = Number(target.dataset.count) || 1;
    const spec = this._preview?.choices.find(c => c.key === key);
    const sel = [...(this.gen.choices[key] ?? spec?.selected ?? [])];
    const idx = sel.indexOf(value);
    if (idx >= 0) sel.splice(idx, 1);
    else {
      sel.push(value);
      while (sel.length > count) sel.shift();
    }
    this.gen.choices[key] = sel;
    this.render();
  }

  static async _onRollChoice(event, target) {
    const spec = this._preview?.choices.find(c => c.key === target.dataset.key);
    if (!spec) return;
    if (spec.optional) { delete this.gen.choices[spec.key]; this.render(); return; }   // optional: auf Vorschlag zurücksetzen
    this.gen.choices[spec.key] = [];
    this._rollSpec(spec);
    this.render();
  }

  static async _onRollAll() {
    await this._fillOpenChoices();
    this.render();
  }

  static _onSetFlow(event, target) {
    this.gen.detailed = target.dataset.flow === "detailed";
    game.settings.set(MODULE_ID, "detailedFlow", this.gen.detailed);
    this.render();
  }

  static _onExtraTab(event, target) { this.gen.extraTab = target.dataset.tab; this.render(); }
  static _onFeatCat(event, target) { this.gen.featCat = target.dataset.cat; this.render(); }
  static _onFeatureFilter(event, target) { this.gen.featureFilter = target.dataset.filter; this.render(); }

  static _onToggleFeat(event, target) {
    const u = target.dataset.uuid;
    const l = this.gen.extraFeats;
    this.gen.extraFeats = l.includes(u) ? l.filter(x => x !== u) : [...l, u];
    this.render();
  }

  static _onToggleFeature(event, target) {
    const k = target.dataset.key;
    const l = this.gen.extraFeatures;
    this.gen.extraFeatures = l.includes(k) ? l.filter(x => x !== k) : [...l, k];
    this.render();
  }

  static async _onLoadFeatures() {
    const n = ui.notifications.info(T("Monster-Merkmale werden eingelesen … (einmalig)"), { permanent: true });
    try {
      const lib = await loadFeatureLibrary({ include2014: game.settings.get(MODULE_ID, "include2014") });
      ui.notifications.info(T("{n} Merkmale geladen.", { n: lib.length }));
    } catch (e) {
      console.error(e);
      ui.notifications.error(T("Merkmale konnten nicht geladen werden: {msg}", { msg: e.message }));
    } finally {
      try { n?.remove?.(); ui.notifications.remove?.(n); } catch (e) { /* egal */ }
    }
    this.render();
  }

  static _onStartNpc() {
    const s = this.gen;
    if (s.path === "monster") Object.assign(s, { ...MONSTER_FIELDS });
    Object.assign(s, { path: "npc", speciesTab: "species", step: "species", detail: null, shopFlow: false });
    if (s.tplGroup === "free" && !s.class) s.tplGroup = "profession";
    this._resetScroll(); this.render();
  }

  static _onStartMonster() {
    const s = this.gen;
    if (s.path !== "monster") Object.assign(s, { ...MONSTER_FIELDS, species: null });
    Object.assign(s, { path: "monster", speciesTab: "monsters", monsterMode: "base", step: "species", tplGroup: "free", freeSub: "class", detail: null, shopFlow: false });
    s.background ??= "none"; s.class ??= "none";
    this._resetScroll(); this.render();
  }

  static _onFreeSub(event, target) {
    this.gen.freeSub = target.dataset.sub;
    this._resetScroll(); this.render();
  }

  static _onGoFree(event, target) {
    Object.assign(this.gen, { step: "profession", tplGroup: "free", freeSub: target.dataset.sub, detail: null });
    this._resetScroll(); this.render();
  }

  static _onLockSpecies() {
    this.gen.speciesLocked = true;
    this.render();
  }

  static _onUnlockSpecies() {
    this.gen.speciesLocked = false;
    this.render();
  }

  static _onAdminPick(event, target) {
    const { key, kind } = target.dataset;
    const cfg = artConfig();
    const current = kind === "base" ? cfg.base : (cfg.species?.[key]?.[kind] || cfg.base);
    browseFor("folder", current, path => this._saveArt(c => {
      if (kind === "base") c.base = path;
      else (c.species[key] ??= {})[kind] = path;
    }));
  }

  static _onAdminClear(event, target) {
    const { key, kind } = target.dataset;
    this._saveArt(c => { if (c.species[key]) delete c.species[key][kind]; });
  }

  static async _onAdminAuto() {
    const cfg = artConfig();
    if (!cfg.base) return ui.notifications.warn(T("Bitte zuerst einen Basisordner wählen."));
    clearArtCache();
    const hidden = new Set(this.gen.hiddenSources ?? []);
    const cands = DataStore.list("race").filter(e => !hidden.has(e.badge)).map(e => ({ key: e.identifier, name: e.name }));
    for (const p of SPECIES_PROFILES) cands.push({ key: `profile:${p.id}`, name: p.label, id: p.id, aliases: [p.match] });
    const subs = await listSubfolders(cfg.base, cfg.source);
    const found = [];
    const assign = {};
    for (const sub of subs) {
      const key = matchFolder(sub.name, cands);
      if (!key) continue;
      const inner = await listSubfolders(sub.path, cfg.source);
      const tokenDir = inner.find(d => /^tokens?$/i.test(d.name))?.path;
      const portraitDir = inner.find(d => /^portraits?$/i.test(d.name))?.path;
      assign[key] = { token: tokenDir ?? sub.path, ...(portraitDir ? { portrait: portraitDir } : {}) };
      found.push(sub.name);
    }
    if (!found.length) return ui.notifications.warn(T("Keine Unterordner erkannt. Erwartet z. B. dwarf/, elf/, goblin/ (auch deutsch: zwerg/, elfen/)."));
    await this._saveArt(c => { for (const [k, v] of Object.entries(assign)) c.species[k] = { ...(c.species[k] ?? {}), ...v }; });
    ui.notifications.info(T("{n} Ordner zugeordnet: {list}", { n: found.length, list: found.join(", ") }));
  }

  static _onAdminRescan() {
    clearArtCache();
    this.gen.artPending = !!(this.gen.species || this.gen.monster);
    this.render();
  }

  static async _onAdminSaveNames() {
    const out = {};
    this.element.querySelectorAll("textarea[data-namelist]").forEach(t => {
      const [k, p] = t.dataset.namelist.split(".");
      if (t.value.trim()) (out[k] ??= {})[p] = t.value;
    });
    this.element.querySelectorAll("input[data-nameword]").forEach(inp => {
      if (inp.value.trim()) (out[inp.dataset.nameword] ??= {}).clanWord = inp.value.trim();
    });
    this.element.querySelectorAll("input[data-namechance]").forEach(inp => {
      const [k, p] = inp.dataset.namechance.split(".");
      if (inp.value !== "" && Number(inp.value) !== Number(inp.dataset.default)) (out[k] ??= {})[`${p}Chance`] = Math.clamp(Number(inp.value), 0, 100);
    });
    await game.settings.set(MODULE_ID, "nameLists", out);
    const n = Object.values(out).flatMap(v => Object.values(v)).filter(v => typeof v === "string").reduce((a, t) => a + parseNameList(t).length, 0);
    ui.notifications.info(T("Namenslisten gespeichert ({n} eigene Namen).", { n }));
    this.render();
  }

  static async _onRenameTemplate(event, target) {
    const list = game.settings.get(MODULE_ID, "customTemplates") ?? [];
    const tpl = list.find(t => t.id === target.dataset.id);
    if (!tpl) return;
    const name = await foundry.applications.api.DialogV2.prompt({
      window: { title: T("Vorlage umbenennen") },
      content: `<input type="text" name="tplname" value="${foundry.utils.escapeHTML?.(tpl.name) ?? tpl.name}" autofocus>`,
      ok: { label: T("Speichern"), callback: (e, b) => b.form.elements.tplname.value }, rejectClose: false
    });
    if (!name) return;
    tpl.name = name;
    await game.settings.set(MODULE_ID, "customTemplates", list);
    this.render();
  }

  static async _onRerollArt() {
    await this._rollArt(new Set([this.gen.tokenImg].filter(Boolean)));
    if (!this.gen.tokenImg && !this.gen.portraitImg) ui.notifications.info(T("Für dieses Volk ist kein Bildordner hinterlegt (Verwaltung → Bilder)."));
    this.render();
  }

  static _onPickToken() {
    browseFor("imagevideo", this.gen.tokenImg ?? artConfig().base, path => { this.gen.tokenImg = path; this.render(); });
  }

  static _onPickPortrait() {
    browseFor("image", this.gen.portraitImg ?? this.gen.tokenImg ?? artConfig().base, path => { this.gen.portraitImg = path; this.render(); });
  }

  static _onRollName() {
    this._rollName();
    this.render();
  }

  static async _onEditNameLists() {
    const lists = foundry.utils.deepClone(game.settings.get(MODULE_ID, "nameLists") ?? {});
    const esc = v => foundry.utils.escapeHTML?.(String(v ?? "")) ?? String(v ?? "").replace(/</g, "&lt;");
    const parts = [["male", T("Männlich")], ["female", T("Weiblich")], ["family", T("Familie / Clan")]];
    const blocks = Object.entries(NAME_CULTURES).map(([key, c]) => {
      const counts = parts.map(([p]) => parseNameList(lists[key]?.[p]).length);
      const total = counts.reduce((a, b) => a + b, 0);
      return `<details class="nscg-namelist"><summary><strong>${c.label}</strong> ${total ? `<span class="nscg-tag">${counts.join(" / ")} ${T("eigene")}</span>` : `<span class="hint">${T("Generator")}</span>`}</summary>
        <div class="nscg-namelist-grid">${parts.map(([p, label]) => `<label><span>${label}</span>
          <textarea name="${key}.${p}" rows="6" placeholder="${T("Einfach einfügen – Würfelzahlen, Überschriften und Klammern werden ignoriert")}">${esc(lists[key]?.[p])}</textarea></label>`).join("")}</div></details>`;
    }).join("");
    const FDE = foundry.applications?.ux?.FormDataExtended ?? globalThis.FormDataExtended;
    const data = await foundry.applications.api.DialogV2.prompt({
      window: { title: "Namenslisten", icon: "fa-solid fa-signature" },
      position: { width: 720 },
      classes: ["nsc-generator-dialog"],
      content: `<p class="hint">${T("Leere Felder = eingebauter Generator. Sobald ein Feld Namen enthält, wird für dieses Volk nur noch diese Liste verwendet. Mehrere Namen pro Zeile mit Komma trennen, oder ganze Tabellen einfügen.")}</p><div class="nscg-namelists">${blocks}</div>`,
      ok: { label: T("Speichern"), icon: "fa-solid fa-floppy-disk", callback: (event, button) => new FDE(button.form).object },
      rejectClose: false
    });
    if (!data) return;
    const out = {};
    for (const [k, v] of Object.entries(foundry.utils.expandObject(data))) {
      for (const [p, txt] of Object.entries(v ?? {})) if (String(txt ?? "").trim()) (out[k] ??= {})[p] = String(txt);
    }
    await game.settings.set(MODULE_ID, "nameLists", out);
    const n = Object.values(out).flatMap(v => Object.values(v)).reduce((a, t) => a + parseNameList(t).length, 0);
    ui.notifications.info(T("Namenslisten gespeichert ({n} eigene Namen).", { n }));
  }

  static _onSpeciesTab(event, target) {
    this.gen.speciesTab = target.dataset.tab;
    this._resetScroll();
    this.render();
  }

  static _onMonsterMode(event, target) {
    const mode = target.dataset.mode;
    const s = this.gen;
    s.monsterMode = mode;
    if (s.monster && !s.speciesProfile) { s.hpRoll = null; s.artPending = true; if (mode === "base") { s.abilityMethod = "auto"; s.baseScores = null; } }
    this.render();
  }

  static _onMonsterType(event, target) {
    this.gen.monsterType = this.gen.monsterType === target.dataset.type ? "" : target.dataset.type;
    this._resetScroll();
    this.render();
  }

  static async _onRollProfile(event, target) {
    event.stopPropagation?.();
    const p = profileById(target.dataset.profile);
    if (!p) return;
    ui.notifications.info(T("{name} wird gewürfelt …", { name: p.label }));
    if (await this._applyProfile(p) && this.gen.templateMissing.length)
      ui.notifications.warn(T("Nicht in deinen Kompendien gefunden: {list}", { list: this.gen.templateMissing.join(", ") }));
    this.render();
  }

  static async _onRollHp() {
    const m = DataStore.get(this.gen.monster);
    if (!m?.hpFormula) return ui.notifications.warn(T("Dieses Monster hat keine TP-Formel."));
    this.gen.hpRoll = await rollFormula(m.hpFormula);
    this.render();
  }

  static _onClearMonster() {
    this.gen.speciesLocked = false;
    if (this.gen.nameFromProfile) this.gen.name = "";
    Object.assign(this.gen, { ...MONSTER_FIELDS });
    this._speciesChanged();
    this.render();
  }

  static async _onApplyTemplate(event, target) {
    const tpl = this._allTemplates().find(t => t.id === target.dataset.id);
    if (!tpl) return;
    ui.notifications.info(T("Vorlage „{name}“ wird angewendet …", { name: tpl.name }));
    const recent = [tpl.id, ...(game.settings.get(MODULE_ID, "recentTemplates") ?? []).filter(id => id !== tpl.id)].slice(0, 8);
    game.settings.set(MODULE_ID, "recentTemplates", recent);
    await this._applyTemplate(tpl);
    if (this.gen.templateMissing.length) ui.notifications.warn(T("Nicht in deinen Kompendien gefunden: {list}", { list: this.gen.templateMissing.join(", ") }));
    this.render();
  }

  static _onClearTemplate() {
    Object.assign(this.gen, { template: null, templateLabel: "", abilityPriority: null, extraSkills: [], prefs: null, templateMissing: [] });
    this.render();
  }

  static _onTplGroup(event, target) {
    this.gen.tplGroup = target.dataset.group;
    this._ui.scroll.main = this._ui.scroll.main ?? 0;
    this.render();
  }

  static _onTplCat(event, target) {
    this.gen.tplCat = this.gen.tplCat === target.dataset.cat ? "" : target.dataset.cat;
    this.render();
  }

  static _onCycleWeight(event, target) {
    const id = target.dataset.id;
    const steps = [1, 2, 3, 5, 0];
    const cur = Number(this.gen.speciesWeights[id] ?? (id.startsWith("profile:") ? 0 : 1));
    const next = event.ctrlKey || event.shiftKey ? 0 : steps[(steps.indexOf(cur) + 1) % steps.length];
    this.gen.speciesWeights = { ...this.gen.speciesWeights, [id]: next };
    game.settings.set(MODULE_ID, "speciesWeights", this.gen.speciesWeights);
    this.render();
  }

  static async _onSaveTemplate() {
    const s = this.gen;
    const pv = await this._getPreview();
    const defName = s.templateLabel || [DataStore.get(s.class)?.name, DataStore.get(s.background)?.name].filter(Boolean).join(" ") || T("Eigene Vorlage");
    const name = await foundry.applications.api.DialogV2.prompt({
      window: { title: T("Als Vorlage speichern") },
      content: `<div class="form-group"><label>${T("Name")}</label><input type="text" name="tplname" value="${foundry.utils.escapeHTML?.(defName) ?? defName}" autofocus></div>
        <p class="hint">${T("Gespeichert werden Hintergrund, Klasse, Stufe, Attribut-Schwerpunkt, Zusatz-Ausrüstung, Pakete sowie die gewählten Talente, Zauber und Unterklasse als Vorlieben. Das Volk kommt aus der Völker-Gewichtung.")}</p>`,
      ok: { label: T("Speichern"), callback: (event, button) => button.form.elements.tplname.value },
      rejectClose: false
    });
    if (!name) return;
    const actor = pv.actor;
    const ranking = s.baseScores ? Object.entries(s.baseScores).sort((a, b) => b[1] - a[1]).map(([k]) => k) : (s.abilityPriority ?? null);
    const tpl = {
      id: `custom-${foundry.utils.randomID()}`, name, group: "custom", icon: "fa-solid fa-star",
      background: [DataStore.get(s.background)?.identifier].filter(Boolean),
      class: DataStore.get(s.class)?.identifier ?? null,
      level: [Number(s.level), Number(s.level)],
      cr: s.crAuto ? null : s.cr,
      abilities: ranking,
      skills: [...(s.extraSkills ?? [])],
      equipment: s.extraItems.map(u => DataStore.get(u)?.identifier || DataStore.get(u)?.name).filter(Boolean),
      equipPkg: { ...s.equipPkg },
      feats: actor.items.filter(i => i.type === "feat").map(i => i.system.identifier),
      spells: actor.items.filter(i => i.type === "spell").map(i => i.system.identifier),
      subclass: actor.items.filter(i => i.type === "subclass").map(i => i.system.identifier),
      spellSchools: s.prefs?.spellSchools ?? []
    };
    const list = [...(game.settings.get(MODULE_ID, "customTemplates") ?? []), tpl];
    await game.settings.set(MODULE_ID, "customTemplates", list);
    ui.notifications.info(`Vorlage „${name}“ gespeichert (Grundlagen → Eigene).`);
    this.render();
  }

  static async _onDeleteTemplate(event, target) {
    event.stopPropagation?.();
    const id = target.dataset.id;
    const list = game.settings.get(MODULE_ID, "customTemplates") ?? [];
    const tpl = list.find(t => t.id === id);
    if (!tpl) return;
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: T("Vorlage löschen") }, content: `<p>${T("Vorlage „{name}“ löschen?", { name: foundry.utils.escapeHTML(tpl.name) })}</p>`, rejectClose: false
    });
    if (!ok) return;
    await game.settings.set(MODULE_ID, "customTemplates", list.filter(t => t.id !== id));
    if (this.gen.template === id) this.gen.template = null;
    this.render();
  }

  static _onSetAbilityMethod(event, target) {
    const method = target.dataset.method;
    this.gen.abilityMethod = method;
    if (method === "roll" && !this.gen.pool) this.gen.pool = Array.from({ length: 6 }, roll4d6);
    if (method === "auto") this.gen.baseScores = null;
    else if (method !== "manual" || !this.gen.baseScores) this.gen.baseScores = this._defaultScores(method);
    this.render();
  }

  static _onRollAbilities() {
    this.gen.pool = Array.from({ length: 6 }, roll4d6);
    this.gen.abilityMethod = "roll";
    this.gen.baseScores = this._defaultScores("roll");
    this.render();
  }

  static _onPointBuy(event, target) {
    const { ability, dir } = target.dataset;
    const scores = { ...(this.gen.baseScores ?? this._defaultScores("pointbuy")) };
    const cur = Number(scores[ability] ?? 8);
    const next = cur + (dir === "up" ? 1 : -1);
    if (next < 8 || next > 15) return;
    const spent = Object.values(scores).reduce((a, v) => a + (POINT_COST[v] ?? 0), 0) - (POINT_COST[cur] ?? 0) + (POINT_COST[next] ?? 0);
    if (spent > POINT_BUDGET) return;
    scores[ability] = next;
    this.gen.baseScores = scores;
    this.render();
  }

  static _onSelectPackage(event, target) {
    this.gen.equipPkg[target.dataset.source] = Number(target.dataset.index);
    this.render();
  }

  static async _onRollPackages() {
    const pv = await this._getPreview();
    for (const src of pv.equipment?.sources ?? []) {
      this.gen.equipPkg[src.key] = Math.floor(Math.random() * src.packages.length);
    }
    this.render();
  }

  static _onEquipTab(event, target) {
    this.gen.equipTab = target.dataset.tab;
    this._ui.scroll["equip-grid"] = 0;
    this.render();
  }

  static _onToggleMagic() {
    this.gen.showMagic = !this.gen.showMagic;
    this.render();
  }

  static _onToggleExtra(event, target) {
    const uuid = target.dataset.uuid;
    const i = this.gen.extraItems.indexOf(uuid);
    if (i >= 0) this.gen.extraItems.splice(i, 1);
    else this.gen.extraItems.push(uuid);
    this.render();
  }

  static async _onCreateNpc(event, target) {
    const s = this.gen;
    const keepOnce = target?.dataset?.keep === "1";
    const keepBefore = s.keepAfterCreate;
    if (keepOnce) s.keepAfterCreate = true;
    if (!(s.species || s.monster)) { this._setSpeciesPick(this._pickSpecies()); this._maybeRollName(); }
    await this._fillOpenChoices();
    const n = Math.clamp(Number(s.batchCount) || 1, 1, 30);
    const tpl = s.template ? this._allTemplates().find(t => t.id === s.template) : null;
    const baseName = s.name?.trim();

    // Ordner (bei Batch: Unterordner)
    let folderId = null;
    const folderName = game.settings.get(MODULE_ID, "folderName");
    if (folderName) {
      let folder = game.folders.find(f => f.type === "Actor" && f.name === folderName && !f.folder);
      folder ??= await Folder.implementation.create({ name: folderName, type: "Actor", color: "#1F2C45" });
      folderId = folder.id;
    }
    if (n > 1) {
      const label = baseName || s.templateLabel || DataStore.get(s.class)?.name || "NSCs";
      const sub = await Folder.implementation.create({ name: `${label} ×${n}`, type: "Actor", folder: folderId, color: "#2A3A58" });
      folderId = sub.id;
    }

    let last = null, warnings = 0, shops = 0;
    const usedNames = new Map();
    const usedArt = new Set();
    for (let i = 0; i < n; i++) {
      if (i > 0 && s.batchVary) {
        if (s.nameGender !== "m" && s.nameGender !== "f") s.gender = null;
        s.artPending = true;
        if (!s.speciesLocked && !s.profileRolled) {
          // Volk nicht selbst gewählt → für jeden NSC neu würfeln (Völker-Häufigkeit)
          this._setSpeciesPick(this._pickSpecies());
          this._maybeRollName();
        }
        const prof = s.profileRolled ? profileById(s.speciesProfile) : null;
        if (tpl) await this._applyTemplate(tpl, { navigate: false, vary: true });
        else if (prof) await this._applyProfile(prof, { navigate: false, vary: true });
        else {
          if (s.nameFromProfile) this._rollName();
          s.choices = {};
          s.abilityMethod = "roll";
          s.pool = Array.from({ length: 6 }, roll4d6);
          s.baseScores = this._defaultScores("roll");
          await this._fillOpenChoices();
        }
      }
      if (s.batchVary && s.monster && s.monsterMode === "base") {
        const m = DataStore.get(s.monster);
        if (m?.hpFormula && (i > 0 || s.hpRoll == null)) s.hpRoll = await rollFormula(m.hpFormula);
      }
      if (s.artPending) await this._rollArt(usedArt);
      if (s.tokenImg) usedArt.add(s.tokenImg);
      if (n > 1) ui.notifications.info(T("Erstelle NSC {i} von {n} …", { i: i + 1, n }));
      const pv = await this._getPreview(true);
      const data = pv.actor.toObject();
      if (n > 1) {
        if (s.nameFromProfile) {
          // Namen aus dem Profil: nur bei Doppelten nummerieren
          usedNames.set(data.name, (usedNames.get(data.name) ?? 0) + 1);
          const c = usedNames.get(data.name);
          if (c > 1) data.name = `${data.name} ${c}`;
        } else data.name = `${baseName || data.name} ${i + 1}`;
      }
      data.folder = folderId;
      const tokenName = (s.nameFromProfile && s.tokenName) ? s.tokenName : data.name;
      data.prototypeToken = foundry.utils.mergeObject(data.prototypeToken ?? {}, { name: tokenName });
      last = await Actor.implementation.create(data);
      if (last && s.shop?.enabled) shops += await this._makeMerchant(last) ? 1 : 0;
      if (last && s.factionUuid) await this._joinFaction(last);
      warnings += pv.warnings.length;
    }
    if (!last) return;
    ui.notifications.info((n > 1 ? T("{n} NSCs wurden erstellt.", { n }) : T("NSC „{name}“ wurde erstellt.", { name: last.name }))
      + (shops ? " " + (shops > 1 ? T("{n} Läden eingerichtet.", { n: shops }) : T("Laden „{name}“ eingerichtet.", { name: s.shop.name })) : ""));
    if (warnings) ui.notifications.warn(T("{n} Hinweis(e) beim Aufbau – siehe Konsole (F12).", { n: warnings }));
    if (n === 1) last.sheet.render(true);
    if (!s.keepAfterCreate) this._resetGenerator();
    else if (keepOnce) {
      s.keepAfterCreate = keepBefore; if (s.nameFromProfile) this._rollName(); s.artPending = true;
      if (s.shop) s.shop.name = rollShopName(s.shop.theme);
    }
    this.render();
  }

  static async _onResetAll() {
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: T("Neu beginnen") },
      content: `<p>${T("Alle Auswahlen verwerfen und von vorne beginnen? Quellen-Filter, Stufe und HG-Einstellung bleiben erhalten.")}</p>`,
      rejectClose: false
    });
    if (!ok) return;
    this._resetGenerator();
    this.render();
  }
}
