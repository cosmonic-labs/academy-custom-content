#!/usr/bin/env node
// Deterministically (re)generates every entry's icon.svg: rounded square,
// category-keyed brand gradient (Cosmonic Slate Purple #685BC7 / Deep Purple
// #2C2658 / Space Blue #002E5D; wasmCloud-brand lessons get a Green Aqua
// #00C389 pictogram accent), plus a glyph — an idiomatic language mark
// (Rust gear-R, Go wordmark, TS square, Python twin snakes) or a category
// pictogram. Self-contained SVG, no external refs.
// Run: node scripts/gen-icons.mjs
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse as parseToml } from "smol-toml";

const ROOT = resolve(new URL("..", import.meta.url).pathname);

// Brand palette
const SLATE = "#685BC7";
const DEEP = "#2C2658";
const SPACE = "#002E5D";
const AQUA = "#00C389";

const GRADIENTS = {
  "getting-started": [SLATE, DEEP],
  walkthroughs: [SLATE, DEEP],
  security: [DEEP, SPACE],
  geospatial: [SPACE, SLATE],
  finance: ["#4B3F9E", DEEP],
  weather: [SPACE, DEEP],
  ai: [SLATE, SPACE],
  "ai-and-mcp": [SLATE, SPACE],
  tools: ["#564CA5", DEEP],
  platform: [DEEP, SLATE],
  templates: ["#3A3272", SLATE],
  concepts: [DEEP, SLATE],
  languages: [SPACE, DEEP],
  "deep-dives": [SPACE, "#3A3272"],
  videos: [SLATE, "#4B3F9E"],
  community: ["#4B3F9E", SPACE],
  // Categories of the custom-content example repos.
  "custom-examples": [SLATE, DEEP],
  "mission-modules": [SPACE, "#3A3272"],
  advanced: [DEEP, SPACE],
  "custom-lessons": [SLATE, SPACE],
  "flight-school": [SLATE, DEEP],
  "ground-school": [DEEP, SLATE],
};

// Language identity hues harmonized to the Cosmonic brand ramp (Rust → warm
// amber in the brand-yellow family, Go → aqua-cyan toward Green Aqua #00C389,
// TypeScript → space-blue family, Python → space-blue + brand-yellow duotone).
// Entry icons draw on the dark category gradients, so these are the
// dark-surface-tuned values — MIRRORED in the desktop app's
// src/renderer/src/desktop/lang_marks.css; keep the two in sync.
const LANG_COLORS = {
  rust: { fg: "#E09E5A" },
  go: { fg: "#3FC8BC" },
  typescript: { fg: "#6FA9E8", ink: "#0F2A4A" },
  python: { blue: "#7FA8D9", gold: "#FFC64D", ink: "#1B2733" },
};

const FONT = "'Work Sans','Segoe UI',system-ui,sans-serif";

// One simplified snake; its mate is the same path rotated 180° (duotone).
const PY_SNAKE = "M11.9 2.2c-2.9 0-4.6 1.2-4.6 3.1v2.3H12v.8H5.9C3.7 8.4 2.2 9.9 2.2 12s1.5 3.6 3.7 3.6h1.5v-2.2c0-1.9 1.6-3.4 3.6-3.4h4.3c1.7 0 3-1.3 3-3V5.3c0-1.9-1.9-3.1-4.6-3.1h-1.8z";

// Idiomatic language marks on a 24x24 space (simplified geometric homages,
// NOT the trademarked logos), scaled onto the 96x96 canvas in svgFor(). Same
// geometry as the desktop app's lang_marks.jsx.
const LANG_MARKS = {
  rust: (c) => `<circle cx="12" cy="12" r="9.3" fill="none" stroke="${c.fg}" stroke-width="2.4" stroke-dasharray="3.65 3.66" stroke-dashoffset="1.8"/><text x="12" y="15.9" text-anchor="middle" font-family="${FONT}" font-size="10.5" font-weight="700" fill="${c.fg}">R</text>`,
  go: (c) => `<path d="M2.2 9.7h5M3.8 12.5h4M2.8 15.3h4.4" stroke="${c.fg}" stroke-width="1.7" stroke-linecap="round" fill="none"/><text x="14.8" y="16.3" text-anchor="middle" font-family="${FONT}" font-style="italic" font-weight="700" font-size="11.5" fill="${c.fg}">Go</text>`,
  typescript: (c) => `<rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="${c.fg}"/><text x="12" y="15.8" text-anchor="middle" font-family="${FONT}" font-size="9.5" font-weight="700" fill="${c.ink}">TS</text>`,
  python: (c) => `<path d="${PY_SNAKE}" fill="${c.blue}"/><circle cx="9.4" cy="4.9" r="1" fill="${c.ink}"/><g transform="rotate(180 12 12)"><path d="${PY_SNAKE}" fill="${c.gold}"/><circle cx="9.4" cy="4.9" r="1" fill="${c.ink}"/></g>`,
};

// Simple centered pictogram paths on a 96x96 canvas (drawn ~28-44px area).
const PICTOGRAMS = {
  rocket: `<path d="M48 24c7 6 10 14 10 22l6 10-8-2a10 10 0 0 1-16 0l-8 2 6-10c0-8 3-16 10-22z" fill="{fg}"/><circle cx="48" cy="44" r="4.5" fill="{bg}"/>`,
  book: `<path d="M32 30h13a5 5 0 0 1 5 5v31a7 7 0 0 0-5-2H32V30zm32 0H51a5 5 0 0 0-5 5v31a7 7 0 0 1 5-2h13V30z" fill="{fg}"/>`,
  sparkle: `<path d="M48 26l4.5 13.5L66 44l-13.5 4.5L48 62l-4.5-13.5L30 44l13.5-4.5L48 26z" fill="{fg}"/><path d="M63 56l2.2 6.8L72 65l-6.8 2.2L63 74l-2.2-6.8L54 65l6.8-2.2L63 56z" fill="{fg}" opacity="0.7"/>`,
  play: `<path d="M40 30l26 16-26 16V30z" fill="{fg}"/>`,
  chat: `<path d="M30 32h36a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H46l-10 8v-8h-6a4 4 0 0 1-4-4V36a4 4 0 0 1 4-4z" fill="{fg}"/>`,
  layers: `<path d="M48 26L70 38 48 50 26 38 48 26z" fill="{fg}"/><path d="M26 48l22 12 22-12v8L48 68 26 56v-8z" fill="{fg}" opacity="0.7"/>`,
  shield: `<path d="M48 26l18 7v14c0 12-7.5 20-18 25-10.5-5-18-13-18-25V33l18-7z" fill="{fg}"/><path d="M41 46l5 5 10-10" stroke="{bg}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  globe: `<circle cx="48" cy="48" r="20" fill="none" stroke="{fg}" stroke-width="4"/><ellipse cx="48" cy="48" rx="9" ry="20" fill="none" stroke="{fg}" stroke-width="3"/><path d="M29 48h38" stroke="{fg}" stroke-width="3"/>`,
  coin: `<circle cx="48" cy="48" r="19" fill="none" stroke="{fg}" stroke-width="5"/><path d="M48 37v22M42 42h9a5 5 0 0 1 0 10h-6a5 5 0 0 0 0 10h9" stroke="{fg}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  cloud: `<path d="M38 62a10 10 0 0 1-1-20 14 14 0 0 1 27-3 9 9 0 0 1-2 23H38z" fill="{fg}"/>`,
  hex: `<path d="M48 26l19 11v22L48 70 29 59V37l19-11z" fill="none" stroke="{fg}" stroke-width="5" stroke-linejoin="round"/><circle cx="48" cy="48" r="6" fill="{fg}"/>`,
  stack: `<rect x="30" y="30" width="36" height="10" rx="3" fill="{fg}"/><rect x="30" y="44" width="36" height="10" rx="3" fill="{fg}" opacity="0.85"/><rect x="30" y="58" width="36" height="10" rx="3" fill="{fg}" opacity="0.7"/>`,
  frame: `<rect x="30" y="30" width="36" height="36" rx="6" fill="none" stroke="{fg}" stroke-width="4" stroke-dasharray="9 6"/><path d="M48 40v16M40 48h16" stroke="{fg}" stroke-width="4" stroke-linecap="round"/>`,
};

const CATEGORY_PICTOGRAM = {
  "getting-started": "rocket",
  walkthroughs: "rocket",
  security: "shield",
  geospatial: "globe",
  finance: "coin",
  weather: "cloud",
  ai: "sparkle",
  "ai-and-mcp": "sparkle",
  tools: "hex",
  platform: "stack",
  templates: "frame",
  concepts: "book",
  languages: "book",
  "deep-dives": "layers",
  videos: "play",
  community: "chat",
  // Categories of the custom-content example repos.
  "custom-examples": "rocket",
  "mission-modules": "layers",
  advanced: "frame",
  "custom-lessons": "sparkle",
  "flight-school": "rocket",
  "ground-school": "book",
};

function hashPick(s, arr) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

function svgFor(entryId, categoryId, entry) {
  const [a, b] = GRADIENTS[categoryId] ?? hashPick(categoryId, Object.values(GRADIENTS));
  // Academy brand accent (pictograms only): wasmCloud-brand lessons glow Green Aqua.
  const fg = entry.lesson?.brand === "wasmcloud" ? AQUA : "#FFFFFF";
  const gid = `g-${entryId}`;
  const mark = entry.language && LANG_MARKS[entry.language];
  // Language-derived icons: entries keyed on language (templates etc.), plus
  // the languages category where the lesson IS the language. Other lessons
  // prefer the category pictogram.
  const useLang = mark && (!entry.lesson || categoryId === "languages");
  let glyph;
  if (useLang) {
    // 24x24 mark scaled to a centered 52.8px area of the 96x96 canvas.
    glyph = `<g transform="translate(21.6 21.6) scale(2.2)">${mark(LANG_COLORS[entry.language])}</g>`;
  } else {
    const pict = PICTOGRAMS[CATEGORY_PICTOGRAM[categoryId] ?? "rocket"] ?? PICTOGRAMS.rocket;
    glyph = pict.replaceAll("{fg}", fg).replaceAll("{bg}", b);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" role="img" aria-label="${entry.name ?? entryId}">
<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect x="2" y="2" width="92" height="92" rx="22" fill="url(#${gid})"/>
<rect x="2" y="2" width="92" height="92" rx="22" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="2"/>
${glyph}
</svg>
`;
}

let count = 0;
function walk(dir, categoryId) {
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const sub = join(dir, d.name);
    if (existsSync(join(sub, "category.toml"))) walk(sub, d.name);
    else if (existsSync(join(sub, "entry.toml"))) {
      const entry = parseToml(readFileSync(join(sub, "entry.toml"), "utf8"));
      writeFileSync(join(sub, "icon.svg"), svgFor(d.name, categoryId, entry));
      count++;
    }
  }
}

const categoriesDir = join(ROOT, "categories");
for (const d of readdirSync(categoriesDir, { withFileTypes: true })) {
  if (d.isDirectory()) walk(join(categoriesDir, d.name), d.name);
}
console.log(`gen-icons: wrote ${count} icon.svg files`);
