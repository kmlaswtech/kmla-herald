import { variantsPerSeason } from "../model/banner-motion";
import type { Season } from "../model/season";

// Every drawing fits a box one unit wide, centred on 0,0, so it stays sharp at any size.
const palettes: Record<Season, [string, string][]> = {
  spring: [
    ["#fbdbe2", "#e88fa6"],
    ["#f9cdd7", "#d9708d"],
    ["#fde8ec", "#efa9ba"],
    ["#f4b9c7", "#c9587a"],
  ],
  summer: [
    ["#a9d46a", "#4f9a2f"],
    ["#86c451", "#2f7f35"],
    ["#c3de86", "#6aa83c"],
    ["#6fb457", "#1f6b3a"],
  ],
  autumn: [
    ["#f2b13a", "#c9641c"],
    ["#e2702a", "#a3271c"],
    ["#cf3f26", "#7f1720"],
    ["#f0c04e", "#d08a1f"],
  ],
  winter: [
    ["#ffffff", "#a9bccf"],
    ["#ffffff", "#bccbd9"],
    ["#ffffff", "#9db3c8"],
    ["#ffffff", "#c6d3df"],
  ],
};

function petal(draw: CanvasRenderingContext2D) {
  draw.moveTo(0, 0.48);
  draw.bezierCurveTo(-0.42, 0.2, -0.4, -0.32, -0.1, -0.46);
  draw.quadraticCurveTo(-0.02, -0.44, 0, -0.32);
  draw.quadraticCurveTo(0.03, -0.44, 0.12, -0.45);
  draw.bezierCurveTo(0.4, -0.3, 0.4, 0.2, 0, 0.48);
}

function blade(draw: CanvasRenderingContext2D, bend: number) {
  draw.moveTo(-0.48, 0.12);
  draw.quadraticCurveTo(-0.05, -0.14 - bend, 0.48, -0.06);
  draw.quadraticCurveTo(0, 0.1 - bend, -0.48, 0.12);
}

function leaf(draw: CanvasRenderingContext2D) {
  draw.moveTo(0, -0.48);
  draw.bezierCurveTo(0.36, -0.24, 0.34, 0.16, 0, 0.34);
  draw.bezierCurveTo(-0.34, 0.16, -0.36, -0.24, 0, -0.48);
}

/** Five pointed lobes, like the maples on campus. */
function maple(draw: CanvasRenderingContext2D) {
  const tips = [-150, -90, -30, 28, 152];
  const reach = [0.4, 0.5, 0.4, 0.34, 0.34];
  const order = [4, 0, 1, 2, 3];
  draw.moveTo(0, 0.2);
  order.forEach((tip, index) => {
    const angle = (tips[tip] * Math.PI) / 180;
    draw.lineTo(Math.cos(angle) * reach[tip], Math.sin(angle) * reach[tip]);
    const next = order[index + 1];
    if (next === undefined) return;
    let middle = (tips[tip] + tips[next]) / 2;
    if (tips[tip] > tips[next]) middle += 180;
    const notch = (middle * Math.PI) / 180;
    draw.lineTo(Math.cos(notch) * 0.25, Math.sin(notch) * 0.25);
  });
  draw.lineTo(0, 0.2);
}

function drawPiece(
  draw: CanvasRenderingContext2D,
  season: Season,
  variant: number,
) {
  const [light, dark] = palettes[season][variant];
  if (season === "winter") {
    const flake = draw.createRadialGradient(0, 0, 0, 0, 0, 0.5);
    flake.addColorStop(0, light);
    flake.addColorStop(0.55, light);
    flake.addColorStop(0.78, dark);
    flake.addColorStop(1, `${dark}00`);
    draw.fillStyle = flake;
    draw.beginPath();
    draw.arc(0, 0, 0.5, 0, Math.PI * 2);
    draw.fill();
    return;
  }
  const wash = draw.createLinearGradient(-0.3, -0.5, 0.3, 0.5);
  wash.addColorStop(0, light);
  wash.addColorStop(1, dark);
  draw.fillStyle = wash;
  draw.strokeStyle = dark;
  draw.lineCap = "round";
  draw.beginPath();
  if (season === "spring") petal(draw);
  else if (season === "summer") blade(draw, variant * 0.07);
  else if (variant % 2) maple(draw);
  else leaf(draw);
  draw.fill();
  if (season !== "autumn") return;
  // Stem and midrib.
  draw.lineWidth = 0.035;
  draw.beginPath();
  draw.moveTo(0, variant % 2 ? -0.3 : -0.36);
  draw.lineTo(0.03, 0.48);
  draw.stroke();
}

/** The season's drawings, painted once at the screen's own resolution and then only copied. */
export function paintSprites(season: Season, pixels: number) {
  return Array.from({ length: variantsPerSeason }, (_, variant) => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = Math.max(1, Math.ceil(pixels));
    const draw = sprite.getContext("2d");
    if (draw) {
      draw.scale(sprite.width, sprite.height);
      draw.translate(0.5, 0.5);
      drawPiece(draw, season, variant);
    }
    return sprite;
  });
}
