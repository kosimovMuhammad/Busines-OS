import { cn } from "@/lib/utils";

/**
 * Hairline girih lattice: an eight-point star (two squares, one turned 45°) whose
 * points run out to the tile edges and corners, so neighbouring tiles join into
 * one continuous geometric net. Purely decorative; colour comes from --mk-pattern.
 */
export function GirihPattern({
  id = "mk-girih",
  size = 96,
  className,
  style,
}: {
  id?: string;
  size?: number;
  className?: string;
  /** inline overrides (colour, mask) — marketing.css is unlayered, so utilities can't */
  style?: React.CSSProperties;
}) {
  const c = 48;
  const h = 20; // half side of the upright square
  const r = 28.28; // radius of the turned square (same side length)
  return (
    <svg
      aria-hidden
      focusable="false"
      style={style}
      className={cn("mk-girih pointer-events-none absolute inset-0 size-full", className)}
    >
      <defs>
        <pattern
          id={id}
          width={size}
          height={size}
          patternUnits="userSpaceOnUse"
          viewBox="0 0 96 96"
        >
          <g fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke">
            <rect x={c - h} y={c - h} width={h * 2} height={h * 2} />
            <polygon
              points={`${c},${c - r} ${c + r},${c} ${c},${c + r} ${c - r},${c}`}
            />
            {/* star points to edge midpoints */}
            <path d={`M${c} ${c - r}V0M${c + r} ${c}H96M${c} ${c + r}V96M${c - r} ${c}H0`} />
            {/* square corners to tile corners */}
            <path
              d={`M${c - h} ${c - h}L0 0M${c + h} ${c - h}L96 0M${c + h} ${c + h}L96 96M${c - h} ${c + h}L0 96`}
            />
            <circle cx={c} cy={c} r="6" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
