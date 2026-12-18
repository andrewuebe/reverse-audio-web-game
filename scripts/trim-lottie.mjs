#!/usr/bin/env node
// Trims a Lottie JSON to its visible time range, with zero dependencies (spec 16, section 7).
//
//   node scripts/trim-lottie.mjs <in.json> <out.json>
//
// The old BackWords logo was exported with keyframes baked far past the end of the
// composition (out point `op` = 181, keyframes up to ~2300). For every animated
// property this drops the keyframes with `t > op`, keeping one closing keyframe at
// or just past `op` so the last visible segment still interpolates exactly as before.
// Nothing else is changed: same layers, shapes, values and key order (the file is
// re-serialised compactly, so only whitespace/number spelling can differ).
//
// The output is what gets committed (src/assets/brand/logo-animation.json); the
// original stays outside the repo.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) {
  console.error('usage: node scripts/trim-lottie.mjs <in.json> <out.json>');
  process.exit(1);
}

const raw = readFileSync(inPath, 'utf8');
const anim = JSON.parse(raw);
const op = anim.op;
if (typeof op !== 'number') {
  console.error('not a Lottie file: missing numeric "op"');
  process.exit(1);
}

let trimmedProps = 0;
let droppedKeyframes = 0;

/** A keyframe array is the `k` of an animated property: objects that all carry a numeric `t`. */
const isKeyframes = (k) =>
  Array.isArray(k) && k.length > 0 && k.every((f) => f !== null && typeof f === 'object' && !Array.isArray(f) && typeof f.t === 'number');

function trimKeyframes(frames) {
  // Keep everything up to and including the first keyframe at or past `op`.
  const closing = frames.findIndex((f) => f.t >= op);
  if (closing === -1 || closing === frames.length - 1) return frames;
  trimmedProps += 1;
  droppedKeyframes += frames.length - 1 - closing;
  return frames.slice(0, closing + 1);
}

function walk(node) {
  if (Array.isArray(node)) {
    for (const item of node) walk(item);
    return;
  }
  if (node === null || typeof node !== 'object') return;
  for (const key of Object.keys(node)) {
    const value = node[key];
    if (key === 'k' && isKeyframes(value)) node[key] = trimKeyframes(value);
    walk(node[key]);
  }
}

// Layers of the composition and of any precomps.
walk(anim.layers);
for (const asset of anim.assets ?? []) if (asset.layers) walk(asset.layers);

const out = JSON.stringify(anim);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, out);

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log(`op = ${op}: trimmed ${trimmedProps} properties, dropped ${droppedKeyframes} keyframes`);
console.log(`${inPath}: ${Buffer.byteLength(raw)} B (${kb(Buffer.byteLength(raw))})`);
console.log(`${outPath}: ${Buffer.byteLength(out)} B (${kb(Buffer.byteLength(out))})`);
