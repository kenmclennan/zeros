import type { Dice } from "./ports/dice.js";
import type { FeatureSlot } from "./tables/descriptions.js";
import type { ItemKind } from "./tables/equipment.js";
import { occupationTable } from "./tables/occupations.js";
import { weaponTable } from "./tables/weapons.js";

export interface Occupation {
  name: string;
  weapon: { written: string; fightsAs: string; damage: string };
  tradeGoods: string;
}

const whipDamage = "1d3";
const diceTerm = /(\d+)d(\d+)( \w+s\b)?/g;

export function weaponDamage(fightsAs: string): string {
  if (fightsAs === "Whip") return whipDamage;
  const row = weaponTable.find((weapon) => weapon.name === fightsAs);
  if (!row) throw new Error(`no Table 3-1 weapon named ${fightsAs}`);
  return row.damage;
}

export interface OccupationClaims {
  itemKinds: ItemKind[];
  slots: FeatureSlot[];
}

export function occupationClaims(occupation: Occupation): OccupationClaims {
  const row = occupationTable.find((entry) => entry.name === occupation.name);
  const itemKinds: ItemKind[] = [];
  if (row?.weaponKind !== undefined) itemKinds.push(row.weaponKind);
  if (row?.tradeGoodsKind !== undefined) itemKinds.push(row.tradeGoodsKind);
  return { itemKinds, slots: row?.tradeGoodsSlot === undefined ? [] : [row.tradeGoodsSlot] };
}

function toOccupation(row: (typeof occupationTable)[number]): Occupation {
  return {
    name: row.name,
    weapon: { written: row.weapon, fightsAs: row.fightsAs, damage: weaponDamage(row.fightsAs) },
    tradeGoods: row.tradeGoods,
  };
}

export function lookupOccupation(roll: number): Occupation {
  const row = occupationTable.find((entry) => roll >= entry.from && roll <= entry.to);
  if (!row) throw new RangeError(`no occupation for roll ${roll}`);
  return toOccupation(row);
}

export function rollOccupation(dice: Dice): Occupation {
  const row = occupationTable[dice.roll(occupationTable.length) - 1];
  if (!row) throw new RangeError("occupation row out of range");
  return toOccupation(row);
}

export function expandTradeGoods(tradeGoods: string, dice: Dice): string {
  return tradeGoods.replace(
    diceTerm,
    (_term, count: string, sides: string, plural: string | undefined) => {
      let total = 0;
      for (let i = 0; i < Number(count); i++) total += dice.roll(Number(sides));
      if (plural === undefined) return String(total);
      return total === 1 ? `1${plural.slice(0, -1)}` : `${total}${plural}`;
    },
  );
}
