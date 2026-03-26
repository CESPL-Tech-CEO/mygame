import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());

async function* walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const isJson = (p) => p.endsWith('.json');

let count = 0;
let bad = 0;

for await (const p of walk(path.join(ROOT, 'packs'))) {
  if (!isJson(p)) continue;
  count++;
  try {
    const txt = await fs.readFile(p, 'utf8');
    JSON.parse(txt);
  } catch (err) {
    bad++;
    console.error(`Invalid JSON: ${path.relative(ROOT, p)}\n${err?.message ?? err}`);
  }
}

if (bad) {
  console.error(`JSON validation failed: ${bad}/${count} files invalid`);
  process.exit(1);
}

console.log(`JSON validation OK: ${count} files`);

