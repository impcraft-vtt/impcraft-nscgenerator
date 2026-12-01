/**
 * Volks-Profile für Monstervölker (Baustein 3).
 *
 * monster:  Namen des Basis-Statblocks in den Kompendien (Alternativen, erster Treffer gewinnt)
 * match:    Fallback – Monster, deren Name mit diesem Wort beginnt (niedrigster HG gewinnt)
 * keep:     Monster-Merkmale, die als Volksmerkmal übernommen werden (zusätzlich zu passiven Merkmalen)
 * drop:     Merkmale, die NICHT übernommen werden (Kampfkraft statt Volk)
 * classes:  typische Klassen (Identifier, "none" = ohne Klasse) – beim Würfeln zufällig
 * backgrounds, abilities, equipment (englische Namen, "|" = Alternativen), level [von, bis], names
 */
const P = (id, label, icon, monster, match, o = {}) => ({
  id, label, icon, monster, match,
  keep: o.keep ?? [], drop: o.drop ?? [],
  classes: o.classes ?? ["none"], backgrounds: o.backgrounds ?? [],
  abilities: o.abilities ?? null, equipment: o.equipment ?? [],
  level: o.level ?? [1, 4], names: o.names ?? [], skills: o.skills ?? [], gender: o.gender ?? null
});

export const SPECIES_PROFILES = [
  P("goblin", "Goblin", "fa-solid fa-mask", ["Goblin Warrior", "Goblin"], "goblin", {
    keep: ["Nimble Escape"], drop: ["Multiattack"],
    classes: ["none", "rogue", "rogue", "fighter", "warlock", "ranger"],
    backgrounds: ["criminal", "wayfarer", "guide", "charlatan"],
    abilities: ["dex", "con", "wis"], equipment: ["Scimitar", "Shortbow", "Leather Armor"],
    names: ["Snig", "Grubnak", "Zitz", "Ruk", "Mogg", "Kribbit", "Nub", "Skabb", "Yark", "Driz", "Gobbo", "Splug"],
    skills: ["ste"]
  }),
  P("hobgoblin", "Hobgoblin", "fa-solid fa-chess-rook", ["Hobgoblin Warrior", "Hobgoblin"], "hobgoblin", {
    keep: ["Pack Tactics", "Martial Advantage"], drop: ["Multiattack", "Aura of Authority", "Parry"],
    classes: ["none", "fighter", "fighter", "paladin", "wizard"],
    backgrounds: ["soldier", "guard", "noble"],
    abilities: ["str", "con", "int"], equipment: ["Longsword", "Longbow", "Chain Mail", "Shield"],
    names: ["Karsh", "Durak", "Velk", "Morzh", "Tarrok", "Zhaal", "Krenn", "Vashka"], level: [1, 6]
  }),
  P("bugbear", "Bugbear", "fa-solid fa-paw", ["Bugbear Warrior", "Bugbear"], "bugbear", {
    keep: ["Abduct", "Grab", "Brute", "Surprise Attack"], drop: ["Multiattack"],
    classes: ["none", "fighter", "rogue", "barbarian", "ranger"],
    backgrounds: ["criminal", "guide", "soldier"],
    abilities: ["str", "dex", "con"], equipment: ["Light Hammer", "Morningstar|Mace", "Javelin", "Hide Armor"],
    names: ["Grok", "Hrund", "Murg", "Thokk", "Brug", "Uldra", "Kurgash"], skills: ["ste"]
  }),
  P("kobold", "Kobold", "fa-solid fa-dragon", ["Kobold Warrior", "Kobold"], "kobold", {
    keep: ["Pack Tactics", "Sunlight Sensitivity"], drop: [],
    classes: ["none", "none", "rogue", "sorcerer", "artificer", "ranger"],
    backgrounds: ["artisan", "criminal", "guide"],
    abilities: ["dex", "con", "int"], equipment: ["Dagger", "Sling"],
    names: ["Meepo", "Kib", "Tzik", "Irk", "Sniv", "Pox", "Yip", "Durr", "Vex"], skills: ["ste"]
  }),
  P("orc", "Orc", "fa-solid fa-hand-fist", ["Orc Warrior", "Orc"], "orc", {
    keep: ["Aggressive", "Relentless Endurance"], drop: ["Multiattack"],
    classes: ["none", "barbarian", "barbarian", "fighter", "cleric"],
    backgrounds: ["soldier", "wayfarer", "guard", "guide"],
    abilities: ["str", "con", "wis"], equipment: ["Greataxe", "Javelin", "Hide Armor"],
    names: ["Grumsh", "Thokk", "Ugarth", "Dench", "Shump", "Krusk", "Volen", "Baggi", "Engong"], skills: ["itm"]
  }),
  P("gnoll", "Gnoll", "fa-solid fa-skull", ["Gnoll Warrior", "Gnoll"], "gnoll", {
    keep: ["Rampage", "Bite"], drop: ["Multiattack"],
    classes: ["none", "barbarian", "ranger", "fighter"],
    backgrounds: ["wayfarer", "criminal"],
    abilities: ["str", "dex", "con"], equipment: ["Spear", "Longbow", "Hide Armor"],
    names: ["Yeenrak", "Khaz", "Rrakka", "Ghul", "Yipgar", "Shrek-ka", "Gnasht"]
  }),
  P("lizardfolk", "Lizardfolk", "fa-solid fa-staff-snake", ["Lizardfolk", "Lizardfolk Geomancer"], "lizardfolk", {
    keep: ["Hold Breath", "Bite"], drop: ["Multiattack"],
    classes: ["none", "druid", "ranger", "barbarian", "fighter"],
    backgrounds: ["guide", "hermit", "farmer"],
    abilities: ["con", "wis", "str"], equipment: ["Spear|Javelin", "Shield"],
    names: ["Sess'inek", "Achuak", "Ssizzar", "Thurk", "Garurt", "Kepesk", "Usk"], skills: ["sur"]
  }),
  P("aarakocra", "Aarakocra", "fa-solid fa-dove", ["Aarakocra Skirmisher", "Aarakocra"], "aarakocra", {
    keep: ["Talons"], drop: ["Multiattack"],
    classes: ["none", "monk", "ranger", "druid", "cleric"],
    backgrounds: ["guide", "wayfarer", "hermit", "sage"],
    abilities: ["dex", "wis", "con"], equipment: ["Javelin", "Quarterstaff"],
    names: ["Kleeck", "Aera", "Quaf", "Kiir", "Ruuk", "Zeed", "Aaka", "Thrii"], skills: ["prc"]
  }),
  P("kenku", "Kenku", "fa-solid fa-crow", ["Kenku"], "kenku", {
    keep: ["Mimicry"], drop: ["Eldritch Lantern"],
    classes: ["none", "rogue", "rogue", "ranger", "bard"],
    backgrounds: ["criminal", "charlatan", "entertainer"],
    abilities: ["dex", "wis", "cha"], equipment: ["Shortsword", "Shortbow"],
    names: ["Rasselnde Münze", "Klirrendes Glas", "Knarrende Tür", "Zischender Kessel", "Kratzende Feder"], skills: ["ste", "dec"]
  }),
  P("yuan-ti", "Yuan-ti", "fa-solid fa-worm", ["Yuan-ti Infiltrator", "Yuan-ti Pureblood"], "yuan-ti", {
    keep: ["Magic Resistance"], drop: ["Multiattack", "Spellcasting", "Poison Ray"],
    classes: ["none", "warlock", "rogue", "sorcerer", "cleric"],
    backgrounds: ["noble", "charlatan", "acolyte", "criminal"],
    abilities: ["cha", "dex", "int"], equipment: ["Scimitar", "Shortbow"],
    names: ["Ssarvass", "Hessitha", "Zahrith", "Sstolsk", "Issik", "Vashara"], skills: ["dec"]
  }),
  P("sahuagin", "Sahuagin", "fa-solid fa-fish", ["Sahuagin Warrior", "Sahuagin"], "sahuagin", {
    keep: ["Blood Frenzy", "Limited Amphibiousness", "Shark Telepathy", "Claw", "Claws", "Bite"], drop: ["Multiattack", "Aquatic Charge"],
    classes: ["none", "fighter", "cleric", "barbarian"],
    backgrounds: ["sailor", "soldier"],
    abilities: ["str", "con", "wis"], equipment: ["Trident|Spear"],
    names: ["Zhaas", "Krak'thul", "Ussraa", "Thrakk", "Shaalak"]
  }),
  P("merfolk", "Merfolk", "fa-solid fa-water", ["Merfolk Skirmisher", "Merfolk"], "merfolk", {
    keep: ["Amphibious"], drop: ["Multiattack"],
    classes: ["none", "druid", "ranger", "sorcerer", "bard"],
    backgrounds: ["sailor", "guide", "entertainer"],
    abilities: ["dex", "wis", "cha"], equipment: ["Trident|Spear"],
    names: ["Maeva", "Corrin", "Nerith", "Thalassa", "Oren", "Ilyra"]
  }),
  P("kuo-toa", "Kuo-toa", "fa-solid fa-frog", ["Kuo-toa"], "kuo-toa", {
    keep: ["Amphibious", "Sunlight Sensitivity"], drop: ["Sticky Shield", "Sticky Net"],
    classes: ["none", "cleric", "fighter", "monk"],
    backgrounds: ["acolyte", "sailor"],
    abilities: ["str", "wis", "con"], equipment: ["Spear", "Net"],
    names: ["Ploop", "Bloopblub", "Glurg", "Ssklop", "Gulgo"]
  }),
  P("troglodyte", "Troglodyte", "fa-solid fa-mountain", ["Troglodyte"], "troglodyte", {
    keep: ["Stench", "Sunlight Sensitivity", "Rend", "Chameleon Skin"], drop: ["Multiattack"],
    classes: ["none", "barbarian", "fighter"],
    backgrounds: ["guide"],
    abilities: ["str", "con", "dex"], equipment: ["Greatclub|Club", "Javelin"],
    names: ["Gruk", "Ssorr", "Thakk", "Ulmo"]
  }),
  P("bullywug", "Bullywug", "fa-solid fa-frog", ["Bullywug Warrior", "Bullywug"], "bullywug", {
    keep: ["Amphibious", "Speak with Frogs and Toads", "Leap"], drop: ["Multiattack"],
    classes: ["none", "druid", "ranger", "fighter"],
    backgrounds: ["farmer", "guide", "noble"],
    abilities: ["str", "con", "wis"], equipment: ["Spear", "Shield"],
    names: ["Lord Gulp", "Plipplop", "Krekket", "Bogswell", "Muckmire"]
  }),
  P("troll", "Troll", "fa-solid fa-person-rays", ["Troll"], "troll", {
    keep: ["Regeneration", "Keen Smell"], drop: ["Multiattack", "Charge", "Rend", "Loathsome Limbs"],
    classes: ["none", "barbarian", "fighter"],
    backgrounds: ["wayfarer", "guard"],
    abilities: ["str", "con", "dex"], equipment: ["Greatclub|Club", "Hide Armor"],
    names: ["Grumph", "Skrag", "Ulgrom", "Bogga", "Murk", "Hagrok"], level: [1, 6]
  }),
  P("ogre", "Ogre", "fa-solid fa-hammer", ["Ogre"], "ogre", {
    keep: [], drop: ["Multiattack"],
    classes: ["none", "none", "barbarian", "fighter"],
    backgrounds: ["guard", "farmer", "wayfarer"],
    abilities: ["str", "con", "wis"], equipment: ["Greatclub", "Javelin", "Hide Armor"],
    names: ["Grumbo", "Thunk", "Baug", "Muddle", "Gorm", "Ogrim"]
  }),
  P("hill-giant", "Hill Giant", "fa-solid fa-mountain-sun", ["Hill Giant"], "hill giant", {
    keep: [], drop: ["Multiattack", "Trash Lob", "Rock", "Tree Club"],
    classes: ["none", "barbarian", "fighter"],
    backgrounds: ["farmer", "guard"],
    abilities: ["str", "con", "wis"], equipment: ["Greatclub"],
    names: ["Grugg", "Murla", "Tok", "Hurvig"], level: [1, 6]
  }),
  P("minotaur", "Minotaur", "fa-solid fa-horse-head", ["Minotaur of Baphomet", "Minotaur"], "minotaur", {
    keep: ["Labyrinthine Recall", "Gore"], drop: ["Abyssal Glaive", "Reckless"],
    classes: ["none", "barbarian", "fighter", "paladin"],
    backgrounds: ["soldier", "guard", "sailor"],
    abilities: ["str", "con", "wis"], equipment: ["Greataxe"],
    names: ["Kragor", "Bruth", "Tavrok", "Asterion", "Mavra"]
  }),
  P("centaur", "Centaur", "fa-solid fa-horse", ["Centaur Trooper", "Centaur"], "centaur", {
    keep: ["Hooves", "Trampling Charge"], drop: ["Multiattack"],
    classes: ["none", "ranger", "druid", "fighter", "bard"],
    backgrounds: ["guide", "wayfarer", "hermit"],
    abilities: ["str", "wis", "dex"], equipment: ["Pike|Spear", "Longbow"],
    names: ["Elanthir", "Pyrrhos", "Kythera", "Borveth", "Ilmara"]
  }),
  P("satyr", "Satyr", "fa-solid fa-music", ["Satyr"], "satyr", {
    keep: ["Magic Resistance", "Hooves", "Ram", "Mockery"], drop: ["Multiattack"],
    classes: ["none", "bard", "bard", "rogue", "druid"],
    backgrounds: ["entertainer", "charlatan", "wayfarer"],
    abilities: ["cha", "dex", "con"], equipment: ["Shortsword", "Shortbow", "Pan Flute|Flute"],
    names: ["Pip", "Thessaly", "Faunos", "Lyric", "Bramble"]
  }),
  P("githyanki", "Githyanki", "fa-solid fa-meteor", ["Githyanki Warrior", "Githyanki"], "githyanki", {
    keep: ["Misty Step"], drop: ["Multiattack", "Psi Blade", "Spellcasting"],
    classes: ["none", "fighter", "fighter", "wizard", "paladin"],
    backgrounds: ["soldier", "noble", "wayfarer"],
    abilities: ["str", "int", "con"], equipment: ["Greatsword", "Half Plate Armor|Scale Mail"],
    names: ["Vlaakith", "Zar'ith", "Gish", "Kar'zak", "Jhestra", "Ve'kann"], level: [1, 6]
  }),
  P("githzerai", "Githzerai", "fa-solid fa-yin-yang", ["Githzerai Monk", "Githzerai"], "githzerai", {
    keep: ["Psionic Defense", "Psi-Powered Leap"], drop: ["Multiattack", "Psi Strike", "Spellcasting"],
    classes: ["none", "monk", "monk", "wizard", "rogue"],
    backgrounds: ["hermit", "sage", "acolyte"],
    abilities: ["wis", "dex", "int"], equipment: ["Quarterstaff"],
    names: ["Kalla", "Zerth", "Duurn", "Ilshra", "Menyar"]
  }),
  P("duergar", "Duergar", "fa-solid fa-gem", ["Duergar Soldier", "Duergar"], "duergar", {
    keep: ["Duergar Resilience", "Sunlight Sensitivity", "Enlarge", "Invisibility"], drop: ["Multiattack"],
    classes: ["none", "fighter", "cleric", "artificer", "rogue"],
    backgrounds: ["artisan", "soldier", "criminal"],
    abilities: ["con", "str", "wis"], equipment: ["War Pick|Warhammer", "Javelin", "Scale Mail", "Shield"],
    names: ["Thrasha", "Grimbrand", "Duurgrim", "Korgrin", "Hlinna", "Morduk"]
  }),
  P("drow", "Drow", "fa-solid fa-spider", ["Drow", "Drow Elite Warrior"], "drow", {
    keep: ["Fey Ancestry", "Sunlight Sensitivity"], drop: ["Multiattack"],
    classes: ["none", "rogue", "cleric", "wizard", "warlock", "fighter"],
    backgrounds: ["noble", "criminal", "acolyte", "soldier"],
    abilities: ["dex", "cha", "wis"], equipment: ["Shortsword", "Hand Crossbow", "Chain Shirt"],
    names: ["Zaknafein", "Viconia", "Ilphrin", "Quenthel", "Nalfein", "Shi'nayne", "Velkyn"], skills: ["ste"]
  }),
  P("thri-kreen", "Thri-kreen", "fa-solid fa-bug", ["Thri-kreen Marauder", "Thri-kreen"], "thri-kreen", {
    keep: ["Leap", "Chameleon Carapace"], drop: ["Multiattack"],
    classes: ["none", "ranger", "monk", "fighter"],
    backgrounds: ["wayfarer", "guide", "hermit"],
    abilities: ["dex", "wis", "con"], equipment: ["Glaive|Spear", "Javelin"],
    names: ["Kat'chka", "Tik-tak", "Zzrk", "Chak'ri"]
  }),
  P("gnome-deep", "Deep Gnome", "fa-solid fa-hill-rockslide", ["Deep Gnome", "Svirfneblin"], "deep gnome", {
    keep: ["Gnome Cunning", "Stone Camouflage"], drop: [],
    classes: ["none", "rogue", "wizard", "artificer", "ranger"],
    backgrounds: ["artisan", "guide", "merchant"],
    abilities: ["int", "dex", "con"], equipment: ["War Pick|Pick", "Dart"],
    names: ["Belwar", "Kazook", "Brickers", "Durthan", "Krieg"]
  }),
  P("werewolf", "Werewolf", "fa-solid fa-moon", ["Werewolf"], "werewolf", {
    keep: ["Shape-Shift", "Pack Tactics"], drop: ["Multiattack", "Bite", "Scratch", "Longbow"],
    classes: ["none", "ranger", "barbarian", "fighter", "rogue"],
    backgrounds: ["wayfarer", "guide", "farmer", "criminal"],
    abilities: ["str", "con", "wis"], equipment: ["Handaxe|Spear", "Leather Armor"],
    names: ["Wolfram", "Greta", "Ulric", "Mira", "Bertold"], skills: ["prc"]
  }),
  P("wererat", "Wererat", "fa-solid fa-moon", ["Wererat"], "wererat", {
    keep: ["Shape-Shift"], drop: ["Multiattack", "Bite", "Scratch", "Hand Crossbow"],
    classes: ["none", "rogue", "rogue", "warlock"],
    backgrounds: ["criminal", "charlatan", "wayfarer"],
    abilities: ["dex", "con", "cha"], equipment: ["Shortsword", "Hand Crossbow|Light Crossbow"],
    names: ["Squeak", "Lothar", "Mina", "Nils", "Kriz"], skills: ["ste"]
  }),
  P("grimlock", "Grimlock", "fa-solid fa-eye-slash", ["Grimlock"], "grimlock", {
    keep: [],
    drop: ["Bone Cudgel"], classes: ["none", "barbarian", "fighter"], backgrounds: ["guide"],
    abilities: ["str", "con", "wis"], equipment: ["Club|Greatclub"], names: ["Grak", "Vrr", "Hssk", "Murt"]
  }),
  P("quaggoth", "Quaggoth", "fa-solid fa-paw", ["Quaggoth"], "quaggoth", {
    keep: ["Bloodied Fury"],
    drop: ["Multiattack", "Claw"], classes: ["none", "barbarian", "druid"], backgrounds: ["guide", "hermit"],
    abilities: ["str", "con", "wis"], names: ["Ruurk", "Ghaal", "Thrumm"]
  }),
  P("winged-kobold", "Winged Kobold", "fa-solid fa-feather", ["Winged Kobold"], "winged kobold", {
    keep: ["Pack Tactics", "Sunlight Sensitivity"], classes: ["none", "rogue", "sorcerer", "ranger"],
    backgrounds: ["criminal", "guide"], abilities: ["dex", "con", "cha"], equipment: ["Dagger", "Sling"],
    names: ["Zipp", "Kret", "Flitt", "Ssak"]
  }),
  P("myconid", "Myconid", "fa-solid fa-seedling", ["Myconid Adult"], "myconid", {
    drop: ["Slam", "Pacifying Spores", "Animating Spores", "Multiattack"],
    keep: ["Sun Sickness", "Rapport Spores"],
    classes: ["none", "druid", "druid"], backgrounds: ["hermit", "sage"],
    abilities: ["wis", "con", "str"], names: ["Basidi", "Sporus", "Mycel", "Phylo"]
  }),
  /* ---------------- Erweiterung 0.12 ---------------- */
  P("doppelganger", "Doppelganger", "fa-solid fa-masks-theater", ["Doppelganger"], "doppelganger", {
    keep: ["Shape-Shift", "Read Thoughts"], drop: ["Multiattack", "Slam", "Unsettling Visage"],
    classes: ["none", "rogue", "rogue", "bard", "warlock"], backgrounds: ["charlatan", "criminal", "noble", "merchant"],
    abilities: ["dex", "cha", "wis"], equipment: ["Dagger", "Hand Crossbow|Light Crossbow"], skills: ["dec", "ins"]
  }),
  P("werebear", "Werebear", "fa-solid fa-paw", ["Werebear"], "werebear", {
    keep: ["Shape-Shift"], drop: ["Multiattack", "Bite", "Rend", "Handaxe"],
    classes: ["none", "druid", "ranger", "barbarian"], backgrounds: ["hermit", "guide", "farmer"],
    abilities: ["str", "con", "wis"], equipment: ["Handaxe|Greataxe", "Hide Armor"], skills: ["nat"]
  }),
  P("wereboar", "Wereboar", "fa-solid fa-paw", ["Wereboar"], "wereboar", {
    keep: ["Shape-Shift"], drop: ["Multiattack", "Gore", "Tusk", "Javelin"],
    classes: ["none", "barbarian", "fighter"], backgrounds: ["farmer", "wayfarer", "criminal"],
    abilities: ["str", "con", "dex"], equipment: ["Maul|Greatclub", "Hide Armor"]
  }),
  P("weretiger", "Weretiger", "fa-solid fa-paw", ["Weretiger"], "weretiger", {
    keep: ["Shape-Shift", "Prowl"], drop: ["Multiattack", "Bite", "Scratch", "Longbow"],
    classes: ["none", "ranger", "rogue", "monk"], backgrounds: ["guide", "noble", "entertainer"],
    abilities: ["dex", "str", "wis"], equipment: ["Scimitar", "Longbow", "Leather Armor"], skills: ["ste"]
  }),
  P("ogrillon", "Half-Ogre", "fa-solid fa-hammer", ["Ogrillon Ogre"], "ogrillon", {
    drop: ["Multiattack"], classes: ["none", "fighter", "barbarian"], backgrounds: ["soldier", "guard", "criminal", "farmer"],
    abilities: ["str", "con", "dex"], equipment: ["Greatclub|Battleaxe", "Javelin", "Hide Armor"],
    names: ["Brugo", "Thudd", "Grenna", "Moll", "Krag", "Ulma", "Borr"]
  }),
  P("azer", "Azer", "fa-solid fa-fire", ["Azer Sentinel", "Azer"], "azer", {
    keep: ["Fire Aura", "Illumination"], drop: ["Multiattack", "Burning Hammer", "Flame Burst", "Spellcasting", "Hellish Rebuke"],
    classes: ["none", "none", "fighter", "cleric", "artificer"], backgrounds: ["artisan", "soldier", "guard"],
    abilities: ["str", "con", "int"], equipment: ["Warhammer", "Shield", "Smith's Tools"]
  }),
  P("green-hag", "Green Hag", "fa-solid fa-leaf", ["Green Hag"], "green hag", {
    keep: ["Amphibious", "Mimicry"], drop: ["Multiattack", "Claw", "Spellcasting", "Coven Magic"],
    classes: ["none", "none", "warlock", "druid"], backgrounds: ["hermit", "charlatan"], gender: "f",
    abilities: ["wis", "cha", "con"], equipment: ["Herbalism Kit", "Quarterstaff"], skills: ["nat", "dec"],
    names: ["Mother Gribble", "Auntie Moss", "Granny Thistle", "Old Nettle", "Mother Murk", "Auntie Bramble", "Granny Rot"]
  }),
  P("sea-hag", "Sea Hag", "fa-solid fa-water", ["Sea Hag"], "sea hag", {
    keep: ["Amphibious", "Vile Appearance", "Illusory Appearance"], drop: ["Claw", "Death Glare", "Coven Magic"],
    classes: ["none", "none", "warlock"], backgrounds: ["hermit", "sailor"], gender: "f",
    abilities: ["wis", "cha", "con"], equipment: ["Dagger", "Net"],
    names: ["Mother Brine", "Auntie Kelp", "Granny Barnacle", "Old Salt-Meg", "Mother Drowning"]
  }),
  P("dryad", "Dryad", "fa-solid fa-tree", ["Dryad"], "dryad", {
    keep: ["Magic Resistance", "Speak with Beasts and Plants", "Tree Stride"], drop: ["Multiattack", "Vine Lash", "Thorn Burst", "Spellcasting"],
    classes: ["none", "druid", "druid", "ranger", "bard"], backgrounds: ["hermit", "guide"], gender: "f",
    abilities: ["wis", "cha", "dex"], equipment: ["Quarterstaff", "Herbalism Kit"], skills: ["nat"],
    names: ["Willowshade", "Ashleaf", "Elmira", "Rowan", "Hazelwhisper", "Birchsong", "Oakenmoon", "Thistledown"]
  }),
  P("harpy", "Harpy", "fa-solid fa-feather", ["Harpy"], "harpy", {
    keep: ["Luring Song"], drop: ["Claw"],
    classes: ["none", "bard", "rogue", "warlock"], backgrounds: ["criminal", "entertainer", "wayfarer"], gender: "f",
    abilities: ["cha", "dex", "con"], equipment: ["Club|Dagger"],
    names: ["Shriekla", "Kessra", "Vyxa", "Raka", "Skreela", "Morrigaa"]
  }),
  P("merrow", "Merrow", "fa-solid fa-anchor", ["Merrow"], "merrow", {
    keep: ["Amphibious"], drop: ["Multiattack", "Bite", "Claw", "Harpoon"],
    classes: ["none", "barbarian", "fighter"], backgrounds: ["sailor", "criminal"],
    abilities: ["str", "con", "dex"], equipment: ["Trident|Spear", "Net"],
    names: ["Gullgut", "Brakka", "Sloshjaw", "Murka", "Kelpfang"]
  }),
  P("medusa", "Medusa", "fa-solid fa-staff-snake", ["Medusa"], "medusa", {
    keep: ["Petrifying Gaze"], drop: ["Multiattack", "Claw", "Snake Hair", "Poison Ray"],
    classes: ["none", "warlock", "sorcerer", "rogue"], backgrounds: ["noble", "hermit", "sage"], gender: "f",
    abilities: ["dex", "cha", "con"], equipment: ["Shortsword", "Longbow"],
    names: ["Lysandra", "Theodora", "Kassiope", "Melantha", "Ismene", "Xanthe", "Phaedra"]
  }),
  P("drider", "Drider", "fa-solid fa-spider", ["Drider"], "drider", {
    keep: ["Spider Climb", "Sunlight Sensitivity", "Web Walker"], drop: ["Multiattack", "Foreleg", "Poison Burst", "Magic of the Spider Queen"],
    classes: ["none", "fighter", "ranger", "warlock"], backgrounds: ["criminal", "hermit", "soldier"],
    abilities: ["dex", "con", "wis"], equipment: ["Longsword", "Longbow"]
  }),
  P("mind-flayer", "Mind Flayer", "fa-solid fa-brain", ["Mind Flayer"], "mind flayer", {
    keep: ["Magic Resistance"], drop: ["Extract Brain", "Tentacles", "Mind Blast", "Spellcasting"],
    classes: ["none", "wizard", "warlock", "sorcerer"], backgrounds: ["sage", "noble"],
    abilities: ["int", "wis", "cha"], equipment: ["Robe"],
    names: ["Xyr'thaal", "Qlaraxis", "Ilthuun", "Zhaeroth", "Mhirrax", "Tsss'quul"]
  }),
  P("stone-giant", "Stone Giant", "fa-solid fa-mountain", ["Stone Giant"], "stone giant", {
    keep: [], drop: ["Multiattack", "Stone Club", "Boulder", "Deflect Missile"],
    classes: ["none", "druid", "fighter", "monk"], backgrounds: ["artisan", "hermit", "sage"],
    abilities: ["str", "con", "wis"], names: ["Kaltan", "Brenna", "Oruk", "Hadra", "Grimnar", "Sefa"], level: [1, 5]
  }),
  P("frost-giant", "Frost Giant", "fa-solid fa-snowflake", ["Frost Giant"], "frost giant", {
    keep: [],
    drop: ["Multiattack", "Frost Axe", "Great Bow", "War Cry"],
    classes: ["none", "barbarian", "fighter"], backgrounds: ["soldier", "wayfarer"],
    abilities: ["str", "con", "wis"], names: ["Hrothgar", "Skadi", "Ulfrik", "Brynja", "Thrym", "Ragna"], level: [1, 5]
  }),
  P("cyclops", "Cyclops", "fa-solid fa-eye", ["Cyclops Sentry", "Cyclops"], "cyclops", {
    keep: ["Limited Foresight"], drop: ["Multiattack", "Stone Club", "Rock"],
    classes: ["none", "fighter", "barbarian"], backgrounds: ["farmer", "guard"],
    abilities: ["str", "con", "wis"], names: ["Polyx", "Brontes", "Argo", "Thoa", "Kronn"]
  }),
  P("ettin", "Ettin", "fa-solid fa-people-pulling", ["Ettin"], "ettin", {
    keep: [], drop: ["Multiattack", "Battleaxe", "Morningstar"],
    classes: ["none", "barbarian", "fighter"], backgrounds: ["guard", "criminal"],
    abilities: ["str", "con", "wis"], names: ["Grim-and-Grum", "Tok-and-Tik", "Rugg-and-Mugg", "Bash-and-Brak"]
  }),
  P("oni", "Oni", "fa-solid fa-mask", ["Oni"], "oni", {
    keep: ["Regeneration", "Shape-Shift", "Invisibility"], drop: ["Multiattack", "Claw", "Nightmare Ray", "Spellcasting"],
    classes: ["none", "warlock", "fighter", "rogue"], backgrounds: ["noble", "charlatan", "criminal"],
    abilities: ["str", "cha", "con"], equipment: ["Glaive"], names: ["Akuro", "Shuten", "Ibara", "Kurogane", "Yamaka"]
  }),
  P("fomorian", "Fomorian", "fa-solid fa-skull", ["Fomorian"], "fomorian", {
    keep: [],
    drop: ["Multiattack", "Stone Club", "Warping Hex"],
    classes: ["none", "barbarian", "warlock"], backgrounds: ["criminal", "hermit"],
    abilities: ["str", "con", "cha"], names: ["Balor-Ma", "Cethlenn", "Elath", "Bres", "Tethra"]
  }),
  P("pixie", "Pixie", "fa-solid fa-wand-sparkles", ["Pixie"], "pixie", {
    keep: ["Magic Resistance"], drop: ["Faerie Dust", "Spellcasting", "Burst of Wonder"],
    classes: ["none", "bard", "sorcerer", "druid"], backgrounds: ["entertainer", "charlatan"],
    abilities: ["dex", "cha", "wis"], names: ["Pip", "Bramblewink", "Dewdrop", "Tansy", "Flicker", "Moonmote", "Puck"]
  }),
  P("sprite", "Sprite", "fa-solid fa-feather-pointed", ["Sprite"], "sprite", {
    keep: ["Heart Sight", "Invisibility"], drop: ["Needle Sword", "Enchanting Bow"],
    classes: ["none", "ranger", "rogue", "druid"], backgrounds: ["guide", "guard"],
    abilities: ["dex", "wis", "cha"], equipment: ["Shortbow"], names: ["Thistlewing", "Glim", "Sorrelspark", "Quill", "Bellflower", "Nettlewhisk"]
  }),
  P("groundling", "Groundling", "fa-solid fa-mountain-city", ["Groundling Grunt", "Groundling"], "groundling", {
    equipment: ["Sling", "Dagger"],
    keep: ["Go to Ground", "Claw"],
    drop: ["Multiattack", "Sling", "Dagger"], classes: ["none", "fighter", "rogue", "barbarian"], backgrounds: ["criminal", "soldier", "guide"],
    abilities: ["str", "con", "dex"]
  }),
  P("vulkoori", "Vulkoori", "fa-solid fa-bug", ["Vulkoori Stingblade", "Vulkoori"], "vulkoori", {
    equipment: ["Shortsword|Scimitar", "Boomerang|Javelin"],
    keep: ["Fey Ancestry"],
    drop: ["Stingblade", "Boomerang", "Venom Staff", "Spellcasting", "Intensify Poison"], classes: ["none", "fighter", "rogue", "cleric"], backgrounds: ["criminal", "soldier", "acolyte"],
    abilities: ["dex", "con", "wis"]
  }),
  P("vampire-spawn", "Vampire Spawn", "fa-solid fa-droplet", ["Vampire Spawn"], "vampire spawn", {
    keep: ["Spider Climb", "Vampire Weakness", "Deathless Agility"], drop: ["Multiattack", "Claw", "Bite"],
    classes: ["none", "rogue", "fighter", "warlock"], backgrounds: ["noble", "criminal", "charlatan"],
    abilities: ["dex", "str", "cha"], equipment: ["Rapier|Shortsword"], skills: ["ste"]
  })
];
