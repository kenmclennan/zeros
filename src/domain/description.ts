import type { AbilityName, AbilityScore } from "./ability.js";
import type { Sex } from "./name.js";
import { pickAllowed } from "./pick-allowed.js";
import type { Dice } from "./ports/dice.js";
import {
  type DescriptionFeature,
  descriptionTables,
  type FeatureSlot,
  type ImpliedAbility,
} from "./tables/descriptions.js";

export interface Feature {
  category: string;
  feature: string;
}

const categoryDieSides = 10;
const featureDieSides = 20;
const featureCount = 2;

const impliedAbilityNames: Record<ImpliedAbility, AbilityName> = {
  STR: "strength",
  AGI: "agility",
  STA: "stamina",
  INT: "intelligence",
};

function impliedAllowed(
  feature: DescriptionFeature,
  abilities: Record<AbilityName, AbilityScore>,
): boolean {
  if (feature.implies === undefined) return true;
  const modifier =
    abilities[impliedAbilityNames[feature.implies.slice(0, 3) as ImpliedAbility]].modifier;
  return feature.implies.endsWith("+") ? modifier >= 1 : modifier <= -1;
}

export function rollFeatures(
  dice: Dice,
  sex: Sex,
  abilities: Record<AbilityName, AbilityScore>,
  blockedSlots: readonly FeatureSlot[] = [],
  offset = 0,
): Feature[] {
  const categories = descriptionTables[sex];
  const rolledCategories: number[] = [];
  const usedCategories: number[] = [];
  const features: Feature[] = [];
  const takenSlots: FeatureSlot[] = [...blockedSlots];
  const isAllowed = (candidate: DescriptionFeature) =>
    impliedAllowed(candidate, abilities) &&
    (candidate.slot === undefined || !takenSlots.includes(candidate.slot));
  for (let i = 0; i < featureCount; i++) {
    let category = dice.roll(categoryDieSides);
    while (rolledCategories.includes(category)) category = dice.roll(categoryDieSides);
    rolledCategories.push(category);
    let index = category - 1;
    for (let step = 0; step < categories.length; step++) {
      const candidate = categories[index];
      if (!usedCategories.includes(index) && candidate?.features.some(isAllowed)) break;
      index = (index + 1) % categories.length;
    }
    usedCategories.push(index);
    const entry = categories[index];
    const rolled = dice.roll(featureDieSides);
    const feature = entry && pickAllowed(entry.features, rolled, isAllowed, offset);
    if (entry === undefined || feature === undefined) throw new Error("description table is short");
    if (feature.slot !== undefined) takenSlots.push(feature.slot);
    features.push({ category: entry.name, feature: feature.text });
  }
  return features;
}
