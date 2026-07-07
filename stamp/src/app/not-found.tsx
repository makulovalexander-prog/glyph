import Link from "next/link";

/**
 * 404 — vessel register: quiet room, the pressed-G roundel, one line, one
 * way home.
 */
export default function NotFound() {
  return (
    <main className="not-found">
      <svg
        className="roundel"
        width="96"
        height="96"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <g transform="rotate(-7 32 32)" fill="none" stroke="#E0402A">
          <circle
            cx="32"
            cy="32"
            r="23"
            strokeWidth="3.2"
            strokeDasharray="26 2 15 1.6 22 2.6 34 2 18 1.8 30 2.2"
          />
          <path
            d="M38 23.4 A 10.5 10.5 0 1 0 42.4 33.5 L 33.5 33.5"
            strokeWidth="6"
          />
        </g>
      </svg>
      <h1>This page isn&rsquo;t on the card.</h1>
      <Link href="/" className="btn btn-ghost">
        Go home
      </Link>
    </main>
  );
}
