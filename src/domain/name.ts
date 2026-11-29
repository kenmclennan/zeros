import type { AbilityName, AbilityScore } from "./ability.js";
import { pickAllowed } from "./pick-allowed.js";
import type { Dice } from "./ports/dice.js";
import type { FeatureSlot } from "./tables/descriptions.js";
import { femaleNames, maleNames, nicknameRules, nicknames } from "./tables/names.js";

export type Sex = "male" | "female";

export interface ZeroName {
  given: string;
  nickname: string | null;
  display: string;
}

const sexSides = 2;
const nameSides = 100;
const nicknameChanceSides = 100;
const nicknameChance = 40;

function entry(table: readonly string[], roll: number): string {
  const value = table[roll - 1];
  if (value === undefined) throw new RangeError(`no entry for roll ${roll}`);
  return value;
}

export function rollSex(dice: Dice): Sex {
  return dice.roll(sexSides) === 1 ? "male" : "female";
}

export function nicknameSlot(nickname: string | null): FeatureSlot | undefined {
  return nickname === null ? undefined : nicknameRules[nickname]?.slot;
}

function nicknameAllowed(nickname: string, abilities: Record<AbilityName, AbilityScore>): boolean {
  const needs = nicknameRules[nickname]?.needs;
  return needs === undefined || abilities[needs].modifier >= 1;
}

export function rollName(
  dice: Dice,
  sex: Sex,
  abilities: Record<AbilityName, AbilityScore>,
): ZeroName {
  const given = entry(sex === "male" ? maleNames : femaleNames, dice.roll(nameSides));
  const takesNickname = dice.roll(nicknameChanceSides) <= nicknameChance;
  if (!takesNickname) return { given, nickname: null, display: given };
  const rolled = dice.roll(nameSides);
  entry(nicknames, rolled);
  const nickname = pickAllowed(nicknames, rolled, (candidate) =>
    nicknameAllowed(candidate, abilities),
  );
  if (nickname === undefined) throw new Error("nickname table has no allowed entry");
  return { given, nickname, display: `${given} ${nickname}` };
}
