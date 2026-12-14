import type { CSSProperties } from "react";

export const hue = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};

/** Sets --h for an element whose CSS (.area, .swatch) derives its tint from a hue. */
export const hueStyle = (s: string) => ({ "--h": hue(s) }) as CSSProperties;

/** Stage class for column i of n: columns read left to right as a progression; the last one means finished. */
export const stageClass = (i: number, n: number) =>
  `stage ${i === n - 1 && n > 1 ? "done" : i === 0 ? "" : `s${Math.min(3, Math.round((i / Math.max(1, n - 2)) * 3))}`}`;
