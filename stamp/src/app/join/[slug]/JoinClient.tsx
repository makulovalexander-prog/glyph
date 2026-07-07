"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * The signed-in join button. POST /api/join/[slug] is idempotent — a double
 * tap or a re-scan lands on the same card.
 */
export default function JoinClient({ slug }: { slug: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/join/${slug}`, { method: "POST" });
      if (res.status === 401) {
        router.push(`/login?next=/join/${slug}`);
        return;
      }
      const data: { card?: { id: string } } = await res.json();
      if (!res.ok || !data.card) throw new Error("join failed");
      router.push(`/wallet/${data.card.id}`);
    } catch {
      setError("Something hiccuped. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <button
        type="button"
        className="btn btn-primary w-full max-w-[280px]"
        onClick={join}
        disabled={busy}
      >
        {busy ? "Getting your card…" : "Get your card"}
      </button>
      {error ? (
        <p role="status" className="text-[13px] text-[color:var(--muted)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
