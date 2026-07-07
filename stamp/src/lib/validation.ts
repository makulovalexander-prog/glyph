import { z } from "zod";
import {
  CARD_PRESET_IDS,
  GLYPH_IDS,
  type CardPreset,
  type GlyphId,
} from "@/lib/card-theme";

/** Business.theme is enum-only by design (DESIGN-SPEC §4d): merchants pick a
 * preset and a glyph, never raw values — no unbounded JSON in the column. */
export const themeSchema = z
  .object({
    preset: z.enum(CARD_PRESET_IDS as [CardPreset, ...CardPreset[]]),
    glyph: z.enum(GLYPH_IDS as [GlyphId, ...GlyphId[]]),
  })
  .strict();

export const slugSchema = z
  .string()
  .min(3)
  .max(40)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase letters, numbers and hyphens");

export const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: slugSchema.optional(),
  tagline: z.string().trim().max(80).optional(),
  programName: z.string().trim().min(2).max(60).default("Stamp card"),
  rewardText: z.string().trim().min(3).max(120),
  stampsRequired: z.number().int().min(2).max(20).default(9),
  dailyStampLimit: z.number().int().min(1).max(10).default(1),
});

export const updateBusinessSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    tagline: z.string().trim().max(80).nullable(),
    theme: themeSchema,
  })
  .partial();

export const updateProgramSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    rewardText: z.string().trim().min(3).max(120),
    stampsRequired: z.number().int().min(2).max(20),
    dailyStampLimit: z.number().int().min(1).max(10),
    active: z.boolean(),
  })
  .partial();

export const addStaffSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});

export const submitStampSchema = z.object({
  token: z.string().min(10).max(2000),
});

export const redeemVoucherSchema = z.object({
  code: z.string().trim().min(4).max(32),
});

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

/** "Café Fermata!" → "cafe-fermata" */
export function slugify(input: string): string {
  const slug = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug.length >= 3 ? slug : `biz-${slug}`.slice(0, 40);
}
