interface SparklineProps {
  values: number[];
  /** Draw a dashed threshold line at this value, in the same units as `values`. */
  threshold?: number;
  /** Force the vertical range; defaults to the data's own min/max with padding. */
  domain?: [number, number];
  height?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * One line, one emphasised endpoint, one optional threshold. Used for mock
 * scores, readiness over time and the in-exam ability estimate so all three
 * read as the same instrument.
 */
export function Sparkline({
  values,
  threshold,
  domain,
  height = 120,
  className = '',
  ariaLabel,
}: SparklineProps) {
  if (values.length === 0) {
    return (
      <div
        className={`flex items-center justify-center text-xs text-faint ${className}`}
        style={{ height }}
      >
        Not enough data yet
      </div>
    );
  }

  const width = 600;
  const pad = 8;
  const candidates = threshold !== undefined ? [...values, threshold] : values;
  const [lo, hi] = domain ?? [Math.min(...candidates), Math.max(...candidates)];
  const span = hi - lo || 1;

  const x = (i: number) => (values.length === 1 ? width / 2 : (i / (values.length - 1)) * (width - pad * 2) + pad);
  const y = (v: number) => height - pad - ((v - lo) / span) * (height - pad * 2);

  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const lastX = x(values.length - 1);
  const lastY = y(values[values.length - 1]);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`w-full ${className}`}
      style={{ height }}
      role="img"
      aria-label={ariaLabel ?? `Trend of ${values.length} values`}
    >
      {threshold !== undefined && (
        <line
          x1="0"
          y1={y(threshold)}
          x2={width}
          y2={y(threshold)}
          stroke="var(--accent)"
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.6"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <polyline
        points={points}
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {values.length > 1 &&
        values.slice(0, -1).map((v, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(v)}
            r="3.5"
            fill="var(--paper)"
            stroke="var(--ink)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      <circle cx={lastX} cy={lastY} r="4.5" fill="var(--accent)" />
    </svg>
  );
}
