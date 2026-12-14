import Link from "next/link";

export const NAME = "Lanes";

/** Three chevrons, drawn here, that ride on the right of every primary action. */
export function Chevrons() {
  return (
    <svg className="l-chev" width="22" height="10" viewBox="0 0 22 10" aria-hidden>
      {[0, 7, 14].map((x, i) => (
        <path key={x} d={`M${x + 1} 1l4 4-4 4`} fill="none" stroke="currentColor" strokeWidth="1.4" opacity={0.45 + i * 0.25} />
      ))}
    </svg>
  );
}

/** The mark: five lanes of different heights, the tallest at the end. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden>
      {[9, 13, 7, 16, 20].map((hgt, i) => (
        <rect key={i} x={1 + i * 4.2} y={21 - hgt} width="2.8" height={hgt} rx="1.2" fill="currentColor" opacity={i === 4 ? 1 : 0.55} />
      ))}
    </svg>
  );
}

export function Action({ href, children, kind = "blue", download }: { href: string; children: React.ReactNode; kind?: "blue" | "white"; download?: boolean }) {
  const cls = `l-act l-act-${kind}`;
  return download ? (
    <a className={cls} href={href} download>
      {children}
      <Chevrons />
    </a>
  ) : (
    <Link className={cls} href={href}>
      {children}
      <Chevrons />
    </Link>
  );
}

export const Tag = ({ children }: { children: React.ReactNode }) => <span className="l-tag">{children}</span>;
