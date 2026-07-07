/**
 * InkDefs — the two shared SVG ink filters (DESIGN-SPEC §5), mounted ONCE in
 * a 0×0 <defs> svg at app root (Slice A's layout imports it via StampCard).
 * Every stamp mark references these by id; there are never per-stamp filter
 * instances. Filters are STATIC — no filter ever animates (§12.5).
 *
 *   #ink-rough        — wobbled edges (fractalNoise → displacement)
 *   #ink-erode-0/1/2  — speckled ink starvation, three seed variants;
 *                       stamp i references seed i % 3.
 */
export function InkDefs() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
    >
      <defs>
        <filter id="ink-rough" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.05"
            numOctaves={2}
            seed={3}
            result="rough"
          />
          <feDisplacementMap in="SourceGraphic" in2="rough" scale="4" />
        </filter>

        {[0, 1, 2].map((v) => (
          <filter
            key={v}
            id={`ink-erode-${v}`}
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.28"
              numOctaves={3}
              seed={ERODE_SEEDS[v]}
              result="erode"
            />
            <feComponentTransfer in="erode" result="thr">
              <feFuncA type="discrete" tableValues="0 0 0 1 1 1 1 1 1 1" />
            </feComponentTransfer>
            <feComposite in="SourceGraphic" in2="thr" operator="in" />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

/** Three distinct turbulence seeds so no two erosion variants speckle alike. */
const ERODE_SEEDS = [7, 19, 41] as const;
