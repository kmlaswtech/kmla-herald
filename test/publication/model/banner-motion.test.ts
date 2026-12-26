import { describe, expect, it } from "vitest";
import {
  createParticles,
  particleCount,
  stepParticles,
  windAt,
} from "../../../app/features/publication/model/banner-motion";
import { seasons } from "../../../app/features/publication/model/season";

/** Repeatable numbers in [0, 1), so every run sees the same weather. */
function seeded(seed = 7) {
  return () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
}

describe("the banner's moving petals, grass, leaves and snow", () => {
  it("draws fewer pieces on narrow screens and never an unbounded number", () => {
    for (const season of seasons) {
      const phone = particleCount(season, 390);
      const laptop = particleCount(season, 1440);
      expect(phone).toBeGreaterThanOrEqual(10);
      expect(phone).toBeLessThan(laptop);
      expect(particleCount(season, 10_000)).toBeLessThanOrEqual(80);
    }
  });

  it.each(seasons)(
    "keeps every %s piece in or just beside the banner for ten minutes",
    (season) => {
      const random = seeded();
      const area = { width: 1440, height: 544 };
      const pieces = createParticles(season, area, random);
      expect(pieces).toHaveLength(particleCount(season, area.width));
      for (let frame = 0; frame < 30 * 600; frame++) {
        stepParticles(pieces, season, area, 1 / 30, frame / 30, random);
      }
      for (const piece of pieces) {
        const margin = piece.size * 2;
        expect(piece.x).toBeGreaterThanOrEqual(-margin);
        expect(piece.x).toBeLessThanOrEqual(area.width + margin);
        expect(piece.y).toBeGreaterThanOrEqual(-margin);
        expect(piece.y).toBeLessThanOrEqual(area.height + margin);
      }
    },
  );

  it("does not jump after a pause such as a hidden tab", () => {
    const random = seeded();
    const area = { width: 1440, height: 544 };
    const pieces = createParticles("autumn", area, random);
    const before = pieces.map(({ x, y }) => ({ x, y }));
    stepParticles(pieces, "autumn", area, 3_600, 0, random);
    const moved = pieces.filter(
      ({ x, y }, index) =>
        Math.hypot(x - before[index].x, y - before[index].y) > 60,
    );
    // Only pieces that left the picture and re-entered may be far away.
    expect(moved.length).toBeLessThan(pieces.length / 4);
  });

  it("always blows the same way, in gusts", () => {
    const winds = Array.from({ length: 600 }, (_, second) => windAt(second));
    expect(Math.min(...winds)).toBeGreaterThan(0);
    expect(Math.max(...winds)).toBeGreaterThan(Math.min(...winds) * 2);
  });
});
