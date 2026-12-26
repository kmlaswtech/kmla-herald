import type { Season } from "./season";

export interface Area {
  width: number;
  height: number;
}

/** One petal, blade of grass, leaf or snowflake. Lengths are CSS pixels, times are seconds. */
export interface Particle {
  x: number;
  y: number;
  size: number;
  /** 0.6 (far, slow, faint) to 1 (near). */
  depth: number;
  /** Which of the season's drawings to use. */
  variant: number;
  angle: number;
  spin: number;
  /** Turning over in the air: the drawing is squeezed by the cosine of this angle. */
  flip: number;
  flipSpeed: number;
  phase: number;
  age: number;
}

export const variantsPerSeason = 4;

interface Habit {
  /** Banner pixels per piece; larger is sparser. */
  spacing: number;
  size: [number, number];
  fall: number;
  wind: number;
  sway: number;
  spin: number;
  /** Where pieces come loose, as fractions of the banner: the tree's crown or the meadow. */
  source?: { x: [number, number]; y: [number, number]; share: number };
}

const treeCrown = {
  x: [0.04, 0.36],
  y: [0.12, 0.6],
  share: 0.35,
} satisfies Habit["source"];

const habits: Record<Season, Habit> = {
  spring: {
    spacing: 32,
    size: [15, 28],
    fall: 26,
    wind: 1,
    sway: 16,
    spin: 0.9,
    source: treeCrown,
  },
  summer: {
    spacing: 38,
    size: [24, 46],
    fall: 5,
    wind: 1.7,
    sway: 22,
    spin: 1.1,
    source: { x: [0, 0.95], y: [0.72, 0.95], share: 0.6 },
  },
  autumn: {
    spacing: 36,
    size: [20, 36],
    fall: 34,
    wind: 1.15,
    sway: 24,
    spin: 1.3,
    source: treeCrown,
  },
  winter: {
    spacing: 19,
    size: [6, 14],
    fall: 34,
    wind: 0.45,
    sway: 9,
    spin: 0,
  },
};

export function particleCount(season: Season, width: number) {
  return Math.min(80, Math.max(10, Math.round(width / habits[season].spacing)));
}

/** Pixels per second, always left to right, with slow uneven gusts. */
export function windAt(seconds: number) {
  return 48 + 26 * Math.sin(seconds * 0.37) + 14 * Math.sin(seconds * 0.91 + 1);
}

/** Phones show a smaller picture, so pieces are smaller and slower there. */
const scaleFor = (area: Area) =>
  Math.min(1.15, Math.max(0.55, area.width / 1440));

function between([low, high]: [number, number], random: () => number) {
  return low + (high - low) * random();
}

function createParticle(
  season: Season,
  area: Area,
  random: () => number,
): Particle {
  const habit = habits[season];
  const depth = between([0.6, 1], random);
  return {
    x: random() * area.width,
    y: random() * area.height,
    size: between(habit.size, random) * depth * scaleFor(area),
    depth,
    variant: Math.floor(random() * variantsPerSeason),
    angle: random() * Math.PI * 2,
    spin: (random() - 0.5) * 2 * habit.spin,
    flip: random() * Math.PI * 2,
    flipSpeed: habit.spin * between([0.8, 2], random),
    phase: random() * Math.PI * 2,
    age: random() * 2,
  };
}

export function createParticles(
  season: Season,
  area: Area,
  random: () => number = Math.random,
) {
  return Array.from({ length: particleCount(season, area.width) }, () =>
    createParticle(season, area, random),
  );
}

function reenter(
  piece: Particle,
  season: Season,
  area: Area,
  random: () => number,
) {
  const { source } = habits[season];
  piece.age = 0;
  if (source && random() < source.share) {
    piece.x = between(source.x, random) * area.width;
    piece.y = between(source.y, random) * area.height;
  } else if (random() < area.height / (area.width + area.height)) {
    piece.x = -piece.size;
    piece.y = random() * area.height * 0.85;
  } else {
    piece.x = random() * area.width;
    piece.y = -piece.size;
  }
}

/** Moves every piece in place; ones that leave the picture come back in upwind or above. */
export function stepParticles(
  pieces: Particle[],
  season: Season,
  area: Area,
  elapsed: number,
  now: number,
  random: () => number = Math.random,
) {
  // A hidden tab or a slow device continues from where it stopped instead of jumping.
  const dt = Math.min(elapsed, 0.1);
  const habit = habits[season];
  const scale = scaleFor(area);
  const wind = windAt(now) * habit.wind;
  for (const piece of pieces) {
    const speed = scale * piece.depth;
    const drift = Math.sin(now * 1.3 + piece.phase) * habit.sway;
    const lift = Math.cos(now * 1.7 + piece.phase * 2) * habit.sway * 0.6;
    piece.x += (wind + drift) * speed * dt;
    piece.y += (habit.fall + lift) * speed * dt;
    piece.angle += piece.spin * dt;
    piece.flip += piece.flipSpeed * dt;
    piece.age += dt;
    if (
      piece.x > area.width + piece.size ||
      piece.x < -piece.size * 1.5 ||
      piece.y > area.height + piece.size ||
      piece.y < -piece.size * 1.5
    ) {
      reenter(piece, season, area, random);
    }
  }
}
