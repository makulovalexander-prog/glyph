/**
 * Card theming (DESIGN-SPEC §2b, §4e, §5).
 *
 * Merchants pick a preset id + a glyph id; they never touch raw hexes. This
 * module owns the curated duo table (server-resolved to hexes) and the
 * deterministic jitter/density helpers used by the stamp marks. No
 * runtime RNG anywhere in the card render path (DESIGN-SPEC §12.10).
 */

export type CardPreset =
  | "espresso"
  | "fluoro"
  | "transit"
  | "matcha"
  | "tangerine"
  | "paper";

export type GlyphId =
  | "cup"
  | "bean"
  | "croissant"
  | "bagel"
  | "pizza"
  | "ramen"
  | "book"
  | "bike"
  | "flower"
  | "sun"
  | "star"
  | "initial";

export interface ResolvedCardTheme {
  preset: CardPreset;
  field: string;
  ink: string;
  stampink: string;
  glyph: GlyphId;
}

/**
 * The six curated ink duos (DESIGN-SPEC §2b). Hexes are exact; the CI floor
 * gate (§11.1) asserts ink:field ≥ 4.5 and multiplied-stamp:field ≥ 3.0 for
 * every row. Any new duo must enter through this table and pass CI.
 */
export const CARD_PRESETS: Record<
  CardPreset,
  { field: string; ink: string; stampink: string }
> = {
  espresso: { field: "#F2E9D8", ink: "#2B1A10", stampink: "#E0402A" },
  fluoro: { field: "#FF48B0", ink: "#38102A", stampink: "#0078BF" },
  transit: { field: "#62A8E5", ink: "#0E1B3D", stampink: "#FF4438" },
  matcha: { field: "#A8D8B9", ink: "#123B24", stampink: "#E0402A" },
  tangerine: { field: "#FF8A3D", ink: "#3A1404", stampink: "#0E1B3D" },
  paper: { field: "#F3F0E8", ink: "#17408B", stampink: "#E0402A" },
};

export const CARD_PRESET_IDS = Object.keys(CARD_PRESETS) as CardPreset[];

export const GLYPH_IDS: GlyphId[] = [
  "cup",
  "bean",
  "croissant",
  "bagel",
  "pizza",
  "ramen",
  "book",
  "bike",
  "flower",
  "sun",
  "star",
  "initial",
];

const DEFAULT_PRESET: CardPreset = "espresso";
const DEFAULT_GLYPH: GlyphId = "initial";

function isPreset(v: unknown): v is CardPreset {
  return typeof v === "string" && v in CARD_PRESETS;
}

function isGlyph(v: unknown): v is GlyphId {
  return typeof v === "string" && (GLYPH_IDS as string[]).includes(v);
}

/**
 * Safely parse a `Business.theme` JSONB value into a resolved theme. Unknown
 * or absent preset → espresso; unknown or absent glyph → initial
 * (DESIGN-SPEC §4e). Never throws — merchant data can never break the card.
 */
export function resolveCardTheme(raw: unknown): ResolvedCardTheme {
  let preset: CardPreset = DEFAULT_PRESET;
  let glyph: GlyphId = DEFAULT_GLYPH;

  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (isPreset(obj.preset)) preset = obj.preset;
    if (isGlyph(obj.glyph)) glyph = obj.glyph;
  }

  const duo = CARD_PRESETS[preset];
  return { preset, field: duo.field, ink: duo.ink, stampink: duo.stampink, glyph };
}

/* ------------------------------------------------------------------------
   Deterministic jitter + density (DESIGN-SPEC §5). Every value is a pure
   function of the slot index (and, for density, the card id) — identical on
   server render, hydration, and every subsequent render. No runtime RNG.
   ------------------------------------------------------------------------ */

export interface StampJitter {
  rotate: number; // degrees
  dx: number; // px
  dy: number; // px
}

/** rotate = ((i*137)%17)−8 ; translate = ((i*89)%5)−2, ((i*53)%5)−2 (§5). */
export function stampJitter(slotIndex: number): StampJitter {
  const i = slotIndex;
  return {
    rotate: ((i * 137) % 17) - 8,
    dx: ((i * 89) % 5) - 2,
    dy: ((i * 53) % 5) - 2,
  };
}

/** Small, stable string hash (djb2). Deterministic across environments. */
function hashString(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  }
  return h >>> 0;
}

/**
 * Ink density per stamp (DESIGN-SPEC §5): --dens ∈ .86–.97, seeded from
 * hash(cardId + slotIndex). Applied as opacity on the main strike so no two
 * stamps on a card share a wear pattern, yet the card is identical on every
 * render. Returned rounded to 3 decimals for stable inline-style strings.
 */
export function stampDensity(cardId: string, slotIndex: number): number {
  const h = hashString(`${cardId}:${slotIndex}`);
  const span = 0.97 - 0.86; // .11
  const dens = 0.86 + (h % 1000) / 1000 * span;
  return Math.round(dens * 1000) / 1000;
}
