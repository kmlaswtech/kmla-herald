import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  loadGame,
  loadStreak,
  recordPlay,
  saveGame,
} from "../../../app/features/sudoku/data/saved-game";
import { newGame, play } from "../../../app/features/sudoku/model/game";
import { dailySudoku } from "../../../app/features/sudoku/model/puzzle";

const puzzle = dailySudoku("2027-03-02");
const blank = puzzle.givens.indexOf("0");
let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});

describe("the game kept in this browser", () => {
  it("comes back with its numbers, notes, mistakes and time", () => {
    const game = play(puzzle, newGame(puzzle), {
      type: "enter",
      cell: blank,
      digit: 5,
    });
    saveGame(puzzle, game, 75);
    expect(loadGame(puzzle)).toEqual({
      game: { ...game, history: [] },
      seconds: 75,
    });
  });

  it("starts fresh for another day's puzzle", () => {
    saveGame(puzzle, newGame(puzzle), 75);
    const next = dailySudoku("2027-03-03");
    expect(loadGame(next)).toEqual({ game: newGame(next), seconds: 0 });
  });

  it("starts fresh when the saved text is damaged", () => {
    saveGame(puzzle, newGame(puzzle), 75);
    for (const key of stored.keys()) {
      for (const text of ["{", "null", '{"values":[1]}']) {
        stored.set(key, text);
        expect(loadGame(puzzle)).toEqual({ game: newGame(puzzle), seconds: 0 });
      }
    }
  });

  it("still plays when the browser blocks storage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => saveGame(puzzle, newGame(puzzle), 1)).not.toThrow();
    expect(loadGame(puzzle).seconds).toBe(0);
    expect(recordPlay("2027-03-02").count).toBe(1);
  });

  it("remembers the streak", () => {
    recordPlay("2027-03-01");
    recordPlay("2027-03-02");
    expect(loadStreak()).toEqual({ day: "2027-03-02", count: 2, best: 2 });
  });

  it("keeps a streak saved before best streaks existed", () => {
    recordPlay("2027-03-01");
    for (const key of stored.keys())
      stored.set(key, '{"day":"2027-03-01","count":3}');
    expect(recordPlay("2027-03-02")).toEqual({
      day: "2027-03-02",
      count: 4,
      best: 4,
    });
  });
});
