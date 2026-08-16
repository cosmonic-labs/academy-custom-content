#!/usr/bin/env node
// Compiles the authored TOML tree into index.json — the ONLY file runtime
// consumers parse. camelCase keys; deterministic ordering (category order/id,
// entry order/id); builtAt = HEAD commit time (not wall clock) so rebuilds of
// the same tree are byte-stable. Mirrors the Desktop app's reference parser
// (desktop repo: src/shared/content/) field for field.
// Run: node scripts/build-index.mjs
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse as parseToml } from "smol-toml";

const ROOT = resolve(new URL("..", import.meta.url).pathname);

const git = (...args) => {
  try {
    return execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
};

const catalogToml = parseToml(readFileSync(join(ROOT, "catalog.toml"), "utf8"));

function iconOf(dir, rel) {
  for (const f of ["icon.svg", "icon.png"]) if (existsSync(join(dir, f))) return `${rel}/${f}`;
  return null;
}

function buildEntry(dir, id, rel) {
  const e = parseToml(readFileSync(join(dir, "entry.toml"), "utf8"));
  const out = {
    id,
    path: rel,
    name: e.name,
    language: e.language ?? null,
    summary: e.summary,
    icon: iconOf(dir, rel),
    links: e.links ?? {},
  };
  if (e.workload) {
    out.workload = {};
    if (e.workload.path) out.workload.path = `${rel}/${e.workload.path}`;
    if (e.workload.url) out.workload.url = e.workload.url;
  }
  if (e.lesson) {
    out.lesson = {
      ...(e.lesson.kind !== undefined && { kind: e.lesson.kind }),
      ...(e.lesson.url !== undefined && { url: e.lesson.url }),
      ...(e.lesson.duration !== undefined && { duration: e.lesson.duration }),
      ...(e.lesson.level !== undefined && { level: e.lesson.level }),
      ...(e.lesson.brand !== undefined && { brand: e.lesson.brand }),
      // The authored snake_case [lesson.guided] table maps to the camelCase
      // shape the app parses.
      ...(e.lesson.guided !== undefined && {
        guided: {
          deepLink: e.lesson.guided.deep_link,
          ...(e.lesson.guided.launchpad_entry !== undefined && { launchpadEntry: e.lesson.guided.launchpad_entry }),
          ...(e.lesson.guided.completion !== undefined && { completion: e.lesson.guided.completion }),
        },
      }),
    };
  }
  if (e.template) {
    out.template = {
      ...(e.template.wash !== undefined && { wash: e.template.wash }),
      ...(e.template.git !== undefined && { git: e.template.git }),
      ...(e.template.subdir !== undefined && { subdir: e.template.subdir }),
    };
  }
  out.capabilities = e.workload?.capabilities ?? [];
  out.tags = e.meta?.tags ?? [];
  out.publisher = e.meta?.publisher ?? null;
  out.license = e.meta?.license ?? null;
  if (e.meta?.min_desktop_version !== undefined) out.minDesktopVersion = e.meta.min_desktop_version;
  if (e.meta?.requires !== undefined) out.requires = e.meta.requires; // capability tokens, hoisted
  if (e.meta?.version !== undefined) out.version = e.meta.version;
  if (e.order !== undefined) out.order = e.order; // build-time sort key (byOrder below)
  out.hasDetail = existsSync(join(dir, "README.md"));
  return out;
}

// Curriculum sort: by `order` (unordered nodes last), then id — the same rule
// the Desktop dev-override compiler applies, so a live checkout and a shipped
// release order identically.
const byOrder = (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || String(a.id).localeCompare(String(b.id));

function buildCategory(dir, id, rel) {
  const c = parseToml(readFileSync(join(dir, "category.toml"), "utf8"));
  const entries = [];
  const subcategories = [];
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const sub = join(dir, d.name);
    const subRel = `${rel}/${d.name}`;
    if (existsSync(join(sub, "category.toml"))) subcategories.push(buildCategory(sub, d.name, subRel));
    else if (existsSync(join(sub, "entry.toml"))) entries.push(buildEntry(sub, d.name, subRel));
  }
  entries.sort(byOrder);
  subcategories.sort(byOrder);
  return {
    id,
    name: c.name,
    description: c.description ?? "",
    order: c.order,
    icon: iconOf(dir, rel),
    entries,
    subcategories,
  };
}

const categories = [];
const categoriesDir = join(ROOT, "categories");
for (const d of readdirSync(categoriesDir, { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  categories.push(buildCategory(join(categoriesDir, d.name), d.name, `categories/${d.name}`));
}
categories.sort(byOrder);

const index = {
  // Emit the integer MAJOR — the Desktop parser requires an integer, refuses a
  // newer major, and ignores unknown fields (the schema grows additively).
  schemaVersion: parseInt(String(catalogToml.schema_version), 10),
  catalog: {
    id: catalogToml.catalog.id,
    name: catalogToml.catalog.name,
    description: catalogToml.catalog.description,
    featured: catalogToml.catalog.featured ?? [],
    // [[paths]] golden paths ("Start here" sequences; Academy hubs).
    paths: catalogToml.paths ?? [],
  },
  categories,
  builtAt: git("log", "-1", "--format=%cI") ?? new Date().toISOString(),
  sourceCommit: git("rev-parse", "HEAD"),
};

const json = JSON.stringify(index, null, 2) + "\n";
writeFileSync(join(ROOT, "index.json"), json);
const count = (cats) => cats.reduce((n, c) => n + c.entries.length + count(c.subcategories), 0);
console.log(`build-index: wrote index.json — ${categories.length} categories, ${count(categories)} entries, ${json.length} bytes`);
