import type { ReactNode } from "react";

/** Tags allowed inside landing strings: <em> italic accent, <s> struck-out, <u> signal underline. */
export const richTags = {
  em: (c: ReactNode) => <em>{c}</em>,
  s: (c: ReactNode) => <s>{c}</s>,
  u: (c: ReactNode) => (
    <span
      style={{
        textDecoration: "underline",
        textDecorationColor: "var(--signal)",
        textDecorationThickness: 2,
        textUnderlineOffset: 6,
      }}
    >
      {c}
    </span>
  ),
};

type IconProps = { size?: number; stroke?: string; width?: number; className?: string; style?: React.CSSProperties };

function Svg({ size = 16, stroke = "currentColor", width = 1.5, children, className, style }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {children}
    </svg>
  );
}

export const ArrowIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </Svg>
);
export const PlayIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 5v14l11-7z" />
  </Svg>
);
export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 6 9 17l-5-5" />
  </Svg>
);
export const DashIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14" />
  </Svg>
);
export const SendIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m5 12 14-7-5 14-2-6z" />
  </Svg>
);
export const SparkIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
  </Svg>
);
export const PlusIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </Svg>
);
export const ChevronIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
export const MenuIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7h16" />
    <path d="M4 12h16" />
    <path d="M4 17h16" />
  </Svg>
);
export const CloseIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12" />
    <path d="M18 6 6 18" />
  </Svg>
);

export function LogoMark() {
  return (
    <span aria-hidden="true" className="logo-mark">
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

export function Kicker({ children, id, dark }: { children: ReactNode; id?: string; dark?: boolean }) {
  return (
    <div className="kicker">
      <span id={id}>{children}</span>
      <span className="rule" style={dark ? { background: "#2a2c33" } : undefined} />
    </div>
  );
}

/** Group thousands with a thin space, as the design does (642 300). */
export function fmt(n: number) {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
