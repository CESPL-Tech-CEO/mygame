import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { encodePngRGBA } from './lib/png.mjs';
import { ditherNoise, fillRect, makeCanvas, outlineRect, rgba, setPx, drawTextCI } from './lib/pixel.mjs';

const ROOT = path.resolve(process.cwd());

const args = new Set(process.argv.slice(2));
const WANT_DIST = args.has('--dist');

// “Safe” min engine version: keep reasonably low so it still imports on the latest stable.
// (Any newer Bedrock version should accept this.)
const MIN_ENGINE_VERSION = [1, 20, 80];

const AUTHOR = 'CIServerModding';
const NAMESPACE = 'cis';
const ADDON_NAME = 'CIServerModding Armour & Weapons';

const BP_DIR = path.join(ROOT, 'packs', 'CIServerModding_ArmourAndWeapons_BP');
const RP_DIR = path.join(ROOT, 'packs', 'CIServerModding_ArmourAndWeapons_RP');

// Pre-generated UUIDs so diffs are stable.
const UUIDS = {
  bpHeader: 'c1a18910-4e69-4be3-a45a-dc841f0cde8c',
  bpModule: 'f8ebeba9-e3f1-42da-ba4e-55ed153277df',
  rpHeader: 'fe5c0133-eb0d-433a-a075-62e435a5c1cd',
  rpModule: '1fd0aa6b-893a-4179-8dde-08840840f105'
};

const MATERIALS = [
  {
    key: 'bronze',
    label: 'Bronze',
    baseItem: { type: 'ingot', id: 'bronze_ingot' },
    palette: { dark: rgba(74, 45, 25), mid: rgba(168, 104, 55), light: rgba(235, 177, 110), shine: rgba(255, 236, 196) },
    stats: { swordDamage: 7, axeDamage: 9, durability: 420, armor: { head: 2, chest: 6, legs: 5, feet: 2 } }
  },
  {
    key: 'steel',
    label: 'Steel',
    baseItem: { type: 'ingot', id: 'steel_ingot' },
    palette: { dark: rgba(25, 28, 32), mid: rgba(96, 104, 112), light: rgba(182, 194, 206), shine: rgba(240, 245, 250) },
    stats: { swordDamage: 8, axeDamage: 10, durability: 680, armor: { head: 3, chest: 7, legs: 6, feet: 3 } }
  },
  {
    key: 'silver',
    label: 'Silver',
    baseItem: { type: 'ingot', id: 'silver_ingot' },
    palette: { dark: rgba(30, 34, 42), mid: rgba(155, 165, 188), light: rgba(212, 223, 240), shine: rgba(255, 255, 255) },
    stats: { swordDamage: 7, axeDamage: 9, durability: 540, armor: { head: 2, chest: 6, legs: 5, feet: 2 } }
  },
  {
    key: 'ruby',
    label: 'Ruby',
    baseItem: { type: 'gem', id: 'ruby_gem' },
    palette: { dark: rgba(55, 6, 10), mid: rgba(166, 19, 33), light: rgba(240, 92, 96), shine: rgba(255, 220, 220) },
    stats: { swordDamage: 9, axeDamage: 11, durability: 820, armor: { head: 3, chest: 8, legs: 6, feet: 3 } }
  },
  {
    key: 'sapphire',
    label: 'Sapphire',
    baseItem: { type: 'gem', id: 'sapphire_gem' },
    palette: { dark: rgba(6, 22, 55), mid: rgba(19, 75, 166), light: rgba(92, 160, 240), shine: rgba(220, 240, 255) },
    stats: { swordDamage: 9, axeDamage: 11, durability: 820, armor: { head: 3, chest: 8, legs: 6, feet: 3 } }
  },
  {
    key: 'amethyst',
    label: 'Amethyst',
    baseItem: { type: 'gem', id: 'amethyst_gem' },
    palette: { dark: rgba(36, 10, 55), mid: rgba(118, 35, 166), light: rgba(202, 118, 240), shine: rgba(250, 240, 255) },
    stats: { swordDamage: 8, axeDamage: 10, durability: 700, armor: { head: 3, chest: 7, legs: 6, feet: 3 } }
  },
  {
    key: 'obsidian',
    label: 'Obsidian',
    baseItem: { type: 'shard', id: 'obsidian_shard' },
    palette: { dark: rgba(10, 5, 15), mid: rgba(44, 22, 66), light: rgba(100, 72, 150), shine: rgba(190, 175, 230) },
    stats: { swordDamage: 10, axeDamage: 12, durability: 980, armor: { head: 4, chest: 9, legs: 7, feet: 4 } }
  },
  {
    key: 'mythril',
    label: 'Mythril',
    baseItem: { type: 'ingot', id: 'mythril_ingot' },
    palette: { dark: rgba(6, 35, 33), mid: rgba(17, 117, 108), light: rgba(102, 224, 205), shine: rgba(220, 255, 250) },
    stats: { swordDamage: 10, axeDamage: 12, durability: 1100, armor: { head: 4, chest: 10, legs: 8, feet: 4 } }
  },
  {
    key: 'sunsteel',
    label: 'Sunsteel',
    baseItem: { type: 'ingot', id: 'sunsteel_ingot' },
    palette: { dark: rgba(70, 28, 5), mid: rgba(199, 111, 10), light: rgba(255, 199, 72), shine: rgba(255, 250, 210) },
    stats: { swordDamage: 9, axeDamage: 11, durability: 900, armor: { head: 3, chest: 8, legs: 7, feet: 3 } }
  },
  {
    key: 'shadowsteel',
    label: 'Shadowsteel',
    baseItem: { type: 'ingot', id: 'shadowsteel_ingot' },
    palette: { dark: rgba(0, 0, 0), mid: rgba(30, 30, 45), light: rgba(95, 95, 130), shine: rgba(200, 200, 255) },
    stats: { swordDamage: 11, axeDamage: 13, durability: 1250, armor: { head: 4, chest: 10, legs: 8, feet: 4 } }
  }
];

async function ensureDir(p) {
  await fs.mkdir(p, { recursive: true });
}

async function writeJson(p, obj) {
  await ensureDir(path.dirname(p));
  await fs.writeFile(p, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

async function writePng(p, canvas) {
  await ensureDir(path.dirname(p));
  const buf = encodePngRGBA({ width: canvas.width, height: canvas.height, rgba: canvas.data });
  await fs.writeFile(p, buf);
}

function texKey(id) {
  return `${NAMESPACE}_${id}`;
}

function itemId(name) {
  return `${NAMESPACE}:${name}`;
}

function armorSlot(piece) {
  switch (piece) {
    case 'helmet':
      return 'slot.armor.head';
    case 'chestplate':
      return 'slot.armor.chest';
    case 'leggings':
      return 'slot.armor.legs';
    case 'boots':
      return 'slot.armor.feet';
    default:
      throw new Error(`Unknown armor piece: ${piece}`);
  }
}

function makeIngotIcon(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  // Ingot body
  fillRect(c, 3, 6, 10, 6, pal.mid);
  outlineRect(c, 3, 6, 10, 6, pal.dark);
  // Highlights
  fillRect(c, 4, 7, 8, 1, pal.light);
  fillRect(c, 4, 8, 1, 3, pal.light);
  setPx(c, 11, 10, pal.shine);
  ditherNoise(c, pal.light, 0.04, seed);
  return c;
}

function makeGemIcon(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  // Diamond-ish gem
  for (let y = 4; y <= 11; y++) {
    const w = y <= 7 ? (y - 3) : (12 - y);
    for (let x = 8 - w; x <= 7 + w; x++) {
      setPx(c, x, y, pal.mid);
    }
  }
  // Facets
  for (let y = 5; y <= 10; y++) {
    setPx(c, 8, y, pal.light);
  }
  setPx(c, 7, 6, pal.light);
  setPx(c, 9, 6, pal.light);
  setPx(c, 8, 5, pal.shine);
  // Outline
  outlineRect(c, 5, 4, 6, 8, pal.dark);
  ditherNoise(c, pal.light, 0.06, seed);
  return c;
}

function makeShardIcon(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  // Jagged shard
  const pts = [
    [7, 3], [9, 5], [11, 6], [10, 9], [12, 12], [8, 13], [5, 11], [4, 7]
  ];
  // Fill using simple bounding scan
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      // winding ray-cast
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], yi = pts[i][1];
        const xj = pts[j][0], yj = pts[j][1];
        const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
        if (intersect) inside = !inside;
      }
      if (inside) setPx(c, x, y, pal.mid);
    }
  }
  // Shadow + highlight
  for (let y = 4; y < 14; y++) setPx(c, 8, y, pal.light);
  for (let x = 4; x < 12; x++) setPx(c, x, 11, pal.dark);
  setPx(c, 8, 5, pal.shine);
  ditherNoise(c, pal.light, 0.05, seed);
  return c;
}

function makeSwordIcon(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  // Blade
  for (let y = 2; y <= 11; y++) {
    setPx(c, 8, y, pal.light);
    if (y >= 4) setPx(c, 7, y, pal.mid);
    if (y >= 6) setPx(c, 9, y, pal.mid);
  }
  // Tip
  setPx(c, 8, 1, pal.shine);
  setPx(c, 8, 2, pal.shine);
  // Guard
  fillRect(c, 6, 12, 5, 1, pal.dark);
  // Handle
  fillRect(c, 8, 13, 1, 2, rgba(92, 58, 30));
  setPx(c, 7, 14, rgba(92, 58, 30));
  // Pommel
  setPx(c, 8, 15, pal.dark);
  ditherNoise(c, pal.shine, 0.02, seed);
  return c;
}

function makeAxeIcon(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  // Handle
  for (let y = 3; y <= 15; y++) {
    setPx(c, 7, y, rgba(92, 58, 30));
    if (y >= 8) setPx(c, 8, y, rgba(80, 48, 25));
  }
  // Head
  fillRect(c, 8, 4, 5, 5, pal.mid);
  outlineRect(c, 8, 4, 5, 5, pal.dark);
  fillRect(c, 9, 5, 3, 1, pal.light);
  setPx(c, 12, 7, pal.shine);
  ditherNoise(c, pal.light, 0.03, seed);
  return c;
}

function makeArmorIcon(pal, piece, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  const D = pal.dark, M = pal.mid, L = pal.light, S = pal.shine;
  if (piece === 'helmet') {
    fillRect(c, 4, 4, 8, 7, M);
    outlineRect(c, 4, 4, 8, 7, D);
    fillRect(c, 5, 6, 6, 2, rgba(0, 0, 0, 0));
    fillRect(c, 5, 5, 6, 1, L);
    setPx(c, 10, 6, S);
  } else if (piece === 'chestplate') {
    fillRect(c, 4, 3, 8, 10, M);
    outlineRect(c, 4, 3, 8, 10, D);
    fillRect(c, 3, 4, 2, 7, M);
    fillRect(c, 11, 4, 2, 7, M);
    outlineRect(c, 3, 4, 2, 7, D);
    outlineRect(c, 11, 4, 2, 7, D);
    fillRect(c, 5, 5, 6, 1, L);
    setPx(c, 10, 7, S);
  } else if (piece === 'leggings') {
    fillRect(c, 4, 3, 8, 5, M);
    outlineRect(c, 4, 3, 8, 5, D);
    fillRect(c, 5, 8, 3, 6, M);
    fillRect(c, 8, 8, 3, 6, M);
    outlineRect(c, 5, 8, 3, 6, D);
    outlineRect(c, 8, 8, 3, 6, D);
    fillRect(c, 5, 4, 6, 1, L);
    setPx(c, 9, 10, S);
  } else if (piece === 'boots') {
    fillRect(c, 5, 8, 3, 6, M);
    fillRect(c, 8, 8, 3, 6, M);
    outlineRect(c, 5, 8, 3, 6, D);
    outlineRect(c, 8, 8, 3, 6, D);
    fillRect(c, 5, 13, 4, 2, D);
    fillRect(c, 7, 13, 4, 2, D);
    setPx(c, 9, 9, L);
    setPx(c, 10, 10, S);
  } else {
    throw new Error(`Unknown armor piece for icon: ${piece}`);
  }
  ditherNoise(c, L, 0.03, seed);
  return c;
}

function buildBpManifest() {
  return {
    format_version: 2,
    header: {
      name: `${ADDON_NAME} (BP)`,
      description: `Massive armour and weapons expansion by ${AUTHOR}.`,
      uuid: UUIDS.bpHeader,
      version: [0, 0, 1],
      min_engine_version: MIN_ENGINE_VERSION
    },
    modules: [
      {
        type: 'data',
        uuid: UUIDS.bpModule,
        version: [0, 0, 1]
      }
    ],
    dependencies: [
      {
        uuid: UUIDS.rpHeader,
        version: [0, 0, 1]
      }
    ],
    metadata: {
      authors: [AUTHOR],
      license: 'Apache-2.0'
    }
  };
}

function buildRpManifest() {
  return {
    format_version: 2,
    header: {
      name: `${ADDON_NAME} (RP)`,
      description: `Resources for ${ADDON_NAME} by ${AUTHOR}.`,
      uuid: UUIDS.rpHeader,
      version: [0, 0, 1],
      min_engine_version: MIN_ENGINE_VERSION
    },
    modules: [
      {
        type: 'resources',
        uuid: UUIDS.rpModule,
        version: [0, 0, 1]
      }
    ],
    dependencies: [
      {
        uuid: UUIDS.bpHeader,
        version: [0, 0, 1]
      }
    ],
    metadata: {
      authors: [AUTHOR],
      license: 'Apache-2.0'
    }
  };
}

function bpItemFile(identifier, category, components) {
  return {
    format_version: '1.20.80',
    'minecraft:item': {
      description: {
        identifier,
        category
      },
      components
    }
  };
}

function recipeShaped({ id, pattern, key, result }) {
  return {
    format_version: '1.20.80',
    'minecraft:recipe_shaped': {
      description: { identifier: id },
      tags: ['crafting_table'],
      pattern,
      key,
      result
    }
  };
}

function recipeShapeless({ id, ingredients, result }) {
  return {
    format_version: '1.20.80',
    'minecraft:recipe_shapeless': {
      description: { identifier: id },
      tags: ['crafting_table'],
      ingredients,
      result
    }
  };
}

function langKey(itemName) {
  return `item.${NAMESPACE}:${itemName}.name`;
}

async function generate() {
  // Clean existing output
  await fs.rm(path.join(ROOT, 'packs'), { recursive: true, force: true });
  await ensureDir(BP_DIR);
  await ensureDir(RP_DIR);

  // Manifests
  await writeJson(path.join(BP_DIR, 'manifest.json'), buildBpManifest());
  await writeJson(path.join(RP_DIR, 'manifest.json'), buildRpManifest());

  // Texts
  const langLines = [];
  langLines.push(`# ${ADDON_NAME}`);
  langLines.push(`# Author: ${AUTHOR}`);
  langLines.push('');

  // Texture atlas map
  const textureData = {};

  // Base item recipes + icons
  for (let i = 0; i < MATERIALS.length; i++) {
    const m = MATERIALS[i];
    const baseName = m.baseItem.id;
    const baseIdentifier = itemId(baseName);
    const baseTex = texKey(baseName);

    langLines.push(`${langKey(baseName)}=${m.label} ${m.baseItem.type === 'ingot' ? 'Ingot' : m.baseItem.type === 'gem' ? 'Gem' : 'Shard'}`);

    await writeJson(
      path.join(BP_DIR, 'items', `${baseName}.json`),
      bpItemFile(baseIdentifier, 'Items', {
        'minecraft:icon': { texture: baseTex },
        'minecraft:max_stack_size': 64
      })
    );

    // Crafting recipes for base items
    const baseRecipeId = itemId(`recipe/${baseName}`);
    if (m.key === 'bronze') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShaped({
          id: baseRecipeId,
          pattern: ['CI', 'IC'],
          key: {
            C: { item: 'minecraft:copper_ingot' },
            I: { item: 'minecraft:iron_ingot' }
          },
          result: { item: baseIdentifier, count: 1 }
        })
      );
    } else if (m.key === 'steel') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShapeless({
          id: baseRecipeId,
          ingredients: [{ item: 'minecraft:iron_ingot' }, { item: 'minecraft:coal' }],
          result: { item: baseIdentifier, count: 1 }
        })
      );
    } else if (m.key === 'silver') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShapeless({
          id: baseRecipeId,
          ingredients: [{ item: 'minecraft:iron_ingot' }, { item: 'minecraft:quartz' }],
          result: { item: baseIdentifier, count: 1 }
        })
      );
    } else if (m.key === 'ruby') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShapeless({
          id: baseRecipeId,
          ingredients: [{ item: 'minecraft:diamond' }, { item: 'minecraft:redstone' }],
          result: { item: baseIdentifier, count: 1 }
        })
      );
    } else if (m.key === 'sapphire') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShapeless({
          id: baseRecipeId,
          ingredients: [{ item: 'minecraft:diamond' }, { item: 'minecraft:lapis_lazuli' }],
          result: { item: baseIdentifier, count: 1 }
        })
      );
    } else if (m.key === 'amethyst') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShaped({
          id: baseRecipeId,
          pattern: ['AA', 'AA'],
          key: { A: { item: 'minecraft:amethyst_shard' } },
          result: { item: baseIdentifier, count: 1 }
        })
      );
    } else if (m.key === 'obsidian') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShapeless({
          id: baseRecipeId,
          ingredients: [{ item: 'minecraft:obsidian' }],
          result: { item: baseIdentifier, count: 4 }
        })
      );
    } else if (m.key === 'mythril') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShapeless({
          id: baseRecipeId,
          ingredients: [{ item: 'minecraft:emerald' }, { item: 'minecraft:iron_ingot' }],
          result: { item: baseIdentifier, count: 1 }
        })
      );
    } else if (m.key === 'sunsteel') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShapeless({
          id: baseRecipeId,
          ingredients: [{ item: 'minecraft:gold_ingot' }, { item: 'minecraft:blaze_powder' }],
          result: { item: baseIdentifier, count: 1 }
        })
      );
    } else if (m.key === 'shadowsteel') {
      await writeJson(
        path.join(BP_DIR, 'recipes', `${baseName}.json`),
        recipeShapeless({
          id: baseRecipeId,
          ingredients: [{ item: 'minecraft:iron_ingot' }, { item: 'minecraft:ender_pearl' }],
          result: { item: baseIdentifier, count: 1 }
        })
      );
    }

    // Icons
    const seed = 1000 + i * 97;
    const icon =
      m.baseItem.type === 'ingot'
        ? makeIngotIcon(m.palette, seed)
        : m.baseItem.type === 'gem'
          ? makeGemIcon(m.palette, seed)
          : makeShardIcon(m.palette, seed);
    await writePng(path.join(RP_DIR, 'textures', 'items', `${baseTex}.png`), icon);
    textureData[baseTex] = { textures: `textures/items/${baseTex}` };
  }

  const armorPieces = ['helmet', 'chestplate', 'leggings', 'boots'];
  const weapons = ['sword', 'axe'];

  for (let i = 0; i < MATERIALS.length; i++) {
    const m = MATERIALS[i];
    const baseName = m.baseItem.id;
    const baseIdentifier = itemId(baseName);

    // Weapons
    for (const w of weapons) {
      const name = `${m.key}_${w}`;
      const identifier = itemId(name);
      const tex = texKey(name);

      langLines.push(`${langKey(name)}=${m.label} ${w === 'axe' ? 'Axe' : 'Sword'}`);

      const damage = w === 'axe' ? m.stats.axeDamage : m.stats.swordDamage;
      await writeJson(
        path.join(BP_DIR, 'items', `${name}.json`),
        bpItemFile(identifier, 'Equipment', {
          'minecraft:icon': { texture: tex },
          'minecraft:hand_equipped': true,
          'minecraft:damage': { value: damage },
          'minecraft:durability': { max_durability: m.stats.durability },
          'minecraft:enchantable': {
            slot: w,
            value: 10
          }
        })
      );

      // Recipe
      await writeJson(
        path.join(BP_DIR, 'recipes', `${name}.json`),
        recipeShaped({
          id: itemId(`recipe/${name}`),
          pattern: w === 'axe' ? ['MM', 'MS', '.S'] : ['M', 'M', 'S'],
          key: {
            M: { item: baseIdentifier },
            S: { item: 'minecraft:stick' }
          },
          result: { item: identifier, count: 1 }
        })
      );

      // Icon
      const seed = 5000 + i * 101 + (w === 'axe' ? 7 : 3);
      const icon = w === 'axe' ? makeAxeIcon(m.palette, seed) : makeSwordIcon(m.palette, seed);
      await writePng(path.join(RP_DIR, 'textures', 'items', `${tex}.png`), icon);
      textureData[tex] = { textures: `textures/items/${tex}` };
    }

    // Armor
    for (const p of armorPieces) {
      const name = `${m.key}_${p}`;
      const identifier = itemId(name);
      const tex = texKey(name);
      langLines.push(`${langKey(name)}=${m.label} ${p[0].toUpperCase()}${p.slice(1)}`);

      const prot = m.stats.armor[p === 'chestplate' ? 'chest' : p === 'leggings' ? 'legs' : p === 'helmet' ? 'head' : 'feet'];
      await writeJson(
        path.join(BP_DIR, 'items', `${name}.json`),
        bpItemFile(identifier, 'Equipment', {
          'minecraft:icon': { texture: tex },
          'minecraft:wearable': { slot: armorSlot(p) },
          'minecraft:armor': { protection: prot },
          'minecraft:durability': { max_durability: Math.floor(m.stats.durability * 0.9) },
          'minecraft:enchantable': {
            slot: 'armor',
            value: 10
          }
        })
      );

      // Recipe pattern (classic)
      const M = { item: baseIdentifier };
      let pattern;
      if (p === 'helmet') pattern = ['MMM', 'M.M', '...'];
      if (p === 'chestplate') pattern = ['M.M', 'MMM', 'MMM'];
      if (p === 'leggings') pattern = ['MMM', 'M.M', 'M.M'];
      if (p === 'boots') pattern = ['...', 'M.M', 'M.M'];

      await writeJson(
        path.join(BP_DIR, 'recipes', `${name}.json`),
        recipeShaped({
          id: itemId(`recipe/${name}`),
          pattern,
          key: { M },
          result: { item: identifier, count: 1 }
        })
      );

      // Icon
      const seed = 8000 + i * 113 + armorPieces.indexOf(p) * 19;
      const icon = makeArmorIcon(m.palette, p, seed);
      await writePng(path.join(RP_DIR, 'textures', 'items', `${tex}.png`), icon);
      textureData[tex] = { textures: `textures/items/${tex}` };
    }
  }

  // RP item_texture.json
  await writeJson(path.join(RP_DIR, 'textures', 'item_texture.json'), {
    resource_pack_name: `${ADDON_NAME} (RP)`,
    texture_name: 'atlas.items',
    texture_data: textureData
  });

  // RP lang
  await ensureDir(path.join(RP_DIR, 'texts'));
  await fs.writeFile(path.join(RP_DIR, 'texts', 'en_US.lang'), langLines.join('\n') + '\n', 'utf8');

  // Pack icons
  const iconBg = rgba(18, 18, 24);
  const iconFg = rgba(240, 240, 255);
  const iconAccent = rgba(255, 199, 72);

  const rpIcon = makeCanvas(256, 256, iconBg);
  // Background pattern
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      if (((x + y) / 16) % 2 === 0) fillRect(rpIcon, x, y, 16, 16, rgba(24, 24, 34));
    }
  }
  outlineRect(rpIcon, 12, 12, 232, 232, iconAccent);
  drawTextCI(rpIcon, 18, iconFg, rgba(0, 0, 0, 0));
  await writePng(path.join(RP_DIR, 'pack_icon.png'), rpIcon);

  const bpIcon = makeCanvas(256, 256, rgba(10, 26, 20));
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      if (((x + y) / 16) % 2 === 0) fillRect(bpIcon, x, y, 16, 16, rgba(12, 32, 24));
    }
  }
  outlineRect(bpIcon, 12, 12, 232, 232, rgba(102, 224, 205));
  drawTextCI(bpIcon, 18, rgba(220, 255, 250), rgba(0, 0, 0, 0));
  await writePng(path.join(BP_DIR, 'pack_icon.png'), bpIcon);
}

async function buildDist() {
  const distDir = path.join(ROOT, 'dist');
  await fs.rm(distDir, { recursive: true, force: true });
  await ensureDir(distDir);
  const out = path.join(distDir, 'CIServerModding_ArmourAndWeapons.mcaddon');

  const zip = spawnSync('zip', ['-r', out, path.relative(ROOT, BP_DIR), path.relative(ROOT, RP_DIR)], {
    cwd: ROOT,
    stdio: 'inherit'
  });
  if (zip.status !== 0) {
    throw new Error(`zip failed with status ${zip.status}`);
  }
}

await generate();
if (WANT_DIST) {
  await buildDist();
}

console.log('Generated packs under ./packs');
if (WANT_DIST) console.log('Built .mcaddon under ./dist');

