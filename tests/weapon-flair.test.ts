import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  occupationTable,
  rollZero,
  weaponAmmunitionNouns,
  weaponFamily,
  weaponFamilyLabels,
  weaponHistory,
  weaponNicknames,
  weaponOddments,
  weaponPartTables,
} from "../src/domain/index.js";
import { defaultTail, flairRolls, script, scriptedDice } from "./helpers.js";
import { parseTable } from "./table-source.js";

const sections = new Map(
  readFileSync("docs/tables/weapon-flair.md", "utf8")
    .split(/\n## /)
    .slice(1)
    .map((section) => [
      section.split("\n")[0] ?? "",
      parseTable(section).map((row) => row.cells[0] ?? ""),
    ]),
);

function rowFor(label: string): number {
  return occupationTable.findIndex((row) => row.weapon === label) + 1;
}

function flairFor(label: string, flair: number[]): string {
  const tail = [rowFor(label), ...defaultTail.slice(1)];
  const values = [...script({}, 1, 1, tail).slice(0, -flairRolls.length), ...flair];
  return rollZero(scriptedDice(values)).weaponFlair;
}

describe("weapon flair tables", () => {
  it("has 19 tables of 20 entries matching the source", () => {
    const expected = new Map<string, readonly string[]>();
    for (const [family, tables] of Object.entries(weaponPartTables)) {
      for (const table of tables) {
        expected.set(`${family[0]?.toUpperCase()}${family.slice(1)}: ${table.name}`, table.entries);
      }
    }
    expected.set("Oddments", weaponOddments);
    expected.set("History", weaponHistory);
    expected.set("Nickname", weaponNicknames);
    expect(expected.size).toBe(19);
    expect([...sections.keys()]).toEqual([...expected.keys()]);
    for (const [name, entries] of expected) {
      expect(entries, name).toHaveLength(20);
      expect(new Set(entries).size, name).toBe(20);
      expect(sections.get(name), name).toEqual(entries);
    }
  });

  it("maps every occupation weapon label to exactly one family", () => {
    const owners = (label: string) =>
      Object.values(weaponFamilyLabels).filter((labels) => labels.includes(label));
    for (const row of occupationTable) {
      expect(owners(row.weapon), row.weapon).toHaveLength(1);
      expect(() => weaponFamily(row.weapon)).not.toThrow();
    }
  });
});

describe("weapon flair rolls", () => {
  it("rolls a nickname when the first die is 1", () => {
    expect(flairFor("Spear", [1, 20])).toBe('called "the Gods\' Own Luck"');
  });

  it("picks a family part table with the second die 1-4", () => {
    expect(flairFor("Spear", [2, 1, 1])).toBe("head of black flint lashed with sinew");
    expect(flairFor("Spear", [6, 4, 20])).toBe("hung with a small wooden idol");
    expect(flairFor("Dagger", [3, 2, 2])).toBe("pommel of raw amber with a beetle inside");
  });

  it("picks History with the second die 5", () => {
    expect(flairFor("Staff", [4, 5, 1])).toBe("lifted from a sleeping temple guard");
  });

  it("gives every missile weapon an ammunition noun", () => {
    for (const label of weaponFamilyLabels.missile) {
      expect(weaponAmmunitionNouns[label], label).toBeTypeOf("string");
    }
  });

  it("gives a sling an oddments or history detail, never a missile one", () => {
    expect(weaponFamily("Sling")).toBe("oddments");
    expect(flairFor("Sling", [2, 1, 3])).toBe("worn smooth by a lifetime of use");
    expect(flairFor("Sling", [2, 2, 3])).toBe("taken from a barrow-king's hoard");
  });

  it("prints arrows rather than missiles on a short bow", () => {
    expect(flairFor("Bow (short)", [2, 3, 3])).toBe("arrows that whistle in flight");
    for (let entry = 1; entry <= 20; entry++) {
      expect(flairFor("Bow (short)", [2, 3, entry])).not.toMatch(/missiles/);
    }
  });

  it("picks Oddments or History for an oddments weapon", () => {
    expect(flairFor("Whip", [2, 1, 3])).toBe("worn smooth by a lifetime of use");
    expect(flairFor("Whip", [2, 2, 3])).toBe("taken from a barrow-king's hoard");
  });

  it("asks the dice in the stated sides", () => {
    const sides = (label: string, flair: number[]) => {
      const tail = [rowFor(label), ...defaultTail.slice(1)];
      const dice = scriptedDice([...script({}, 1, 1, tail).slice(0, -flairRolls.length), ...flair]);
      rollZero(dice);
      return dice.sidesAsked.slice(-flair.length);
    };
    expect(sides("Spear", [1, 5])).toEqual([6, 20]);
    expect(sides("Spear", [3, 2, 5])).toEqual([6, 5, 20]);
    expect(sides("Whip", [3, 2, 5])).toEqual([6, 2, 20]);
  });
});
