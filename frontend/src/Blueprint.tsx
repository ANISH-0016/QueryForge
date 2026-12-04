import { useEffect, useRef } from "react";

// An isometric index illustration. The live traversal itself is rendered from /trie/trace.
export function Blueprint() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    function draw() {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const { width: w, height: h } = canvas.getBoundingClientRect();
      if (!w || !h) return;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * d;
      canvas.height = h * d;
      ctx.scale(d, d);
      const scale = Math.min(w / 420, h / 165);
      ctx.translate(w * 0.5, h * 0.53);
      ctx.scale(scale, scale);
      type Point = [number, number];
      const iso = (x: number, y: number, z = 0): Point => [
        (x - y) * 0.94,
        (x + y) * 0.39 - z,
      ];
      function line(
        points: Point[],
        color: string,
        width = 1,
        fill?: string | CanvasGradient,
      ) {
        if (!ctx) return;
        ctx.beginPath();
        points.forEach(([x, y], i) =>
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
        );
        if (fill) {
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      for (let i = -320; i <= 320; i += 18) {
        line(
          [iso(i, -300, -18), iso(i, 300, -18)],
          "rgba(98,153,239,.12)",
          0.65,
        );
        line(
          [iso(-300, i, -18), iso(300, i, -18)],
          "rgba(98,153,239,.12)",
          0.65,
        );
      }
      // Copper-like paths fan from the core to three satellite cache blocks.
      for (const sign of [-1, 1])
        for (let i = 0; i < 7; i++) {
          const y = (i - 3) * 6;
          line(
            [
              iso(sign * 32, y, -8),
              iso(sign * (51 + i * 3), y, -8),
              iso(sign * (51 + i * 3), y + sign * (i - 3) * 4, -8),
              iso(sign * (117 + i * 11), y + sign * (i - 3) * 4, -8),
            ],
            i === 2 ? "#47c6fd" : "#255183",
            i === 2 ? 1.5 : 0.85,
          );
          const [x1, y1] = iso(
            sign * (117 + i * 11),
            y + sign * (i - 3) * 4,
            -8,
          );
          ctx.fillStyle = i === 2 ? "#81e4ff" : "#3c70a6";
          ctx.fillRect(x1 - 1.5, y1 - 1.5, 3, 3);
        }
      function plate(
        x: number,
        y: number,
        size: number,
        z: number,
        thickness: number,
        bright: boolean,
      ) {
        const pt = (a: number, b: number, c: number) => iso(x + a, y + b, c);
        const s = size;
        const a = pt(-s, -s, z),
          b = pt(s, -s, z),
          c = pt(s, s, z),
          e = pt(-s, s, z);
        line(
          [e, c, pt(s, s, z - thickness), pt(-s, s, z - thickness)],
          bright ? "#328ab9" : "#2f547b",
          1,
          bright ? "#10466c" : "#102543",
        );
        line(
          [b, c, pt(s, s, z - thickness), pt(s, -s, z - thickness)],
          bright ? "#3b9aca" : "#356183",
          1,
          bright ? "#092e51" : "#091a31",
        );
        const grad = ctx!.createLinearGradient(a[0], a[1], c[0], c[1]);
        grad.addColorStop(0, bright ? "#1d5984" : "#143352");
        grad.addColorStop(1, bright ? "#103858" : "#10243f");
        line([a, b, c, e, a], bright ? "#67d7ff" : "#4688ad", 1.3, grad);
        const inset = s * 0.76;
        line(
          [
            pt(-inset, -inset, z),
            pt(inset, -inset, z),
            pt(inset, inset, z),
            pt(-inset, inset, z),
            pt(-inset, -inset, z),
          ],
          bright ? "#3197c4" : "#264e72",
          0.8,
        );
        for (let i = -s + 5; i < s; i += 6)
          line(
            [pt(i, s, z - 2), pt(i, s, z - thickness + 1)],
            bright ? "#51bee5" : "#265473",
            0.85,
          );
      }
      plate(-95, 5, 10, -4, 5, false);
      plate(94, -9, 13, -3, 6, false);
      plate(0, 0, 48, -4, 7, false);
      plate(0, 0, 44, 7, 6, false);
      plate(0, 0, 40, 18, 6, false);
      ctx.shadowColor = "#39baff";
      ctx.shadowBlur = 10;
      plate(0, 0, 36, 29, 6, true);
      ctx.shadowBlur = 0;
      // Etched branching symbol on the lid.
      for (const y of [-14, 0, 14]) {
        line(
          [iso(-15, 0, 30), iso(-2, 0, 30), iso(-2, y, 30), iso(15, y, 30)],
          "#9ceaff",
          1.7,
        );
        const [x2, y2] = iso(15, y, 30);
        ctx.fillStyle = "#a2ecff";
        ctx.fillRect(x2 - 2, y2 - 2, 4, 4);
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => observer.disconnect();
  }, []);
  return <canvas ref={ref} className="blueprint" aria-hidden="true" />;
}
