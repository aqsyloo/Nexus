export const rates = [10, 15, 20, 30, 60, 90, 120, 144];
export const landscapes = [
  "Aurora",
  "Afterglow",
  "Silk",
  "Orbit",
  "Eclipse",
  "Solstice",
  "Rain",
  "Fireflies",
  "Snow",
  "Lagoon",
  "Emberfall",
  "Cosmos",
  "Tide",
  "Dunes",
  "Pulse",
] as const;
export function nextFrame(now: number, deadline: number, fps: number) {
  const step = 1000 / fps;
  if (now + 0.9 < deadline) return null;
  return deadline === 0 || now - deadline > step ? now + step : deadline + step;
}
export function paint(
  ctx: CanvasRenderingContext2D,
  id: number,
  w: number,
  h: number,
  small: boolean,
) {
  const palettes = [
    ["#0c0b27", "#6853ce", "#96ebff"],
    ["#09061b", "#441f52", "#ff945c"],
    ["#46235c", "#ee6467", "#ffe18b"],
    ["#040d24", "#245185", "#78c4ef"],
    ["#081826", "#125d55", "#dfff80"],
    ["#152944", "#538ab0", "#ffffff"],
    ["#06213a", "#0b968f", "#80ffe8"],
    ["#170c29", "#972947", "#ffb14f"],
    ["#070727", "#502193", "#eb8af3"],
    ["#07173c", "#3158bc", "#6fffe6"],
    ["#331738", "#cb6554", "#ffc486"],
    ["#070c2b", "#372682", "#38eaca"],
  ];
  const [base, mid, ink] = palettes[id - 3];
  const sky = ctx.createLinearGradient(0, 0, w * 0.35, h);
  sky.addColorStop(0, base);
  sky.addColorStop(1, mid);
  const r = Math.min(w, h),
    cx = w * 0.63,
    cy = h * 0.43;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.55);
  glow.addColorStop(0, ink);
  glow.addColorStop(1, ink + "00");
  const n = small ? 65 : 230;
  return (t: number) => {
    const c = ctx;
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = glow;
    c.globalAlpha = 0.44 + 0.08 * Math.sin(t);
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
    c.fillStyle = c.strokeStyle = ink;
    if (id <= 5 || id === 11) {
      c.beginPath();
      c.arc(cx, cy, r * (id === 11 ? 0.06 : 0.19), 0, Math.PI * 2);
      c.fill();
      if (id === 4) {
        c.fillStyle = base;
        c.beginPath();
        c.arc(cx + r * 0.018 * Math.sin(t * 0.4), cy, r * 0.18, 0, Math.PI * 2);
        c.fill();
      }
      if (id === 5) {
        c.fillStyle = mid;
        for (let i = 0; i < 10; i++)
          c.fillRect(cx - r * 0.2, cy + i * r * 0.019, r * 0.4, r * i * 0.0015);
      }
      if (id === 3 || id === 11)
        for (let k = 1; k < 7; k++) {
          const a = t * (0.22 + k * 0.06) + k,
            b = r * (0.19 + k * 0.052);
          c.beginPath();
          c.ellipse(cx, cy, b, b * 0.32, -0.35, 0, Math.PI * 2);
          c.globalAlpha = 0.32;
          c.stroke();
          c.globalAlpha = 1;
          c.beginPath();
          c.arc(
            cx + b * (0.94 * Math.cos(a) + 0.11 * Math.sin(a)),
            cy + b * (0.3 * Math.sin(a) - 0.34 * Math.cos(a)),
            r * 0.008,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
    }
    if ([5, 9, 12, 13, 14].includes(id)) {
      for (let k = 0; k < 16; k++) {
        c.beginPath();
        for (let j = 0; j <= 96; j++) {
          const x = j / 96,
            y =
              (id === 14 ? 0.5 : 0.55 + 0.035 * k) +
              Math.sin(x * (id === 13 ? 5 : 10) + k * 0.38 + t * 0.48) *
                (0.064 + (id === 14 ? 0.15 : 0)) +
              Math.cos(x * 16 - t * 0.7 + k * 0.18) * 0.028;
          c.lineTo(w * x, h * y);
        }
        c.globalAlpha = 0.17 + k * 0.031;
        if (id === 13 || id === 5) {
          c.lineTo(w, h);
          c.lineTo(0, h);
          c.fillStyle = k % 2 ? base : mid;
          c.fill();
        } else c.stroke();
      }
    }
    c.fillStyle = ink;
    for (let i = 1; i <= n; i++) {
      const a = (i * 0.618034) % 1,
        b = (i * 0.39743) % 1,
        d = 1 + (i % 4);
      let x = a * w,
        y = b * h;
      if (id === 6 || id === 8) {
        y = ((b + t * d * (id === 6 ? 0.15 : 0.014)) % 1) * h;
        x += id === 6 ? -y * 0.11 + w * 0.06 : Math.sin(i + t * 0.5) * 22;
      }
      if (id === 7 || id === 10) {
        x += Math.sin(t * 0.8 + i) * r * 0.05;
        y = h * (1 - ((1 - b + t * 0.019 * d) % 1));
      }
      c.globalAlpha = 0.48 + 0.39 * Math.sin(i + t * d * 0.4);
      if (id === 6) {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - r * 0.004, y + r * 0.036);
        c.stroke();
      } else if (id === 7 || id === 8 || id === 10) {
        c.beginPath();
        c.arc(x, y, r * d * 0.00125, 0, 7);
        c.fill();
      } else c.fillRect(x, y, d * 0.45, d * 0.45);
    }
    c.globalAlpha = 1;
  };
}
