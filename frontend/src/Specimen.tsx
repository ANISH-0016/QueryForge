import { useEffect, useRef } from "react";
import type { Stats } from "./api";

// An original stippled section through a folded ring. Lighting is derived from
// the sampled surface normals; the three dimension marks use live index stats.
export function Specimen({ stats }: { stats?: Stats }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    function paint() {
      if (!canvas || !ctx) return;
      const { width: w, height: h } = canvas.getBoundingClientRect();
      if (!w || !h) return;
      const d = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
      ctx.scale(d, d);
      ctx.clearRect(0, 0, w, h);
      const size = Math.min(w * 0.32, h * 0.53),
        cx = w * 0.48,
        cy = h * 0.53;
      const point = (u: number, v: number) => {
        const r =
          0.32 +
          0.052 * Math.cos(21 * u + 1.6 * Math.sin(v)) +
          0.05 * Math.cos(3 * u);
        const ring = 0.77 + r * Math.cos(v);
        const x = ring * Math.cos(u),
          y = ring * Math.sin(u),
          z = r * Math.sin(v);
        return [
          x * 0.91 - y * 0.23 + z * 0.35,
          x * 0.35 + y * 0.76 - z * 0.54,
          y * 0.59 + z * 0.8 - x * 0.13,
        ];
      };
      const dots: number[][] = [];
      for (let i = 0; i < 420; i++)
        for (let j = 0; j < 106; j++) {
          const u = (i * Math.PI) / 210,
            v = ((j + (i % 2) * 0.35) * Math.PI) / 53;
          const p = point(u, v),
            a = point(u + 0.002, v),
            b = point(u, v + 0.002);
          const ax = a[0] - p[0],
            ay = a[1] - p[1],
            az = a[2] - p[2],
            bx = b[0] - p[0],
            by = b[1] - p[1],
            bz = b[2] - p[2];
          const nx = ay * bz - az * by,
            ny = az * bx - ax * bz,
            nz = ax * by - ay * bx;
          if (nz <= 0) continue;
          const light = Math.max(
            0.06,
            (-0.35 * nx - 0.73 * ny + 0.5 * nz) / Math.hypot(nx, ny, nz),
          );
          dots.push([p[2], cx + p[0] * size, cy + p[1] * size, light]);
        }
      dots.sort((a, b) => a[0] - b[0]);
      for (const [, x, y, l] of dots) {
        const c = Math.round(28 + 223 * l);
        ctx.fillStyle = "rgb(" + c + "," + c + "," + (c - 5) + ")";
        ctx.fillRect(x, y, Math.max(0.8, size / 96), Math.max(0.8, size / 96));
      }
      ctx.strokeStyle = "#a5a38e";
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(cx + size * 0.72, cy - size * 0.46);
      ctx.lineTo(w * 0.81, h * 0.16);
      ctx.lineTo(w * 0.96, h * 0.16);
      ctx.stroke();
      ctx.fillStyle = "#e5ce52";
      ctx.font = "10px monospace";
      ctx.fillText("INDEX / Q", w * 0.8, h * 0.13);
    }
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="specimen">
      <canvas ref={ref} aria-hidden="true" />
      <span>
        FIG. 01 &nbsp; / &nbsp; {stats?.nodes.toLocaleString("en-US") ?? "—"}{" "}
        NODES
      </span>
    </div>
  );
}
