"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

/**
 * Camera QR scanner for the till: getUserMedia + jsQR on a throttled rAF
 * loop. No native app, no network — any staff phone with a browser scans.
 *
 * Decoding runs ~8×/s on a downscaled frame (jsQR is O(pixels)); a decode
 * cooldown stops one physical code from firing twice while it stays in
 * front of the lens.
 */

type ScannerState = "starting" | "scanning" | "denied" | "unavailable";

interface ScannerProps {
  /** Called with the raw decoded text. Runs at most once per cooldown. */
  onCode: (text: string) => void;
  /** Freeze decoding (keep the preview) while a result is being handled. */
  paused?: boolean;
  cooldownMs?: number;
  className?: string;
}

const DECODE_INTERVAL_MS = 125;
const DECODE_WIDTH = 480;

export function Scanner({
  onCode,
  paused = false,
  cooldownMs = 2000,
  className,
}: ScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef(0);
  const lastDecodeRef = useRef(0);
  const lastHitRef = useRef(0);
  const pausedRef = useRef(paused);
  const onCodeRef = useRef(onCode);
  const cooldownMsRef = useRef(cooldownMs);
  const [state, setState] = useState<ScannerState>("starting");

  // Live refs so prop changes don't restart the camera effect.
  pausedRef.current = paused;
  onCodeRef.current = onCode;
  cooldownMsRef.current = cooldownMs;

  const tick = useCallback((now: number) => {
    rafRef.current = requestAnimationFrame(tick);
    const video = videoRef.current;
    if (!video || video.readyState < video.HAVE_ENOUGH_DATA) return;
    if (pausedRef.current) return;
    if (now - lastDecodeRef.current < DECODE_INTERVAL_MS) return;
    if (lastHitRef.current && now - lastHitRef.current < cooldownMsRef.current) {
      return;
    }
    lastDecodeRef.current = now;

    const canvas = (canvasRef.current ??= document.createElement("canvas"));
    const scale = Math.min(1, DECODE_WIDTH / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx || canvas.width === 0) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const hit = jsQR(image.data, image.width, image.height, {
      inversionAttempts: "dontInvert",
    });
    if (hit?.data) {
      lastHitRef.current = now;
      onCodeRef.current(hit.data);
    }
  }, []);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState("unavailable");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
          audio: false,
        });
      } catch {
        if (!cancelled) setState("denied");
        return;
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        // iOS can reject play() during teardown; the cleanup handles it.
      }
      if (!cancelled) {
        setState("scanning");
        rafRef.current = requestAnimationFrame(tick);
      }
    }

    void start();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [tick]);

  return (
    <div className={className} data-scanner-state={state}>
      <video
        ref={videoRef}
        playsInline
        muted
        aria-label="Camera view for scanning stamp codes"
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
      {state !== "scanning" && (
        <p role="status" data-scanner-message>
          {state === "starting" && "Starting camera…"}
          {state === "denied" &&
            "Camera access was blocked. Allow camera for this site in your browser settings, then reload."}
          {state === "unavailable" &&
            "No camera available. You can still redeem rewards by typing the code."}
        </p>
      )}
    </div>
  );
}
