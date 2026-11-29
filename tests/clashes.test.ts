import { describe, expect, it } from "vitest";
import { createSeededDice } from "../src/adapters/seeded-dice.js";
import { rollFeatures } from "../src/domain/description.js";
import { rollEquipment } from "../src/domain/gear.js";
import {
  type AbilityName,
  type AbilityScore,
  abilityNames,
  descriptionTables,
  equipmentTable,
  nicknames,
  occupationTable,
  rollZero,
} from "../src/domain/index.js";
import { nicknameSlot, rollName } from "../src/domain/name.js";
import { occupationClaims } from "../src/domain/occupation.js";
import { equipmentKind } from "../src/domain/tables/equipment.js";
import { nicknameRules } from "../src/domain/tables/names.js";
import { scriptedDice } from "./helpers.js";

function abilitiesWith(
  overrides: Partial<Record<AbilityName, number>> = {},
): Record<AbilityName, AbilityScore> {
  const abilities = {} as Record<AbilityName, AbilityScore>;
  for (const name of abilityNames) abilities[name] = { score: 10, modifier: overrides[name] ?? 0 };
  return abilities;
}

const neutral = abilitiesWith();

function nicknameRoll(nickname: string): number {
  return nicknames.indexOf(nickname) + 1;
}

function occupationNamed(name: string) {
  const row = occupationTable.find((entry) => entry.name.startsWith(name));
  if (row === undefined) throw new Error(`no occupation ${name}`);
  return {
    name: row.name,
    weapon: { written: row.weapon, fightsAs: "", damage: "" },
    tradeGoods: row.tradeGoods,
  };
}

function slotOf(sex: "male" | "female", category: string, text: string) {
  return descriptionTables[sex]
    .find((entry) => entry.name === category)
    ?.features.find((feature) => feature.text === text)?.slot;
}

describe("nickname clashes", () => {
  const rollNickname = (nickname: string, abilities: Record<AbilityName, AbilityScore>) =>
    rollName(scriptedDice([1, 1, nicknameRoll(nickname)]), "male", abilities).nickname;

  it("replaces the Mighty at Strength 0 and keeps it at Strength +1", () => {
    expect(rollNickname("the Mighty", neutral)).not.toBe("the Mighty");
    expect(rollNickname("the Mighty", abilitiesWith({ strength: 1 }))).toBe("the Mighty");
  });

  it("replaces the Bull and the Bear at Strength 0 and keeps them at Strength +1", () => {
    for (const nickname of ["the Bull", "the Bear"]) {
      expect(nicknameRules[nickname]).toEqual({ needs: "strength" });
      expect(rollNickname(nickname, neutral)).not.toBe(nickname);
      expect(rollNickname(nickname, abilitiesWith({ strength: 1 }))).toBe(nickname);
    }
    expect(nicknameRules["the Boar"]).toBeUndefined();
  });

  it("checks agility and intelligence nicknames against their own ability", () => {
    expect(rollNickname("the Swift", abilitiesWith({ strength: 1 }))).not.toBe("the Swift");
    expect(rollNickname("the Swift", abilitiesWith({ agility: 1 }))).toBe("the Swift");
    expect(rollNickname("the Brilliant", abilitiesWith({ intelligence: 1 }))).toBe("the Brilliant");
    expect(rollNickname("the Brilliant", neutral)).not.toBe("the Brilliant");
  });

  it("leaves ironic nicknames unchecked and untagged", () => {
    for (const nickname of ["the Honest", "the Generous", "the Bold"]) {
      expect(nicknameRules[nickname]).toBeUndefined();
      expect(rollNickname(nickname, abilitiesWith({ strength: -1 }))).toBe(nickname);
    }
  });

  it("knows the slot a nickname claims", () => {
    expect(nicknameSlot("the Bald")).toBe("hair");
    expect(nicknameSlot("the Mighty")).toBeUndefined();
    expect(nicknameSlot(null)).toBeUndefined();
  });
});

describe("feature clashes", () => {
  it("lets the Bald block every hair feature", () => {
    const dice = scriptedDice([1, 1, 2, 1]);
    const features = rollFeatures(dice, "male", neutral, ["hair"]);
    expect(dice.consumed()).toBe(4);
    for (const { category, feature } of features) {
      expect(slotOf("male", category, feature)).not.toBe("hair");
    }
  });

  it("replaces a second mouth feature after a mouth feature", () => {
    const dice = scriptedDice([3, 2, 4, 3]);
    const [first, second] = rollFeatures(dice, "male", neutral);
    expect(first?.feature).toBe("a lipless slit of a mouth");
    expect(second?.feature).not.toBe("a thin-lipped smile");
    expect(slotOf("male", second?.category ?? "", second?.feature ?? "")).not.toBe("mouth");
    expect(dice.consumed()).toBe(4);
  });

  it("replaces a garment feature beside the Outlaw's cloak", () => {
    const claims = occupationClaims(occupationNamed("Outlaw"));
    expect(claims.slots).toEqual(["garment"]);
    const features = rollFeatures(scriptedDice([5, 6, 1, 1]), "male", neutral, claims.slots);
    for (const { category, feature } of features) {
      expect(slotOf("male", category, feature)).not.toBe("garment");
    }
  });

  it("does not pick the war-banner mane gesture after a hair feature", () => {
    expect(slotOf("female", "Habit", "tosses their mane like a war-banner")).toBe("hair");
    const dice = scriptedDice([1, 7, 10, 2]);
    const [first, second] = rollFeatures(dice, "female", neutral);
    expect(slotOf("female", first?.category ?? "", first?.feature ?? "")).toBe("hair");
    expect(second?.feature).not.toBe("tosses their mane like a war-banner");
    expect(dice.consumed()).toBe(4);
  });

  it("keeps a garment feature when the trade goods are not clothing", () => {
    const claims = occupationClaims(occupationNamed("Alchemist"));
    const [first] = rollFeatures(scriptedDice([5, 6, 1, 1]), "male", neutral, claims.slots);
    expect(first?.feature).toBe("a shaggy goatskin cloak");
  });
});

describe("equipment clashes", () => {
  const fisher = occupationClaims(occupationNamed("Fisher"));
  const netRoll = equipmentTable.findIndex((item) => item.startsWith("Fishing net")) + 1;

  it("replaces a fishing net for a Fisher and keeps a non-net item", () => {
    expect(fisher.itemKinds).toContain("net");
    expect(equipmentKind(rollEquipment(scriptedDice([netRoll]), fisher.itemKinds) ?? "")).not.toBe(
      "net",
    );
    expect(rollEquipment(scriptedDice([1]), fisher.itemKinds)).toBe(equipmentTable[0]);
  });

  it("keeps a fishing net for an occupation with no net", () => {
    const alchemist = occupationClaims(occupationNamed("Alchemist"));
    expect(rollEquipment(scriptedDice([netRoll]), alchemist.itemKinds)).toBe(
      equipmentTable[netRoll - 1],
    );
  });

  it("never rolls a lamp-oil flask for a Torch-Bearer or an Oil Merchant but can for a Perfumer", () => {
    const flaskRolls = equipmentTable
      .map((item, index) => (equipmentKind(item) === "lamp-oil" ? index + 1 : 0))
      .filter((roll) => roll > 0);
    expect(flaskRolls).toHaveLength(3);
    for (const name of ["Torch-Bearer", "Oil Merchant"]) {
      const claims = occupationClaims(occupationNamed(name));
      expect(claims.itemKinds).toContain("lamp-oil");
      for (const roll of flaskRolls) {
        expect(equipmentKind(rollEquipment(scriptedDice([roll]), claims.itemKinds) ?? "")).not.toBe(
          "lamp-oil",
        );
      }
    }
    const perfumer = occupationClaims(occupationNamed("Perfumer"));
    expect(perfumer.itemKinds).not.toContain("lamp-oil");
    for (const roll of flaskRolls) {
      expect(rollEquipment(scriptedDice([roll]), perfumer.itemKinds)).toBe(
        equipmentTable[roll - 1],
      );
    }
  });

  it("tags the equipment kinds the brief names", () => {
    const counts = new Map<string, number>();
    for (const item of equipmentTable) {
      const kind = equipmentKind(item);
      if (kind !== undefined) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    expect(Object.fromEntries(counts)).toEqual({
      net: 3,
      torch: 3,
      hammer: 2,
      rope: 3,
      waterskin: 2,
      "oil-lamp": 3,
      manacles: 4,
      "lamp-oil": 3,
    });
  });

  it("tags the occupation weapons and trade goods the brief names", () => {
    const tagged = (pick: (row: (typeof occupationTable)[number]) => string | undefined) =>
      occupationTable.filter((row) => pick(row) !== undefined).map((row) => row.name);
    expect(tagged((row) => row.tradeGoodsSlot)).toHaveLength(7);
    expect(tagged((row) => row.weaponKind)).toHaveLength(6);
    expect(tagged((row) => row.tradeGoodsKind)).toHaveLength(9);
  });
});

describe("clashes over seeded zeros", () => {
  const baselineCalls = [3845, 3835, 3838, 3824, 3832, 3827, 3833, 3833, 3826, 3842];

  it("leaves no clash and no extra dice in seeds 1-10 of 100 zeros", () => {
    baselineCalls.forEach((expectedCalls, index) => {
      const inner = createSeededDice(index + 1);
      let calls = 0;
      const dice = {
        roll: (sides: number) => {
          calls++;
          return inner.roll(sides);
        },
      };
      for (let i = 0; i < 100; i++) {
        const zero = rollZero(dice);
        const claims = occupationClaims(zero.occupation);
        const slots = zero.features.map((f) => slotOf(zero.sex, f.category, f.feature));
        const claimed = slots.filter((slot) => slot !== undefined);
        expect(new Set(claimed).size).toBe(claimed.length);

        const nicknameClaim = nicknameSlot(zero.name.nickname);
        if (nicknameClaim !== undefined) expect(slots).not.toContain(nicknameClaim);
        for (const slot of claims.slots) expect(slots).not.toContain(slot);

        const needs = nicknameRules[zero.name.nickname ?? ""]?.needs;
        if (needs !== undefined) expect(zero.abilities[needs].modifier).toBeGreaterThanOrEqual(1);

        const kind = equipmentKind(zero.equipment);
        if (kind !== undefined) expect(claims.itemKinds).not.toContain(kind);
      }
      expect(calls, `seed ${index + 1}`).toBe(expectedCalls);
    });
  });
});
