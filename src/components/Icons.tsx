export function Mark({ size = 36 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#f3efe6" />
      <path
        fill="#114743"
        d="M16 48V16h14.2c6.7 0 11 3.5 11 9.1 0 4-2.2 7-5.7 8.2L44.8 48h-8.6l-7.6-12.4H24.2V48H16zm8.2-18.6h5.2c2.6 0 4.2-1.3 4.2-3.4s-1.6-3.4-4.2-3.4h-5.2v6.8z"
      />
      <path d="M42 36.5 48.5 48M48.5 36.5 42 48" fill="none" stroke="#e4c27a" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

interface IconProps {
  size?: number;
}

function stroke(size: number) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
}

export function IconQueue({ size = 22 }: IconProps) {
  return (
    <svg {...stroke(size)}>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );
}

export function IconPlus({ size = 22 }: IconProps) {
  return (
    <svg {...stroke(size)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconGear({ size = 22 }: IconProps) {
  return (
    <svg {...stroke(size)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M4.9 6.4l1.6 1.6M17.5 16l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.9 17.6l1.6-1.6M17.5 8l1.6-1.6" />
    </svg>
  );
}
