import { describe, expect, it } from "vitest";
import { createSeededDice } from "../src/adapters/seeded-dice.js";
import { type Dice, descriptionTables, rollZeros } from "../src/domain/index.js";
import { pickAllowed } from "../src/domain/pick-allowed.js";

const entries = ["a", "b", "c", "d", "e"];
const notB = (entry: string) => entry !== "b" && entry !== "d";

function countingDice(seed: number): Dice & { calls(): number } {
  const inner = createSeededDice(seed);
  let calls = 0;
  return {
    calls: () => calls,
    roll(sides: number) {
      calls++;
      return inner.roll(sides);
    },
  };
}

describe("pickAllowed offset", () => {
  it("returns an allowed rolled entry whatever the offset", () => {
    expect(pickAllowed(entries, 1, notB, 7)).toBe("a");
  });

  it("behaves as before at offset 0", () => {
    expect(pickAllowed(entries, 2, notB)).toBe("a");
    expect(pickAllowed(entries, 4, notB, 0)).toBe("c");
  });

  it("maps the first disallowed entry to the second allowed entry at offset 1", () => {
    expect(pickAllowed(entries, 2, notB, 1)).toBe("c");
  });

  it("wraps the offset around the allowed entries", () => {
    expect(pickAllowed(entries, 2, notB, 3)).toBe("a");
    expect(pickAllowed(entries, 4, notB, 2)).toBe("a");
  });
});

describe("per-zero offset", () => {
  it("rolls the same number of dice per zero as before the offset, 20 seeds x 100 zeros", () => {
    const totals: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const dice = countingDice(seed);
      rollZeros(dice, 100);
      totals.push(dice.calls());
    }
    expect(totals).toEqual([
      3845, 3835, 3838, 3824, 3832, 3827, 3833, 3833, 3826, 3842, 3827, 3849, 3823, 3841, 3841,
      3837, 3821, 3851, 3827, 3827,
    ]);
  });

  it("gives no untagged feature more than twice the mean of its category, seeds 1-20 x 100 zeros", () => {
    const counts = new Map<string, number>();
    for (let seed = 1; seed <= 20; seed++) {
      for (const zero of rollZeros(createSeededDice(seed), 100)) {
        for (const { category, feature } of zero.features) {
          const key = `${zero.sex}|${category}|${feature}`;
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
    }
    for (const sex of ["male", "female"] as const) {
      for (const category of descriptionTables[sex]) {
        const open = category.features.filter((f) => f.implies === undefined);
        if (open.length === category.features.length && open.every((f) => f.slot === undefined))
          continue;
        const picked = (text: string) => counts.get(`${sex}|${category.name}|${text}`) ?? 0;
        const mean = open.reduce((sum, f) => sum + picked(f.text), 0) / open.length;
        for (const f of open) {
          expect(picked(f.text), `${sex} ${category.name} ${f.text}`).toBeLessThanOrEqual(
            Math.max(2 * mean, 1),
          );
        }
      }
    }
  });
});
