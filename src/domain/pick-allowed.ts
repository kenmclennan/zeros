export function pickAllowed<T>(
  entries: readonly T[],
  rolled: number,
  isAllowed: (entry: T) => boolean,
  offset = 0,
): T | undefined {
  const rolledEntry = entries[rolled - 1];
  if (rolledEntry === undefined) return undefined;
  if (isAllowed(rolledEntry)) return rolledEntry;
  const allowed = entries.filter(isAllowed);
  if (allowed.length === 0) return undefined;
  const disallowedBefore = entries.slice(0, rolled - 1).filter((entry) => !isAllowed(entry)).length;
  return allowed[(disallowedBefore + offset) % allowed.length];
}
