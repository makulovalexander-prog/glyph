import { create as createQr } from "qrcode";

/**
 * Dependency-light QR rendering: `qrcode`'s sync matrix builder + our own
 * SVG path, so the same component renders in server components (join-page
 * counter QR, print sheet) and client islands (the rotating stamp QR) with
 * zero canvas or runtime network.
 */

interface QrCodeProps {
  value: string;
  /** CSS size; the SVG scales losslessly. */
  size?: number | string;
  /** Foreground on transparent; pass any CSS color. */
  color?: string;
  className?: string;
  /** Accessible name; QRs are otherwise opaque to screen readers. */
  label?: string;
}

export function QrCode({
  value,
  size = 224,
  color = "currentColor",
  className,
  label,
}: QrCodeProps) {
  const qr = createQr(value, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const data = qr.modules.data;

  // One path element for the whole code — cheap to paint, tiny DOM.
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (data[y * n + x]) d += `M${x} ${y}h1v1h-1z`;
    }
  }

  return (
    <svg
      viewBox={`0 0 ${n} ${n}`}
      width={size}
      height={size}
      className={className}
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={d} fill={color} />
    </svg>
  );
}
