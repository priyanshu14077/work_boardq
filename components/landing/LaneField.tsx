"use client";

import { useEffect, useRef } from "react";

// A perspective field of dots that rises into five ridges, one per board column.
// A slow swell travels left to right across the ridges, like cards moving toward Done.
const LANES = 5;
const NX = 150;
const NZ = 90;

export default function LaneField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, visible = true;

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ridge = (x: number, t: number) => {
      let y = 0;
      for (let i = 0; i < LANES; i++) {
        const cx = -0.8 + (1.6 * i) / (LANES - 1);
        const d = (x - cx) / 0.075;
        // Each lane breathes on its own phase so the five ridges never move in lockstep.
        const lift = 0.55 + 0.45 * Math.sin(t * 0.6 + i * 1.3);
        y += Math.exp(-d * d) * lift;
      }
      return y;
    };

    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.clearRect(0, 0, w, h);
      // Camera looks down the lanes from above; the ridges converge toward a point near the top.
      const horizon = h * 0.16;
      const camH = 2.4;
      const ky = h * 0.5;
      const kx = w * 0.2;
      // Travelling swell: sweeps x from -1.4 to 1.4 every ~14s.
      const swell = ((t / 14) % 1) * 2.8 - 1.4;
      for (let iz = 0; iz < NZ; iz++) {
        const zN = iz / (NZ - 1);
        const Z = 1.1 + zN * 8;
        const depthFade = 1 - zN * 0.7;
        for (let ix = 0; ix < NX; ix++) {
          const x = -1.25 + (2.5 * ix) / (NX - 1);
          const sw = Math.exp(-(((x - swell) / 0.3) ** 2));
          const ripple = 0.05 * Math.sin(x * 9 + zN * 9 - t * 1.4);
          const Y = ridge(x, t) * (1 + 0.5 * sw) + ripple;
          const sx = w / 2 + (x * 4 * kx) / Z;
          const sy = horizon + ((camH - Y) * ky) / Z;
          if (sx < -4 || sx > w + 4 || sy > h + 4) continue;
          const hi = Math.max(0, Math.min(1, Y / 1.2));
          const a = (0.06 + 0.94 * hi ** 1.4) * depthFade;
          const light = 42 + 30 * hi + 14 * sw;
          ctx.fillStyle = `hsl(226 100% ${light}% / ${a})`;
          const s = 2.4 - zN * 1.6;
          ctx.fillRect(sx, sy, s, s);
        }
      }
    };

    const loop = (ms: number) => {
      if (visible) draw(ms);
      raf = requestAnimationFrame(loop);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (still) draw(4000);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    if (still) draw(4000);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="l-field" aria-hidden />;
}
