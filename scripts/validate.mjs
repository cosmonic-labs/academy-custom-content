#!/usr/bin/env node
// Structural validator for a Cosmonic content hub repo (Launchpad / Academy).
// Mirrors the semantics of the Desktop app's shared parser
// (desktop repo: src/shared/content/). Run: node scripts/validate.mjs
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { parse as parseToml } from "smol-toml";
import { parse as parseYaml } from "yaml";

const ROOT = resolve(new URL("..", import.meta.url).pathname);
const ID_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const LANGUAGES = new Set(["rust", "go", "typescript", "python", "other"]);
const LEVELS = new Set(["beginner", "intermediate", "deep-dive"]);
const BRANDS = new Set(["wasmcloud", "cosmonic"]);
const LESSON_KINDS = new Set(["guided", "article", "external"]);
// Desktop views a guided lesson can drive, and the events that can
// auto-complete one — the same enumerations the Desktop parser recognizes.
const DEEP_LINK_TARGETS = new Set(["launchpad", "workloads", "inspect", "builder", "logs", "secrets", "registry", "settings"]);
const COMPLETION_SIGNALS = new Set(["workload-running", "inspect-opened", "workload-applied", "agent-connected", "manual"]);
const README_MAX = 512 * 1024;

const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);

function isHttps(url) {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function readToml(path, where) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    err(where, `missing ${path.slice(ROOT.length + 1)}`);
    return null;
  }
  try {
    return parseToml(text);
  } catch (e) {
    err(where, `TOML parse error: ${e.message}`);
    return null;
  }
}

function checkId(id, where) {
  if (!ID_RE.test(id) || id.length > 63) {
    err(where, `id "${id}" must match [a-z0-9-], not start/end with '-', and be <= 63 chars`);
  }
}

// ---- catalog.toml ----------------------------------------------------------
const catalog = readToml(join(ROOT, "catalog.toml"), "catalog.toml");
if (!catalog) fail();
if (catalog.schema_version !== 1) err("catalog.toml", `schema_version must be 1, got ${JSON.stringify(catalog.schema_version)}`);
const cat = catalog.catalog ?? {};
for (const k of ["id", "name", "description"]) {
  if (typeof cat[k] !== "string" || !cat[k]) err("catalog.toml", `[catalog] ${k} must be a non-empty string`);
}
if (cat.featured !== undefined && (!Array.isArray(cat.featured) || cat.featured.some((f) => typeof f !== "string"))) {
  err("catalog.toml", "[catalog] featured must be an array of entry paths");
}

// ---- categories tree -------------------------------------------------------
const entryPaths = new Set(); // "cat[/subcat]/entry-id" for featured/paths resolution

function walkCategory(dir, relPath, where) {
  const catToml = readToml(join(dir, "category.toml"), where);
  if (catToml) {
    if (typeof catToml.name !== "string" || !catToml.name) err(where, "category.toml: name must be a non-empty string");
    if (typeof catToml.description !== "string") err(where, "category.toml: description must be a string");
    if (!Number.isInteger(catToml.order)) err(where, "category.toml: order must be an integer");
  }
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const sub = join(dir, d.name);
    const subWhere = `${where}/${d.name}`;
    const hasCategory = existsSync(join(sub, "category.toml"));
    const hasEntry = existsSync(join(sub, "entry.toml"));
    if (hasCategory && hasEntry) {
      err(subWhere, "contains both category.toml and entry.toml — pick one");
    } else if (hasCategory) {
      checkId(d.name, subWhere);
      walkCategory(sub, `${relPath}/${d.name}`, subWhere);
    } else if (hasEntry) {
      checkId(d.name, subWhere);
      checkEntry(sub, d.name, subWhere);
      entryPaths.add(`${relPath}/${d.name}`.replace(/^\//, ""));
    } else {
      err(subWhere, "directory has neither category.toml nor entry.toml");
    }
  }
}

function checkEntry(dir, id, where) {
  const e = readToml(join(dir, "entry.toml"), where);
  if (!e) return;

  if (typeof e.name !== "string" || !e.name) err(where, "name must be a non-empty string");
  if (typeof e.summary !== "string" || !e.summary) err(where, "summary must be a non-empty string");
  else if (e.summary.length > 140) err(where, `summary is ${e.summary.length} chars (max 140)`);
  if (e.language !== undefined && !LANGUAGES.has(e.language)) {
    err(where, `language "${e.language}" not one of ${[...LANGUAGES].join("|")}`);
  }
  if (e.order !== undefined && !Number.isInteger(e.order)) err(where, "order must be an integer");

  if (e.links !== undefined) {
    for (const [k, v] of Object.entries(e.links)) {
      if (typeof v !== "string" || !isHttps(v)) err(where, `[links] ${k} must be an https URL (got ${JSON.stringify(v)})`);
    }
  }

  const bodies = ["workload", "lesson", "template"].filter((k) => e[k] !== undefined);
  if (bodies.length === 0) err(where, "entry must have one of [workload], [lesson], or [template]");
  if (bodies.length > 1) err(where, `entry has ${bodies.join(" + ")} — exactly one allowed`);

  if (e.workload) {
    const w = e.workload;
    if (!!w.path === !!w.url) err(where, "[workload] needs exactly one of path or url");
    if (w.path) {
      const abs = resolve(dir, w.path);
      if (!abs.startsWith(dir + sep)) err(where, `[workload] path escapes the entry folder: ${w.path}`);
      else if (!existsSync(abs)) err(where, `[workload] path does not resolve: ${w.path}`);
      else checkWorkloadYaml(abs, where);
    }
    if (w.url && !isHttps(w.url)) err(where, `[workload] url must be https: ${w.url}`);
    if (w.capabilities !== undefined && (!Array.isArray(w.capabilities) || w.capabilities.some((c) => typeof c !== "string"))) {
      err(where, "[workload] capabilities must be an array of strings");
    }
  }

  if (e.lesson) {
    const l = e.lesson;
    if (l.kind !== undefined && !LESSON_KINDS.has(l.kind)) {
      err(where, `[lesson] kind "${l.kind}" not one of ${[...LESSON_KINDS].join("|")}`);
    }
    // An external/link lesson needs an https url. An in-app "article" lesson
    // (README is the body) and a "guided" lesson (drives a Desktop view) may
    // omit it.
    const urlOptional = l.kind === "article" || l.kind === "guided";
    if (l.url === undefined ? !urlOptional : (typeof l.url !== "string" || !isHttps(l.url))) {
      err(where, "[lesson] url must be an https URL (optional only for kind = article | guided)");
    }
    if (l.duration !== undefined && typeof l.duration !== "string") err(where, "[lesson] duration must be a string");
    if (l.level !== undefined && !LEVELS.has(l.level)) err(where, `[lesson] level "${l.level}" not one of ${[...LEVELS].join("|")}`);
    if (l.brand !== undefined && !BRANDS.has(l.brand)) err(where, `[lesson] brand "${l.brand}" not one of ${[...BRANDS].join("|")}`);
    if (l.guided !== undefined) {
      if (l.kind !== "guided") err(where, "[lesson.guided] only attaches to kind = \"guided\"");
      const g = l.guided;
      if (!DEEP_LINK_TARGETS.has(g.deep_link)) {
        err(where, `[lesson.guided] deep_link "${g.deep_link}" not one of ${[...DEEP_LINK_TARGETS].join("|")}`);
      }
      if (g.completion !== undefined && !COMPLETION_SIGNALS.has(g.completion)) {
        err(where, `[lesson.guided] completion "${g.completion}" not one of ${[...COMPLETION_SIGNALS].join("|")}`);
      }
      if (g.launchpad_entry !== undefined && (typeof g.launchpad_entry !== "string" || !g.launchpad_entry.split("/").every((s) => ID_RE.test(s)))) {
        err(where, `[lesson.guided] launchpad_entry must be a "<category>/<entry-id>" path`);
      }
    } else if (l.kind === "guided") {
      err(where, "kind = \"guided\" needs a [lesson.guided] table with a deep_link");
    }
  }

  if (e.template) {
    const t = e.template;
    if (!!t.wash === !!t.git) err(where, "[template] needs exactly one of wash or git");
    if (t.wash !== undefined && typeof t.wash !== "string") err(where, "[template] wash must be a string template id");
    if (t.git !== undefined && !isHttps(t.git)) err(where, `[template] git must be an https URL: ${t.git}`);
    if (t.subdir !== undefined && (typeof t.subdir !== "string" || t.subdir.startsWith("/") || t.subdir.includes(".."))) {
      err(where, "[template] subdir must be a relative path with no ..");
    }
  }

  const m = e.meta ?? {};
  if (m.tags !== undefined && (!Array.isArray(m.tags) || m.tags.some((t) => typeof t !== "string"))) {
    err(where, "[meta] tags must be an array of strings");
  }
  if (m.publisher !== undefined && typeof m.publisher !== "string") err(where, "[meta] publisher must be a string");
  if (m.license !== undefined && typeof m.license !== "string") err(where, "[meta] license must be a string");
  if (m.min_desktop_version !== undefined && !/^\d+(\.\d+)*$/.test(String(m.min_desktop_version))) {
    err(where, `[meta] min_desktop_version must be a dotted version like "0.6.0"`);
  }
  if (m.requires !== undefined) {
    if (!Array.isArray(m.requires) || m.requires.some((t) => typeof t !== "string" || !/^(deep_link|completion):[a-z-]+$/.test(t))) {
      err(where, `[meta] requires must be capability tokens like "deep_link:launchpad" or "completion:workload-running"`);
    }
  }

  if (!existsSync(join(dir, "icon.svg")) && !existsSync(join(dir, "icon.png"))) {
    err(where, "icon.svg (or icon.png) is required — run scripts/gen-icons.mjs");
  }
  const readme = join(dir, "README.md");
  if (!existsSync(readme)) err(where, "README.md is required");
  else if (statSync(readme).size > README_MAX) err(where, `README.md exceeds ${README_MAX} bytes`);
}

function checkWorkloadYaml(path, where) {
  let doc;
  try {
    doc = parseYaml(readFileSync(path, "utf8"));
  } catch (e) {
    err(where, `workload.yaml does not parse as YAML: ${e.message}`);
    return;
  }
  if (!doc || typeof doc !== "object") err(where, "workload.yaml is empty or not a mapping");
  else {
    if (doc.apiVersion !== "runtime.wasmcloud.dev/v1alpha1") err(where, `workload.yaml apiVersion must be runtime.wasmcloud.dev/v1alpha1 (got ${doc.apiVersion})`);
    if (doc.kind !== "Workload") err(where, `workload.yaml kind must be Workload (got ${doc.kind})`);
    const images = (doc.spec?.components ?? []).map((c) => c?.image).filter(Boolean);
    for (const img of images) {
      if (!/@sha256:[0-9a-f]{64}$/.test(img)) err(where, `component image must be digest-pinned (…@sha256:<64 hex>): ${img}`);
    }
  }
}

const categoriesDir = join(ROOT, "categories");
if (!existsSync(categoriesDir)) {
  err("categories/", "directory missing");
} else {
  for (const d of readdirSync(categoriesDir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    checkId(d.name, `categories/${d.name}`);
    walkCategory(join(categoriesDir, d.name), d.name, `categories/${d.name}`);
  }
}

// ---- featured + [[paths]] refs --------------------------------------------
for (const f of cat.featured ?? []) {
  if (!entryPaths.has(f)) err("catalog.toml", `featured ref "${f}" does not resolve to an entry`);
}
for (const p of catalog.paths ?? []) {
  const where = `catalog.toml [[paths]] ${p?.id ?? "?"}`;
  if (typeof p?.id !== "string") { err(where, "id must be a string"); continue; }
  checkId(p.id, where);
  if (typeof p.name !== "string" || !p.name) err(where, "name must be a non-empty string");
  if (p.summary !== undefined && (typeof p.summary !== "string" || p.summary.length > 140)) err(where, "summary must be a string <= 140 chars");
  if (!Array.isArray(p.steps) || p.steps.length === 0) err(where, "steps must be a non-empty array of entry paths");
  for (const s of p.steps ?? []) {
    if (!entryPaths.has(s)) err(where, `step "${s}" does not resolve to an entry`);
  }
}

fail();

function fail() {
  if (errors.length) {
    console.error(`validate: ${errors.length} problem(s)\n`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`validate: OK — ${entryPaths.size} entries, catalog "${cat.id}"`);
  process.exit(0);
}
