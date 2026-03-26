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

const DIMENSION = {
  overworld: 'minecraft:overworld',
  nether: 'minecraft:nether',
  end: 'minecraft:the_end'
};

const MATERIALS = [
  {
    key: 'bronze',
    label: 'Bronze',
    baseItem: { type: 'ingot', id: 'bronze_ingot' },
    palette: { dark: rgba(74, 45, 25), mid: rgba(168, 104, 55), light: rgba(235, 177, 110), shine: rgba(255, 236, 196) },
    stats: { swordDamage: 7, axeDamage: 9, toolDamage: 4, durability: 420, armor: { head: 2, chest: 6, legs: 5, feet: 2 } },
    ore: { dimension: DIMENSION.overworld, mayReplace: ['minecraft:stone', 'minecraft:deepslate'], yMin: -16, yMax: 112, count: 14, size: 7 }
  },
  {
    key: 'steel',
    label: 'Steel',
    baseItem: { type: 'ingot', id: 'steel_ingot' },
    palette: { dark: rgba(25, 28, 32), mid: rgba(96, 104, 112), light: rgba(182, 194, 206), shine: rgba(240, 245, 250) },
    stats: { swordDamage: 8, axeDamage: 10, toolDamage: 5, durability: 680, armor: { head: 3, chest: 7, legs: 6, feet: 3 } },
    ore: { dimension: DIMENSION.overworld, mayReplace: ['minecraft:stone', 'minecraft:deepslate'], yMin: -32, yMax: 80, count: 10, size: 6 }
  },
  {
    key: 'silver',
    label: 'Silver',
    baseItem: { type: 'ingot', id: 'silver_ingot' },
    palette: { dark: rgba(30, 34, 42), mid: rgba(155, 165, 188), light: rgba(212, 223, 240), shine: rgba(255, 255, 255) },
    stats: { swordDamage: 7, axeDamage: 9, toolDamage: 4, durability: 540, armor: { head: 2, chest: 6, legs: 5, feet: 2 } },
    ore: { dimension: DIMENSION.overworld, mayReplace: ['minecraft:stone', 'minecraft:deepslate'], yMin: -48, yMax: 48, count: 8, size: 6 }
  },
  {
    key: 'ruby',
    label: 'Ruby',
    baseItem: { type: 'gem', id: 'ruby_gem' },
    palette: { dark: rgba(55, 6, 10), mid: rgba(166, 19, 33), light: rgba(240, 92, 96), shine: rgba(255, 220, 220) },
    stats: { swordDamage: 9, axeDamage: 11, toolDamage: 6, durability: 820, armor: { head: 3, chest: 8, legs: 6, feet: 3 } },
    ore: { dimension: DIMENSION.overworld, mayReplace: ['minecraft:stone', 'minecraft:deepslate'], yMin: -32, yMax: 24, count: 4, size: 5 }
  },
  {
    key: 'sapphire',
    label: 'Sapphire',
    baseItem: { type: 'gem', id: 'sapphire_gem' },
    palette: { dark: rgba(6, 22, 55), mid: rgba(19, 75, 166), light: rgba(92, 160, 240), shine: rgba(220, 240, 255) },
    stats: { swordDamage: 9, axeDamage: 11, toolDamage: 6, durability: 820, armor: { head: 3, chest: 8, legs: 6, feet: 3 } },
    ore: { dimension: DIMENSION.overworld, mayReplace: ['minecraft:stone', 'minecraft:deepslate'], yMin: -32, yMax: 24, count: 4, size: 5 }
  },
  {
    key: 'amethyst',
    label: 'Amethyst',
    baseItem: { type: 'gem', id: 'amethyst_gem' },
    palette: { dark: rgba(36, 10, 55), mid: rgba(118, 35, 166), light: rgba(202, 118, 240), shine: rgba(250, 240, 255) },
    stats: { swordDamage: 8, axeDamage: 10, toolDamage: 5, durability: 700, armor: { head: 3, chest: 7, legs: 6, feet: 3 } },
    ore: { dimension: DIMENSION.overworld, mayReplace: ['minecraft:stone', 'minecraft:deepslate'], yMin: -16, yMax: 32, count: 5, size: 5 }
  },
  {
    key: 'obsidian',
    label: 'Obsidian',
    baseItem: { type: 'shard', id: 'obsidian_shard' },
    palette: { dark: rgba(10, 5, 15), mid: rgba(44, 22, 66), light: rgba(100, 72, 150), shine: rgba(190, 175, 230) },
    stats: { swordDamage: 10, axeDamage: 12, toolDamage: 7, durability: 980, armor: { head: 4, chest: 9, legs: 7, feet: 4 } },
    ore: { dimension: DIMENSION.nether, mayReplace: ['minecraft:netherrack', 'minecraft:basalt'], yMin: 0, yMax: 128, count: 6, size: 6 }
  },
  {
    key: 'mythril',
    label: 'Mythril',
    baseItem: { type: 'ingot', id: 'mythril_ingot' },
    palette: { dark: rgba(6, 35, 33), mid: rgba(17, 117, 108), light: rgba(102, 224, 205), shine: rgba(220, 255, 250) },
    stats: { swordDamage: 10, axeDamage: 12, toolDamage: 7, durability: 1100, armor: { head: 4, chest: 10, legs: 8, feet: 4 } },
    ore: { dimension: DIMENSION.overworld, mayReplace: ['minecraft:deepslate'], yMin: -64, yMax: 0, count: 3, size: 4 }
  },
  {
    key: 'sunsteel',
    label: 'Sunsteel',
    baseItem: { type: 'ingot', id: 'sunsteel_ingot' },
    palette: { dark: rgba(70, 28, 5), mid: rgba(199, 111, 10), light: rgba(255, 199, 72), shine: rgba(255, 250, 210) },
    stats: { swordDamage: 9, axeDamage: 11, toolDamage: 6, durability: 900, armor: { head: 3, chest: 8, legs: 7, feet: 3 } },
    ore: { dimension: DIMENSION.nether, mayReplace: ['minecraft:netherrack', 'minecraft:blackstone'], yMin: 0, yMax: 128, count: 3, size: 4 }
  },
  {
    key: 'shadowsteel',
    label: 'Shadowsteel',
    baseItem: { type: 'ingot', id: 'shadowsteel_ingot' },
    palette: { dark: rgba(0, 0, 0), mid: rgba(30, 30, 45), light: rgba(95, 95, 130), shine: rgba(200, 200, 255) },
    stats: { swordDamage: 11, axeDamage: 13, toolDamage: 8, durability: 1250, armor: { head: 4, chest: 10, legs: 8, feet: 4 } },
    ore: { dimension: DIMENSION.end, mayReplace: ['minecraft:end_stone'], yMin: 0, yMax: 96, count: 2, size: 4 }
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

function blockId(name) {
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

function makePickaxeIcon(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  // Handle
  for (let y = 5; y <= 15; y++) {
    setPx(c, 8, y, rgba(92, 58, 30));
    if (y >= 10) setPx(c, 7, y, rgba(80, 48, 25));
  }
  // Head
  fillRect(c, 4, 3, 9, 2, pal.mid);
  outlineRect(c, 4, 3, 9, 2, pal.dark);
  fillRect(c, 5, 3, 6, 1, pal.light);
  setPx(c, 12, 4, pal.shine);
  ditherNoise(c, pal.light, 0.03, seed);
  return c;
}

function makeShovelIcon(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  // Handle
  for (let y = 3; y <= 15; y++) {
    setPx(c, 8, y, rgba(92, 58, 30));
    if (y >= 10) setPx(c, 7, y, rgba(80, 48, 25));
  }
  // Scoop
  fillRect(c, 7, 4, 3, 4, pal.mid);
  outlineRect(c, 7, 4, 3, 4, pal.dark);
  setPx(c, 8, 5, pal.light);
  setPx(c, 9, 6, pal.shine);
  ditherNoise(c, pal.light, 0.02, seed);
  return c;
}

function makeHoeIcon(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 0));
  // Handle
  for (let y = 4; y <= 15; y++) {
    setPx(c, 9, y, rgba(92, 58, 30));
    if (y >= 10) setPx(c, 8, y, rgba(80, 48, 25));
  }
  // Blade
  fillRect(c, 5, 4, 5, 2, pal.mid);
  outlineRect(c, 5, 4, 5, 2, pal.dark);
  setPx(c, 6, 4, pal.light);
  setPx(c, 9, 5, pal.shine);
  ditherNoise(c, pal.light, 0.02, seed);
  return c;
}

function makeOreTexture(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 255));
  // Stone-ish base
  fillRect(c, 0, 0, 16, 16, rgba(92, 92, 92));
  ditherNoise(c, rgba(70, 70, 70), 0.18, seed);
  ditherNoise(c, rgba(110, 110, 110), 0.12, seed + 1);
  // Veins
  for (let i = 0; i < 22; i++) {
    const x = (seed * 1103515245 + i * 12345) % 16;
    const y = (seed * 214013 + i * 2531011) % 16;
    setPx(c, x, y, pal.mid);
    if (i % 3 === 0) setPx(c, (x + 1) % 16, y, pal.light);
    if (i % 4 === 0) setPx(c, x, (y + 1) % 16, pal.dark);
  }
  ditherNoise(c, pal.light, 0.04, seed + 2);
  return c;
}

function makeStorageBlockTexture(pal, seed) {
  const c = makeCanvas(16, 16, rgba(0, 0, 0, 255));
  fillRect(c, 0, 0, 16, 16, pal.mid);
  outlineRect(c, 0, 0, 16, 16, pal.dark);
  // Bevel
  fillRect(c, 1, 1, 14, 1, pal.light);
  fillRect(c, 1, 2, 1, 13, pal.light);
  fillRect(c, 2, 14, 13, 1, pal.dark);
  fillRect(c, 14, 2, 1, 13, pal.dark);
  // Speckle
  ditherNoise(c, pal.light, 0.06, seed);
  ditherNoise(c, pal.shine, 0.02, seed + 3);
  return c;
}

function armorTexture64x32(pal, seed) {
  const c = makeCanvas(64, 32, rgba(0, 0, 0, 0));
  // Simple readable pattern (not perfect UV-wise, but provides distinct material look)
  fillRect(c, 0, 0, 64, 32, pal.mid);
  outlineRect(c, 0, 0, 64, 32, pal.dark);
  // Stripes
  for (let x = 0; x < 64; x += 6) fillRect(c, x, 0, 2, 32, pal.dark);
  for (let y = 0; y < 32; y += 8) fillRect(c, 0, y, 64, 1, pal.light);
  ditherNoise(c, pal.light, 0.05, seed);
  ditherNoise(c, pal.shine, 0.015, seed + 11);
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

function furnaceRecipe({ id, input, output, tags = ['furnace'] }) {
  return {
    format_version: '1.20.80',
    'minecraft:recipe_furnace': {
      description: { identifier: id },
      tags,
      input,
      output
    }
  };
}

function blockFile({ identifier, texture, lootTable, destroyTime, explosionResistance, creativeCategory }) {
  return {
    format_version: '1.20.80',
    'minecraft:block': {
      description: {
        identifier
      },
      components: {
        ...(creativeCategory
          ? {
              'minecraft:creative_category': creativeCategory
            }
          : {}),
        'minecraft:destroy_time': destroyTime,
        'minecraft:explosion_resistance': explosionResistance,
        'minecraft:loot': lootTable,
        'minecraft:material_instances': {
          '*': {
            texture,
            render_method: 'opaque'
          }
        }
      }
    }
  };
}

function lootTableDrop({ item, min = 1, max = 1 }) {
  return {
    pools: [
      {
        rolls: 1,
        entries: [
          {
            type: 'item',
            name: item,
            functions: [
              {
                function: 'set_count',
                count: { min, max }
              },
              {
                function: 'explosion_decay'
              }
            ]
          }
        ]
      }
    ]
  };
}

function oreFeature({ identifier, placesBlock, mayReplace, count, size }) {
  return {
    format_version: '1.13.0',
    'minecraft:ore_feature': {
      description: { identifier },
      count,
      replace_rules: [{ places_block: placesBlock, may_replace: mayReplace }],
      size
    }
  };
}

function featureRule({ identifier, placesFeature, dimension, yMin, yMax, iterations }) {
  // This is a commonly-accepted rule structure on recent Bedrock versions.
  // Worldgen behavior may still require toggling experiments depending on client version.
  return {
    format_version: '1.13.0',
    'minecraft:feature_rules': {
      description: {
        identifier,
        places_feature: placesFeature
      },
      conditions: {
        placement_pass: 'underground_pass',
        // Limit to a dimension. Many Bedrock builds accept this test.
        'minecraft:dimension_filter': {
          test: 'has_dimension',
          operator: '==',
          value: dimension
        }
      },
      distribution: {
        iterations,
        x: { distribution: 'uniform', extent: [0, 15] },
        y: { distribution: 'uniform', extent: [yMin, yMax] },
        z: { distribution: 'uniform', extent: [0, 15] }
      }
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
  const terrainTextureData = {};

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
  const toolset = ['sword', 'axe', 'pickaxe', 'shovel', 'hoe'];

  for (let i = 0; i < MATERIALS.length; i++) {
    const m = MATERIALS[i];
    const baseName = m.baseItem.id;
    const baseIdentifier = itemId(baseName);

    // Tools + weapons
    for (const w of toolset) {
      const name = `${m.key}_${w}`;
      const identifier = itemId(name);
      const tex = texKey(name);

      const title =
        w === 'axe'
          ? 'Axe'
          : w === 'sword'
            ? 'Sword'
            : w === 'pickaxe'
              ? 'Pickaxe'
              : w === 'shovel'
                ? 'Shovel'
                : 'Hoe';

      langLines.push(`${langKey(name)}=${m.label} ${title}`);

      const damage = w === 'axe' ? m.stats.axeDamage : w === 'sword' ? m.stats.swordDamage : m.stats.toolDamage;
      const digger =
        w === 'pickaxe'
          ? {
              'minecraft:digger': {
                destroy_speeds: [
                  { block: 'minecraft:stone', speed: 6 },
                  { block: 'minecraft:deepslate', speed: 6 },
                  { block: 'minecraft:netherrack', speed: 6 },
                  { block: 'minecraft:end_stone', speed: 6 },
                  { block: blockId(`${m.key}_ore`), speed: 8 }
                ]
              }
            }
          : w === 'shovel'
            ? {
                'minecraft:digger': {
                  destroy_speeds: [
                    { block: 'minecraft:dirt', speed: 6 },
                    { block: 'minecraft:sand', speed: 6 },
                    { block: 'minecraft:gravel', speed: 6 },
                    { block: 'minecraft:soul_sand', speed: 6 },
                    { block: 'minecraft:snow', speed: 6 }
                  ]
                }
              }
            : w === 'hoe'
              ? {
                  'minecraft:digger': {
                    destroy_speeds: [
                      { block: 'minecraft:leaves', speed: 4 },
                      { block: 'minecraft:hay_block', speed: 4 },
                      { block: 'minecraft:nether_wart_block', speed: 4 },
                      { block: 'minecraft:warped_wart_block', speed: 4 }
                    ]
                  }
                }
              : {};

      await writeJson(
        path.join(BP_DIR, 'items', `${name}.json`),
        bpItemFile(identifier, 'Equipment', {
          'minecraft:icon': { texture: tex },
          'minecraft:hand_equipped': true,
          'minecraft:damage': { value: damage },
          'minecraft:durability': { max_durability: m.stats.durability },
          ...digger,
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
          pattern:
            w === 'axe'
              ? ['MM', 'MS', '.S']
              : w === 'pickaxe'
                ? ['MMM', '.S.', '.S.']
                : w === 'shovel'
                  ? ['M', 'S', 'S']
                  : w === 'hoe'
                    ? ['MM', '.S', '.S']
                    : ['M', 'M', 'S'],
          key: {
            M: { item: baseIdentifier },
            S: { item: 'minecraft:stick' }
          },
          result: { item: identifier, count: 1 }
        })
      );

      // Icon
      const seed = 5000 + i * 101 + toolset.indexOf(w) * 7;
      const icon =
        w === 'axe'
          ? makeAxeIcon(m.palette, seed)
          : w === 'sword'
            ? makeSwordIcon(m.palette, seed)
            : w === 'pickaxe'
              ? makePickaxeIcon(m.palette, seed)
              : w === 'shovel'
                ? makeShovelIcon(m.palette, seed)
                : makeHoeIcon(m.palette, seed);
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

    // Armor render textures (vanilla-style)
    const a1 = armorTexture64x32(m.palette, 9000 + i * 17);
    const a2 = armorTexture64x32(m.palette, 9100 + i * 17);
    await writePng(path.join(RP_DIR, 'textures', 'models', 'armor', `${texKey(m.key)}_1.png`), a1);
    await writePng(path.join(RP_DIR, 'textures', 'models', 'armor', `${texKey(m.key)}_2.png`), a2);

    // Attachables for wearable rendering (best-effort: relies on built-in humanoid armor geometry)
    for (const p of armorPieces) {
      const name = `${m.key}_${p}`;
      const identifier = itemId(name);
      const layer = p === 'leggings' ? 2 : 1;
      await writeJson(path.join(RP_DIR, 'attachables', `${texKey(name)}.json`), {
        format_version: '1.10.0',
        'minecraft:attachable': {
          description: {
            identifier,
            materials: { default: 'entity_alphatest' },
            textures: { default: `textures/models/armor/${texKey(m.key)}_${layer}` },
            geometry: { default: 'geometry.humanoid.armor' },
            render_controllers: ['controller.render.armor']
          }
        }
      });
    }

    // Ores + storage blocks
    const oreName = `${m.key}_ore`;
    const blockName = `${m.key}_block`;
    const oreIdentifier = blockId(oreName);
    const blockIdentifier = blockId(blockName);
    const oreTex = texKey(oreName);
    const blockTex = texKey(blockName);

    langLines.push(`tile.${oreIdentifier}.name=${m.label} Ore`);
    langLines.push(`tile.${blockIdentifier}.name=Block of ${m.label}`);

    // BP blocks
    await writeJson(
      path.join(BP_DIR, 'blocks', `${oreName}.json`),
      blockFile({
        identifier: oreIdentifier,
        texture: oreTex,
        lootTable: `loot_tables/blocks/${oreName}.json`,
        destroyTime: 3,
        explosionResistance: 6,
        creativeCategory: { category: 'nature' }
      })
    );

    await writeJson(
      path.join(BP_DIR, 'blocks', `${blockName}.json`),
      blockFile({
        identifier: blockIdentifier,
        texture: blockTex,
        lootTable: `loot_tables/blocks/${blockName}.json`,
        destroyTime: 5,
        explosionResistance: 7,
        creativeCategory: { category: 'construction' }
      })
    );

    // Loot tables
    await writeJson(path.join(BP_DIR, 'loot_tables', 'blocks', `${oreName}.json`), lootTableDrop({ item: itemId(m.baseItem.id), min: 1, max: 2 }));
    await writeJson(path.join(BP_DIR, 'loot_tables', 'blocks', `${blockName}.json`), lootTableDrop({ item: blockIdentifier, min: 1, max: 1 }));

    // Storage block crafting (9x base <-> 1 block)
    await writeJson(
      path.join(BP_DIR, 'recipes', `${blockName}.json`),
      recipeShaped({
        id: itemId(`recipe/${blockName}`),
        pattern: ['MMM', 'MMM', 'MMM'],
        key: { M: { item: baseIdentifier } },
        result: { item: blockIdentifier, count: 1 }
      })
    );
    await writeJson(
      path.join(BP_DIR, 'recipes', `${m.key}_unpack.json`),
      recipeShapeless({
        id: itemId(`recipe/${m.key}_unpack`),
        ingredients: [{ item: blockIdentifier }],
        result: { item: baseIdentifier, count: 9 }
      })
    );

    // RP block textures
    const seed = 20000 + i * 73;
    await writePng(path.join(RP_DIR, 'textures', 'blocks', `${oreTex}.png`), makeOreTexture(m.palette, seed));
    await writePng(path.join(RP_DIR, 'textures', 'blocks', `${blockTex}.png`), makeStorageBlockTexture(m.palette, seed + 1));
    terrainTextureData[oreTex] = { textures: `textures/blocks/${oreTex}` };
    terrainTextureData[blockTex] = { textures: `textures/blocks/${blockTex}` };

    // Worldgen
    const featureId = itemId(`feature/${oreName}`);
    const ruleId = itemId(`feature_rule/${oreName}`);
    await writeJson(
      path.join(BP_DIR, 'features', `${oreName}_feature.json`),
      oreFeature({
        identifier: featureId,
        placesBlock: oreIdentifier,
        mayReplace: m.ore.mayReplace,
        count: m.ore.count,
        size: m.ore.size
      })
    );
    await writeJson(
      path.join(BP_DIR, 'feature_rules', `${oreName}_rule.json`),
      featureRule({
        identifier: ruleId,
        placesFeature: featureId,
        dimension: m.ore.dimension,
        yMin: m.ore.yMin,
        yMax: m.ore.yMax,
        iterations: 1
      })
    );
  }

  // RP item_texture.json
  await writeJson(path.join(RP_DIR, 'textures', 'item_texture.json'), {
    resource_pack_name: `${ADDON_NAME} (RP)`,
    texture_name: 'atlas.items',
    texture_data: textureData
  });

  // RP terrain_texture.json
  await writeJson(path.join(RP_DIR, 'textures', 'terrain_texture.json'), {
    resource_pack_name: `${ADDON_NAME} (RP)`,
    texture_name: 'atlas.terrain',
    texture_data: terrainTextureData
  });

  // RP blocks.json
  const blocksJson = { format_version: [1, 1, 0] };
  for (const m of MATERIALS) {
    blocksJson[blockId(`${m.key}_ore`)] = { textures: texKey(`${m.key}_ore`), sound: 'stone' };
    blocksJson[blockId(`${m.key}_block`)] = { textures: texKey(`${m.key}_block`), sound: 'metal' };
  }
  await writeJson(path.join(RP_DIR, 'blocks.json'), blocksJson);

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
