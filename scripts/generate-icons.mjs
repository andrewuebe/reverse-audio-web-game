#!/usr/bin/env node
// Generates the BackWords app icons from one geometric definition, with zero
// dependencies: a tiny supersampling rasterizer plus PNG/ICO encoders built on
// node:zlib. Re-run after changing the mark: `node scripts/generate-icons.mjs`.
//
// Mark: the old BackWords starburst as a comic sticker (spec 16 section 8): a
// 14-point coral burst with an ink-navy outline and a hard navy extrusion down
// and to the right, on cream paper. Redrawn geometrically from the old app's
// ios-light.png (no original vector exists).
//
// Outputs (all committed):
//   src/app/icon.svg          vector icon (Next adds <link rel="icon">)
//   src/app/favicon.ico       16/32/48 PNG-in-ICO
//   src/app/apple-icon.png    180x180 opaque (Next adds apple-touch-icon)
//   public/icons/icon-192.png, icon-512.png       manifest "any"
//   public/icons/maskable-512.png                 manifest "maskable" (safe padding)

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Design tokens (src/app/globals.css): --color-bg, --color-rec-soft (coral-500), --color-navy.
const BG = '#F9F5EE';
const CORAL = '#EB6F5C';
const NAVY = '#1F2833';

// ---------------------------------------------------------------- geometry
// Everything is authored on a 512x512 canvas.

const POINTS = 14;
const R_OUTER = 196;
const R_INNER = 132;
const EXTRUDE = 16; // navy extrusion offset, +x and +y
const FACE = 0.91; // coral face = the burst at 91%; the remaining rim is the navy outline
// Quarter of a point-to-point step off vertical: no point is exactly vertical
// (or, with 14 points, exactly horizontal), so the burst reads as hand-cut.
const ROTATION = -Math.PI / 2 + (2 * Math.PI) / POINTS / 4;

/** The burst outline centred on (256, 256): alternating outer and inner radius. */
function burst(scale = 1, dx = 0, dy = 0) {
  return Array.from({ length: POINTS * 2 }, (_, i) => {
    const r = (i % 2 === 0 ? R_OUTER : R_INNER) * scale;
    const a = ROTATION + (i * Math.PI) / POINTS;
    return [256 + dx + r * Math.cos(a), 256 + dy + r * Math.sin(a)];
  });
}

/**
 * Mark content, centred on (256, 256) once the nudge is applied. Painted back to front:
 * the navy burst offset by the extrusion, the side walls joining it to the outline (each
 * edge swept along the offset, so the extrusion is solid like the original, not a
 * detached drop shadow), the navy outline burst, then the coral face.
 */
const OUTLINE = burst();
const CONTENT = [
  { type: 'poly', points: burst(1, EXTRUDE, EXTRUDE), fill: NAVY },
  ...OUTLINE.map(([x, y], i) => {
    const [nx, ny] = OUTLINE[(i + 1) % OUTLINE.length];
    return {
      type: 'poly',
      points: [[x, y], [nx, ny], [nx + EXTRUDE, ny + EXTRUDE], [x + EXTRUDE, y + EXTRUDE]],
      fill: NAVY,
    };
  }),
  { type: 'poly', points: OUTLINE, fill: NAVY },
  { type: 'poly', points: burst(FACE), fill: CORAL },
];
const CONTENT_DX = -EXTRUDE / 2; // the extrusion adds 16px right and down;
const CONTENT_DY = -EXTRUDE / 2; // nudge so the whole sticker is centred

/**
 * @param {{ bleed: boolean, scale: number }} v
 *   bleed: full-square opaque background (maskable / apple) vs rounded tile.
 *   scale: content scale around the centre (maskable safe zone = 80% circle).
 */
function shapesFor({ bleed, scale }) {
  const t = ([x, y]) => [256 + scale * (x - 256 + CONTENT_DX), 256 + scale * (y - 256 + CONTENT_DY)];
  const content = CONTENT.map((s) => {
    if (s.type === 'poly') return { ...s, points: s.points.map(t) };
    const [x, y] = t([s.x, s.y]);
    return { ...s, x, y, w: s.w * scale, h: s.h * scale, r: s.r * scale };
  });
  const tile = { type: 'rrect', x: 0, y: 0, w: 512, h: 512, r: bleed ? 0 : 112, fill: BG };
  return [tile, ...content];
}

const VARIANTS = {
  any: { bleed: false, scale: 1 },
  maskable: { bleed: true, scale: 0.72 },
  apple: { bleed: true, scale: 0.86 },
};

// ---------------------------------------------------------------- SVG

const r2 = (n) => Math.round(n * 100) / 100;

function toSvg(shapes) {
  const body = shapes
    .map((s) =>
      s.type === 'rrect'
        ? `<rect x="${r2(s.x)}" y="${r2(s.y)}" width="${r2(s.w)}" height="${r2(s.h)}" rx="${r2(s.r)}" fill="${s.fill}"/>`
        : `<path d="M${s.points.map(([x, y]) => `${r2(x)} ${r2(y)}`).join('L')}Z" fill="${s.fill}"/>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${body}</svg>\n`;
}

// ---------------------------------------------------------------- raster

function inRRect(s, px, py) {
  if (px < s.x || px > s.x + s.w || py < s.y || py > s.y + s.h) return false;
  const r = Math.min(s.r, s.w / 2, s.h / 2);
  const cx = Math.min(Math.max(px, s.x + r), s.x + s.w - r);
  const cy = Math.min(Math.max(py, s.y + r), s.y + s.h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

function inPoly(points, px, py) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Rasterize shapes to RGBA at `size` px with SSxSS supersampling. */
function rasterize(shapes, size, SS = 4) {
  const out = Buffer.alloc(size * size * 4);
  const k = 512 / size;
  const cols = shapes.map((s) => hex(s.fill));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = (x + (sx + 0.5) / SS) * k;
          const py = (y + (sy + 0.5) / SS) * k;
          let hit = -1;
          for (let i = shapes.length - 1; i >= 0; i--) {
            const s = shapes[i];
            if (s.type === 'rrect' ? inRRect(s, px, py) : inPoly(s.points, px, py)) {
              hit = i;
              break;
            }
          }
          if (hit >= 0) {
            r += cols[hit][0]; g += cols[hit][1]; b += cols[hit][2]; a += 1;
          }
        }
      }
      const o = (y * size + x) * 4;
      if (a > 0) {
        out[o] = Math.round(r / a);
        out[o + 1] = Math.round(g / a);
        out[o + 2] = Math.round(b / a);
      }
      out[o + 3] = Math.round((a / (SS * SS)) * 255);
    }
  }
  return out;
}

// ---------------------------------------------------------------- PNG / ICO

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(rgba, size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
/** PNG-compressed ICO (supported by every current browser). */
function encodeIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bpp
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

// ---------------------------------------------------------------- write

function write(rel, data) {
  const file = join(ROOT, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
  console.log(`wrote ${rel} (${data.length} B)`);
}

const png = (variant, size) => encodePng(rasterize(shapesFor(VARIANTS[variant]), size), size);

write('src/app/icon.svg', toSvg(shapesFor(VARIANTS.any)));
write('src/app/apple-icon.png', png('apple', 180));
write('src/app/favicon.ico', encodeIco([16, 32, 48].map((size) => ({ size, png: png('any', size) }))));
write('public/icons/icon-192.png', png('any', 192));
write('public/icons/icon-512.png', png('any', 512));
write('public/icons/maskable-512.png', png('maskable', 512));
