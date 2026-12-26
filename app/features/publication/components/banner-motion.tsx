import { useEffect, useRef } from "react";
import {
  createParticles,
  stepParticles,
  type Particle,
} from "../model/banner-motion";
import type { Season } from "../model/season";
import { paintSprites } from "./banner-motion-art";

const frameLength = 1000 / 30;
// Sharper than this is invisible on moving pieces but costs memory on every frame.
const maxPixelRatio = 2;

/** Petals, grass, leaves or snow over the banner picture only. Decorative and click-through. */
export function BannerMotion({ season }: { season: Season }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const draw = canvas?.getContext("2d");
    if (!canvas || !draw) return;
    const area = { width: 0, height: 0 };
    let ratio = 1;
    let pieces: Particle[] = [];
    let sprites: HTMLCanvasElement[] = [];
    let request = 0;
    let previous = 0;

    const paint = () => {
      draw.setTransform(1, 0, 0, 1, 0, 0);
      draw.clearRect(0, 0, canvas.width, canvas.height);
      for (const piece of pieces) {
        const size = piece.size * ratio;
        const cos = Math.cos(piece.angle);
        const sin = Math.sin(piece.angle);
        // Never edge-on, so a turning piece thins without vanishing.
        const turn =
          season === "winter"
            ? 1
            : 0.35 + 0.65 * Math.abs(Math.cos(piece.flip));
        draw.globalAlpha = Math.min(1, piece.age / 0.8) * piece.depth;
        draw.setTransform(
          cos * turn,
          sin * turn,
          -sin,
          cos,
          piece.x * ratio,
          piece.y * ratio,
        );
        draw.drawImage(
          sprites[piece.variant],
          -size / 2,
          -size / 2,
          size,
          size,
        );
      }
    };

    const frame = (time: number) => {
      request = requestAnimationFrame(frame);
      // A little slack keeps 60 Hz screens on every second frame instead of every third.
      if (time - previous < frameLength - 4) return;
      stepParticles(
        pieces,
        season,
        area,
        (time - previous) / 1000,
        time / 1000,
      );
      previous = time;
      paint();
    };

    const resize = new ResizeObserver(() => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      if (width === area.width && height === area.height) return;
      area.width = width;
      area.height = height;
      ratio = Math.min(maxPixelRatio, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      pieces = createParticles(season, area);
      const largest = Math.max(...pieces.map((piece) => piece.size));
      sprites = paintSprites(season, largest * ratio);
      paint();
    });
    resize.observe(canvas);

    // Browsers already pause animation frames in hidden tabs; this covers scrolling away.
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(request);
      if (entry.isIntersecting) request = requestAnimationFrame(frame);
    });
    visible.observe(canvas);

    return () => {
      cancelAnimationFrame(request);
      resize.disconnect();
      visible.disconnect();
    };
  }, [season]);

  return <canvas ref={ref} className="banner-motion" aria-hidden="true" />;
}
