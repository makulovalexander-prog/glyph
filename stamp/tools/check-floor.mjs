#!/usr/bin/env node
/**
 * check-floor.mjs — the Glyph Stamp engineering-floor gate (DESIGN-SPEC §11).
 *
 * Zero dependencies. Run with `npm run check:floor`. Exits 0 with a green
 * summary when the tree holds the floor; exits 1 listing every violation.
 *
 * Gates:
 *   1. Duo-table contrast: every preset in src/lib/card-theme.ts must have
 *      ink:field ≥ 4.5 (text AA) and multiply(stampink, field):field ≥ 3.0
 *      (non-text AA).
 *   2. Foil confinement: the five foil-gradient hexes may appear only in
 *      src/components/StampCard.tsx or src/components/stamp-card.css.
 *   3. Determinism: no Math.random in the card render path
 *      (StampCard.tsx, stamp-card.css, card-theme.ts).
 *   4. Presence: globals.css has prefers-reduced-motion and :focus-visible;
 *      stamp-card.css has prefers-reduced-motion.
 *   5. Zero runtime network: no http(s):// URLs in src/ beyond localhost,
 *      the Resend API (src/lib/auth.ts only), and XML/JSON-LD schema
 *      namespaces; no `@import url(` in any stylesheet.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");

const failures = [];
const passes = [];

function fail(gate, message) {
  failures.push({ gate, message });
}
function pass(gate, message) {
  passes.push({ gate, message });
}

function read(path) {
  return readFileSync(path, "utf8");
}

function rel(path) {
  return relative(ROOT, path).split(sep).join("/");
}

/** Recursively list files under dir with one of the given extensions. */
function walk(dir, exts) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walk(full, exts));
    } else if (exts.some((e) => name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

/* ---------------------------------------------------------------------------
 * WCAG contrast machinery
 * ------------------------------------------------------------------------- */

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

/** WCAG relative luminance; channels are 0–255 (floats allowed). */
function luminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(rgbA, rgbB) {
  const la = luminance(rgbA);
  const lb = luminance(rgbB);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Multiply blend, per channel: c1 * c2 / 255. */
function multiplyBlend(rgbA, rgbB) {
  return rgbA.map((c, i) => (c * rgbB[i]) / 255);
}

/* ---------------------------------------------------------------------------
 * Gate 1 — duo-table contrast (DESIGN-SPEC §2b, §11.1)
 * ------------------------------------------------------------------------- */

const THEME_FILE = join(SRC, "lib", "card-theme.ts");

function checkDuoTable() {
  const gate = "duo-table AA";
  let source;
  try {
    source = read(THEME_FILE);
  } catch {
    fail(gate, `cannot read ${rel(THEME_FILE)}`);
    return;
  }

  const presetRe =
    /(\w+):\s*\{\s*field:\s*"(#[0-9a-fA-F]{6})",\s*ink:\s*"(#[0-9a-fA-F]{6})",\s*stampink:\s*"(#[0-9a-fA-F]{6})"\s*,?\s*\}/g;

  const presets = [];
  for (const m of source.matchAll(presetRe)) {
    presets.push({ id: m[1], field: m[2], ink: m[3], stampink: m[4] });
  }

  if (presets.length < 6) {
    fail(
      gate,
      `expected ≥ 6 presets in ${rel(THEME_FILE)}, parsed ${presets.length} — regex/table drift, fix the gate or the table`,
    );
    return;
  }

  let ok = true;
  for (const p of presets) {
    const field = hexToRgb(p.field);
    const ink = hexToRgb(p.ink);
    const stamp = hexToRgb(p.stampink);

    const inkRatio = contrast(ink, field);
    if (inkRatio < 4.5) {
      ok = false;
      fail(
        gate,
        `${p.id}: ink:field = ${inkRatio.toFixed(2)} < 4.5 (${p.ink} on ${p.field})`,
      );
    }

    const stamped = multiplyBlend(stamp, field);
    const stampRatio = contrast(stamped, field);
    if (stampRatio < 3.0) {
      ok = false;
      fail(
        gate,
        `${p.id}: multiplied-stamp:field = ${stampRatio.toFixed(2)} < 3.0 (${p.stampink} × ${p.field})`,
      );
    }
  }
  if (ok) {
    pass(gate, `${presets.length} presets: ink:field ≥ 4.5, multiplied-stamp:field ≥ 3.0`);
  }
}

/* ---------------------------------------------------------------------------
 * Gate 2 — foil confinement (DESIGN-SPEC §2c, §11.2)
 * ------------------------------------------------------------------------- */

const FOIL_HEXES = ["#00e5ff", "#7a3cff", "#ff2d9b", "#ff8a00", "#b6ff00"];
const FOIL_ALLOWED = new Set([
  "src/components/StampCard.tsx",
  "src/components/stamp-card.css",
]);

const TEXT_EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".css", ".svg", ".json"];

function checkFoilGate() {
  const gate = "foil confinement";
  let ok = true;
  for (const file of walk(SRC, TEXT_EXTS)) {
    const relPath = rel(file);
    if (FOIL_ALLOWED.has(relPath)) continue;
    const lower = read(file).toLowerCase();
    for (const hex of FOIL_HEXES) {
      if (lower.includes(hex)) {
        ok = false;
        fail(gate, `foil hex ${hex} found in ${relPath} — foil lives only in the FoilSeal (StampCard.tsx / stamp-card.css)`);
      }
    }
  }
  if (ok) pass(gate, "foil hexes confined to StampCard.tsx / stamp-card.css");
}

/* ---------------------------------------------------------------------------
 * Gate 3 — determinism (DESIGN-SPEC §12.10, §11.3)
 * ------------------------------------------------------------------------- */

const DETERMINISTIC_FILES = [
  join(SRC, "components", "StampCard.tsx"),
  join(SRC, "components", "stamp-card.css"),
  join(SRC, "lib", "card-theme.ts"),
];

function checkDeterminism() {
  const gate = "card determinism";
  let ok = true;
  for (const file of DETERMINISTIC_FILES) {
    let source;
    try {
      source = read(file);
    } catch {
      ok = false;
      fail(gate, `cannot read ${rel(file)}`);
      continue;
    }
    if (source.includes("Math.random")) {
      ok = false;
      fail(gate, `Math.random in ${rel(file)} — card rendering must be hash-deterministic`);
    }
  }
  if (ok) pass(gate, "no Math.random in the card render path");
}

/* ---------------------------------------------------------------------------
 * Gate 4 — reduced-motion + :focus-visible presence (DESIGN-SPEC §11.4)
 * ------------------------------------------------------------------------- */

function checkPresence() {
  const gate = "a11y presence";
  const checks = [
    [join(SRC, "app", "globals.css"), "prefers-reduced-motion"],
    [join(SRC, "app", "globals.css"), ":focus-visible"],
    [join(SRC, "components", "stamp-card.css"), "prefers-reduced-motion"],
  ];
  let ok = true;
  for (const [file, needle] of checks) {
    let source;
    try {
      source = read(file);
    } catch {
      ok = false;
      fail(gate, `cannot read ${rel(file)}`);
      continue;
    }
    if (!source.includes(needle)) {
      ok = false;
      fail(gate, `${rel(file)} is missing "${needle}"`);
    }
  }
  if (ok) pass(gate, "reduced-motion + :focus-visible blocks present");
}

/* ---------------------------------------------------------------------------
 * Gate 5 — zero runtime network (DESIGN-SPEC §11.4, engineering floor #1)
 * ------------------------------------------------------------------------- */

const URL_RE = /https?:\/\/[^\s"'`)<>,\\]+/gi;

/** Hosts that never mean runtime network traffic. */
const SCHEMA_HOSTS = new Set(["www.w3.org", "w3.org", "schema.org", "json-schema.org"]);

function urlHost(url) {
  return url
    .replace(/^https?:\/\//i, "")
    .split(/[/:?#]/)[0]
    .toLowerCase();
}

function checkRuntimeNetwork() {
  const gate = "zero runtime network";
  let ok = true;

  for (const file of walk(SRC, TEXT_EXTS)) {
    const relPath = rel(file);
    const source = read(file);
    for (const m of source.matchAll(URL_RE)) {
      const host = urlHost(m[0]);
      if (host === "localhost" || host === "127.0.0.1") continue;
      if (SCHEMA_HOSTS.has(host)) continue; // xmlns / JSON-LD schema URLs
      if (host === "api.resend.com" && relPath === "src/lib/auth.ts") continue;
      ok = false;
      fail(gate, `${relPath}: external URL ${m[0]}`);
    }
  }

  // No CSS @import url( — fonts and styles must be local.
  for (const file of walk(SRC, [".css"])) {
    if (/@import\s+url\(/i.test(read(file))) {
      ok = false;
      fail(gate, `${rel(file)}: @import url( — no remote stylesheets or fonts`);
    }
  }

  if (ok) pass(gate, "no external URLs in src/, no @import url( in CSS");
}

/* ---------------------------------------------------------------------------
 * Run
 * ------------------------------------------------------------------------- */

checkDuoTable();
checkFoilGate();
checkDeterminism();
checkPresence();
checkRuntimeNetwork();

const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const RESET = "\x1b[0m";

if (failures.length === 0) {
  console.log(`${GREEN}check:floor — all gates hold${RESET}`);
  for (const p of passes) {
    console.log(`  ${GREEN}ok${RESET} ${p.gate}: ${p.message}`);
  }
  process.exit(0);
} else {
  console.error(`${RED}check:floor — ${failures.length} violation(s)${RESET}`);
  for (const f of failures) {
    console.error(`  ${RED}FAIL${RESET} [${f.gate}] ${f.message}`);
  }
  process.exit(1);
}
