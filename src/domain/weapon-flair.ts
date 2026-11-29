import type { Dice } from "./ports/dice.js";
import {
  type WeaponFamily,
  weaponAmmunitionNouns,
  weaponFamilyLabels,
  weaponHistory,
  weaponNicknames,
  weaponOddments,
  weaponPartTables,
} from "./tables/weapon-flair.js";

const kindDieSides = 6;
const nicknameKind = 1;
const entryDieSides = 20;
const partDieSides = 5;
const historyPart = 5;
const oddmentDieSides = 2;
const oddmentPart = 1;

export function weaponFamily(label: string): WeaponFamily {
  for (const [family, labels] of Object.entries(weaponFamilyLabels)) {
    if (labels.includes(label)) return family as WeaponFamily;
  }
  throw new Error(`no weapon family for ${label}`);
}

function entryAt(entries: readonly string[], rolled: number): string {
  const entry = entries[rolled - 1];
  if (entry === undefined) throw new RangeError(`weapon flair entry ${rolled} out of range`);
  return entry;
}

function rollDetail(dice: Dice, family: WeaponFamily, weaponLabel: string): string {
  if (family === "oddments") {
    const part = dice.roll(oddmentDieSides);
    return entryAt(part === oddmentPart ? weaponOddments : weaponHistory, dice.roll(entryDieSides));
  }
  const part = dice.roll(partDieSides);
  if (part === historyPart) return entryAt(weaponHistory, dice.roll(entryDieSides));
  const table = weaponPartTables[family][part - 1];
  if (table === undefined) throw new RangeError(`weapon part ${part} out of range`);
  const entry = entryAt(table.entries, dice.roll(entryDieSides));
  const noun = weaponAmmunitionNouns[weaponLabel];
  if (table.name === "Ammunition" && noun !== undefined) return entry.replace(/^missiles/, noun);
  return entry;
}

export function rollWeaponFlair(dice: Dice, weaponLabel: string): string {
  const family = weaponFamily(weaponLabel);
  if (dice.roll(kindDieSides) === nicknameKind) {
    return `called "${entryAt(weaponNicknames, dice.roll(entryDieSides))}"`;
  }
  return rollDetail(dice, family, weaponLabel);
}
