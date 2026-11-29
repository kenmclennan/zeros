import { describe, expect, it } from "vitest";
import { createSeededDice } from "../src/adapters/seeded-dice.js";
import { rollFeatures } from "../src/domain/description.js";
import {
  type AbilityName,
  type AbilityScore,
  abilityNames,
  descriptionTables,
  rollZero,
} from "../src/domain/index.js";
import { pickAllowed } from "../src/domain/pick-allowed.js";
import { scriptedDice } from "./helpers.js";

function table(implies: (string | undefined)[]): { text: string; implies?: "STR+" | "STR-" }[] {
  return implies.map((tag, i) =>
    tag === undefined ? { text: `e${i}` } : { text: `e${i}`, implies: tag as "STR+" },
  );
}

function abilitiesWith(
  overrides: Partial<Record<AbilityName, number>> = {},
): Record<AbilityName, AbilityScore> {
  const abilities = {} as Record<AbilityName, AbilityScore>;
  for (const name of abilityNames) abilities[name] = { score: 10, modifier: overrides[name] ?? 0 };
  return abilities;
}

const neutral = abilitiesWith();
const unimplied = (feature: { implies?: string }) => feature.implies === undefined;
const strong = abilitiesWith({ strength: 1, agility: 1, stamina: 1, intelligence: 1 });
const weak = abilitiesWith({ strength: -1, agility: -1, stamina: -1, intelligence: -1 });

describe("description", () => {
  it("rolls two features from two different categories", () => {
    const dice = scriptedDice([3, 7, 5, 2]);
    const features = rollFeatures(dice, "male", neutral);
    expect(features).toHaveLength(2);
    expect(features[0]?.category).toBe(descriptionTables.male[2]?.name);
    expect(features[1]?.category).toBe(descriptionTables.male[4]?.name);
    expect(features[0]?.feature).toBe(descriptionTables.male[2]?.features[6]?.text);
    expect(features[1]?.feature).toBe(descriptionTables.male[4]?.features[1]?.text);
    expect(dice.sidesAsked).toEqual([10, 20, 10, 20]);
    expect(dice.consumed()).toBe(4);
  });

  it("rerolls a repeated category and lands on the bounds", () => {
    const values = [3, 7, 3, 3, 10, 20];
    const dice = scriptedDice(values);
    const features = rollFeatures(dice, "male", abilitiesWith({ agility: 1 }));
    expect(features.map((f) => f.feature)).toEqual([
      "a wide grin flashing several gold teeth",
      "keeps one hand near their weapon",
    ]);
    expect(features.map((f) => f.category)).toEqual(["Face", "Habit"]);
    expect(dice.sidesAsked).toEqual([10, 20, 10, 10, 10, 20]);
    expect(dice.consumed()).toBe(values.length);
  });

  it("uses the female set for a female zero", () => {
    const male = rollFeatures(scriptedDice([3, 7, 3, 3, 10, 20]), "male", neutral);
    const female = rollFeatures(scriptedDice([3, 7, 3, 3, 10, 20]), "female", neutral);
    expect(female.map((f) => f.category)).toEqual([
      descriptionTables.female[2]?.name,
      descriptionTables.female[9]?.name,
    ]);
    expect(female.map((f) => f.feature)).not.toEqual(male.map((f) => f.feature));
  });

  it("takes the first row of each table at the lower bounds", () => {
    const features = rollFeatures(scriptedDice([1, 1, 2, 1]), "male", neutral);
    expect(features).toEqual([
      {
        category: descriptionTables.male[0]?.name,
        feature: descriptionTables.male[0]?.features[0]?.text,
      },
      {
        category: descriptionTables.male[1]?.name,
        feature: descriptionTables.male[1]?.features[0]?.text,
      },
    ]);
  });

  it("skips a contradicting or zero modifier and keeps an agreeing one", () => {
    const build = descriptionTables.male[8]?.features ?? [];
    expect(build[2]).toMatchObject({ implies: "STA+" });
    expect(build[3]?.implies).toBeUndefined();
    const roll = (abilities: Record<AbilityName, AbilityScore>) =>
      rollFeatures(scriptedDice([9, 3, 1, 1]), "male", abilities)[0]?.feature;
    expect(roll(strong)).toBe(build[2]?.text);
    expect(roll(neutral)).not.toBe(build[2]?.text);
    expect(roll(weak)).not.toBe(build[2]?.text);
  });

  it("keeps a plus feature at plus one and skips it at zero", () => {
    const build = descriptionTables.male[8]?.features ?? [];
    expect(build[15]).toMatchObject({ text: "a lithe, supple body", implies: "AGI+" });
    const roll = (abilities: Record<AbilityName, AbilityScore>) =>
      rollFeatures(scriptedDice([9, 16, 1, 1]), "male", abilities)[0]?.feature;
    expect(roll(abilitiesWith({ agility: 1 }))).toBe("a lithe, supple body");
    expect(roll(neutral)).not.toBe("a lithe, supple body");
  });

  it("returns the rolled entry when it is allowed", () => {
    const features = table([undefined, "STR+", undefined, undefined]);
    expect(pickAllowed(features, 3, unimplied)?.text).toBe("e2");
  });

  it("maps the first and second disallowed entries to the first and second allowed entries", () => {
    const features = table(["STR+", undefined, "STR+", undefined, undefined]);
    expect(pickAllowed(features, 1, unimplied)?.text).toBe("e1");
    expect(pickAllowed(features, 3, unimplied)?.text).toBe("e3");
  });

  it("wraps the mapping when there are more disallowed than allowed entries", () => {
    const features = table(["STR+", "STR+", "STR+", undefined, undefined]);
    expect(pickAllowed(features, 1, unimplied)?.text).toBe("e3");
    expect(pickAllowed(features, 2, unimplied)?.text).toBe("e4");
    expect(pickAllowed(features, 3, unimplied)?.text).toBe("e3");
  });

  it("returns nothing when no entry is allowed", () => {
    expect(pickAllowed(table(["STR+", "STR+"]), 1, unimplied)).toBeUndefined();
  });

  it("gives no allowed entry more than its share of the 20 rolls", () => {
    const tags = Array.from({ length: 20 }, (_, i) =>
      i % 4 === 1 || i === 2 ? "STR+" : undefined,
    );
    const features = table(tags);
    const allowedCount = tags.filter((t) => t === undefined).length;
    const received = new Map<string, number>();
    for (let rolled = 1; rolled <= 20; rolled++) {
      const text = pickAllowed(features, rolled, unimplied)?.text ?? "";
      received.set(text, (received.get(text) ?? 0) + 1);
    }
    const share = Math.ceil(20 / allowedCount);
    for (const count of received.values()) expect(count).toBeLessThanOrEqual(share);
  });

  it("leaves an untagged roll the same whatever the abilities", () => {
    const legs = descriptionTables.male[9]?.features ?? [];
    for (const abilities of [neutral, strong, weak]) {
      const features = rollFeatures(scriptedDice([10, 1, 1, 1]), "male", abilities);
      expect(features[0]?.feature).toBe(legs[0]?.text);
    }
  });

  it("rolls no extra dice when it skips", () => {
    const dice = scriptedDice([10, 17, 1, 1]);
    rollFeatures(dice, "male", neutral);
    expect(dice.sidesAsked).toEqual([10, 20, 10, 20]);
    expect(dice.consumed()).toBe(4);
  });

  it("never gives a feature whose ability disagrees, over 2000 seeded zeros", () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const zero = rollZero(createSeededDice(seed), { heroicChance: seed % 2 === 0 ? 100 : 0 });
      for (const { category, feature } of zero.features) {
        const entry = descriptionTables[zero.sex]
          .find((c) => c.name === category)
          ?.features.find((f) => f.text === feature);
        if (entry?.implies === undefined) continue;
        const ability = { STR: "strength", AGI: "agility", STA: "stamina", INT: "intelligence" }[
          entry.implies.slice(0, 3) as "STR" | "AGI" | "STA" | "INT"
        ] as AbilityName;
        const modifier = zero.abilities[ability].modifier;
        if (entry.implies.endsWith("+"))
          expect(modifier, `${seed} ${feature}`).toBeGreaterThanOrEqual(1);
        else expect(modifier, `${seed} ${feature}`).toBeLessThanOrEqual(-1);
      }
    }
  });

  it("every seed from 1 to 200 gets two valid features", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const zero = rollZero(createSeededDice(seed));
      expect(zero.features, String(seed)).toHaveLength(2);
      expect(zero.features[0]?.category).not.toBe(zero.features[1]?.category);
      for (const { category, feature } of zero.features) {
        const entry = descriptionTables[zero.sex].find((c) => c.name === category);
        expect(
          entry?.features.map((f) => f.text),
          String(seed),
        ).toContain(feature);
      }
    }
  });
});
