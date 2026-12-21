/* FitCheck logo (Figma board): a clothes hanger with a check mark, on a mint tile. */
export function LogoMark({ size = 40, color = "#173329" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 45 45" aria-hidden="true">
      <g fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <g transform="translate(5.4 9.7)">
          <path d="M13.886 4.395a3.2 3.2 0 1 1 5.1 2.58c-1.24.88-1.9 1.43-1.9 2.87v1.05" />
          <path d="M15.946 11.265a1.9 1.9 0 0 1 2.28 0l14.06 10.28c1.28.94.64 2.85-.94 2.85H2.826c-1.58 0-2.22-1.91-.94-2.85z" />
        </g>
        <path transform="translate(17.75 24.55)" d="M1.2 3.7 3.65 6.1 8.3 1.2" />
      </g>
    </svg>
  );
}

export default function Logo({ size = 40 }) {
  return (
    <span className="logo-tile" style={{ width: size * 1.18, height: size, borderRadius: size * 0.29 }}>
      <LogoMark size={size} />
    </span>
  );
}

export function Wordmark({ className = "" }) {
  return <span className={"wordmark " + className}>FitCheck</span>;
}
