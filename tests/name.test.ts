import { describe, expect, it } from "vitest";
import { createSeededDice } from "../src/adapters/seeded-dice.js";
import { nicknames, rollZero, rollZeros } from "../src/domain/index.js";
import { script, scriptedDice } from "./helpers.js";

function name(tail: number[]) {
  const dice = scriptedDice(script({}, 1, 1, [1, 1, 1, 1, 1, 1, 1, 1, ...tail]));
  return { zero: rollZero(dice), dice };
}

describe("name", () => {
  it("sex name and nickname", () => {
    expect(name([1, 1, 41]).zero.sex).toBe("male");
    expect(name([2, 1, 41]).zero.sex).toBe("female");

    expect(name([1, 1, 41]).zero.name).toEqual({
      given: "Araltuk",
      nickname: null,
      display: "Araltuk",
    });
    expect(name([1, 1, 3, 3]).zero.name.display).toBe("Araltuk One-eye");
    expect(name([1, 1, 1, 6]).zero.name.display).toBe("Araltuk the Arrogant");
    expect(name([2, 1, 40, 12]).zero.name.display).toBe("Alherin the Boar");
    expect(name([2, 100, 41]).zero.name.given).toBe("Zilshana");
    expect(name([1, 100, 41]).zero.name.given).toBe("Yarakoor");
  });

  it("draws the nickname only on 1-40", () => {
    const withNickname = name([1, 1, 40, 3]);
    expect(withNickname.dice.sidesAsked.slice(28)).toEqual([
      2, 100, 100, 100, 10, 20, 10, 20, 6, 5, 20,
    ]);
    const without = name([1, 1, 41]);
    expect(without.dice.sidesAsked.slice(28)).toEqual([2, 100, 100, 10, 20, 10, 20, 6, 5, 20]);
  });
});

function batch(tails: number[][], count = tails.length) {
  const dice = scriptedDice(
    tails.flatMap((tail) => script({}, 1, 1, [1, 1, 1, 1, 1, 1, 1, 1, ...tail])),
  );
  return { zeros: rollZeros(dice, count), dice };
}

describe("names within a batch", () => {
  it("replaces a repeated given name without an extra die", () => {
    const { zeros, dice } = batch([
      [1, 5, 41],
      [1, 5, 41],
    ]);
    expect(zeros[1]?.name.given).not.toBe(zeros[0]?.name.given);
    const alone = name([1, 5, 41]);
    expect(dice.consumed()).toBe(alone.dice.consumed() * 2);
  });

  it("replaces a repeated nickname without an extra die", () => {
    const { zeros, dice } = batch([
      [1, 1, 1, 6],
      [1, 2, 1, 6],
    ]);
    expect(zeros[0]?.name.nickname).toBe("the Arrogant");
    expect(zeros[1]?.name.nickname).not.toBe("the Arrogant");
    expect(zeros[1]?.name.nickname).not.toBeNull();
    expect(dice.consumed()).toBe(name([1, 1, 1, 6]).dice.consumed() * 2);
  });

  it("keeps the ability check on a nickname replaced for a repeat", () => {
    const mighty = nicknames.indexOf("the Mighty") + 1;
    const dice = scriptedDice([
      ...script({ strength: 18 }, 1, 1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, mighty]),
      ...script({ strength: 3 }, 1, 1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 1, mighty]),
    ]);
    const zeros = rollZeros(dice, 2);
    expect(zeros[0]?.name.nickname).toBe("the Mighty");
    expect(zeros[1]?.name.nickname).not.toBeNull();
    expect(zeros[1]?.name.nickname).not.toBe("the Mighty");
  });

  it("repeats no given name or nickname across 100 zeros and costs no extra dice", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const counted = scriptedCounter(seed);
      const zeros = rollZeros(counted.dice, 100);
      const given = zeros.map((zero) => zero.name.given);
      const nicks = zeros.flatMap((zero) =>
        zero.name.nickname === null ? [] : [zero.name.nickname],
      );
      expect(new Set(given).size).toBe(given.length);
      expect(new Set(nicks).size).toBe(nicks.length);

      const single = scriptedCounter(seed);
      for (let i = 0; i < 100; i++) rollZero(single.dice);
      expect(counted.count()).toBe(single.count());
    }
  });
});

function scriptedCounter(seed: number) {
  const inner = createSeededDice(seed);
  let n = 0;
  return {
    count: () => n,
    dice: {
      roll(sides: number) {
        n++;
        return inner.roll(sides);
      },
    },
  };
}
