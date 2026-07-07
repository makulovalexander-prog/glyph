/**
 * Human-readable voucher codes. Unambiguous alphabet (no 0/O/1/I/L) so staff
 * can type them from a customer's screen if the camera is busy.
 * 30^8 ≈ 6.5e11 — collisions are guarded by the UNIQUE constraint + retry.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ2345679";
const CODE_LENGTH = 8;

export function generateVoucherCode(): string {
  const bytes = new Uint32Array(CODE_LENGTH);
  globalThis.crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[bytes[i]! % ALPHABET.length];
  }
  return code;
}

/** Display as GLYP-HSTM; store canonical (no dash). */
export function formatVoucherCode(code: string): string {
  return code.length === CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** Accept pasted/typed/scanned input: strip separators, uppercase. */
export function normalizeVoucherCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
