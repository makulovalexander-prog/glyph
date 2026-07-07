import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Short-lived HMAC-signed stamp tokens — the cryptographic core of the
 * stamping protocol (see ARCHITECTURE.md §3).
 *
 * Wire format:  glyph1.<base64url(JSON payload)>.<base64url(HMAC-SHA256)>
 * Payload:      { c: cardId, n: nonce, e: unix expiry seconds }
 *
 * The customer's wallet renders this as a QR that refreshes before expiry.
 * Replay protection does NOT rely on the 60s TTL — the nonce is written to
 * Stamp.tokenNonce (UNIQUE) on success, so a consumed token is dead forever.
 */

export const STAMP_TOKEN_TTL_SECONDS = 60;
export const STAMP_QR_PREFIX = "glyph1";
export const VOUCHER_QR_PREFIX = "glyphv";

export class StampTokenError extends Error {
  constructor(
    public readonly code: "INVALID" | "EXPIRED",
    message: string,
  ) {
    super(message);
  }
}

function secret(): Buffer {
  const s = process.env.STAMP_TOKEN_SECRET;
  if (!s || s === "replace-me") {
    throw new Error("STAMP_TOKEN_SECRET is not configured");
  }
  return Buffer.from(s, "utf8");
}

function sign(payloadB64: string): Buffer {
  return createHmac("sha256", secret()).update(payloadB64).digest();
}

export interface StampTokenPayload {
  cardId: string;
  nonce: string;
  expiresAt: Date;
}

export function mintStampToken(cardId: string): { token: string; expiresAt: Date } {
  const expiresAt = new Date(Date.now() + STAMP_TOKEN_TTL_SECONDS * 1000);
  const payload = {
    c: cardId,
    n: randomBytes(16).toString("hex"),
    e: Math.floor(expiresAt.getTime() / 1000),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = sign(payloadB64).toString("base64url");
  return { token: `${STAMP_QR_PREFIX}.${payloadB64}.${sig}`, expiresAt };
}

export function verifyStampToken(token: string): StampTokenPayload {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== STAMP_QR_PREFIX) {
    throw new StampTokenError("INVALID", "Not a Glyph stamp code");
  }
  const [, payloadB64, sigB64] = parts as [string, string, string];

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, "base64url");
  } catch {
    throw new StampTokenError("INVALID", "Malformed signature");
  }
  const expectedSig = sign(payloadB64);
  if (
    providedSig.length !== expectedSig.length ||
    !timingSafeEqual(providedSig, expectedSig)
  ) {
    throw new StampTokenError("INVALID", "Bad signature");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    throw new StampTokenError("INVALID", "Malformed payload");
  }
  const p = payload as { c?: unknown; n?: unknown; e?: unknown };
  if (
    typeof p.c !== "string" ||
    typeof p.n !== "string" ||
    typeof p.e !== "number"
  ) {
    throw new StampTokenError("INVALID", "Malformed payload");
  }
  if (p.e * 1000 < Date.now()) {
    throw new StampTokenError("EXPIRED", "Code expired — ask the customer to refresh");
  }
  return { cardId: p.c, nonce: p.n, expiresAt: new Date(p.e * 1000) };
}
