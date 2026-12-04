/** A name as the finance team means it: Arabic ي/ك, half-spaces and extra spaces do not make a new person. */
export const normalizeName = (name: string) =>
  name
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/‌/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** An account, شبا, card or ID number without what only formats it. */
const normalizeNumber = (value?: string | null) =>
  (value ?? '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[^0-9a-z]/gi, '')
    .replace(/^ir/i, '');

interface PartyNumbers {
  accountNumber?: string | null;
  nationalId?: string | null;
}

/**
 * Which of the people carrying one name is meant. A different account or ID
 * number means someone else; with nothing to compare, the name is enough.
 */
export function pickNamesake<T extends PartyNumbers>(
  namesakes: T[],
  given: PartyNumbers,
): T | undefined {
  const keys = ['accountNumber', 'nationalId'] as const;
  const compare = (found: T, key: (typeof keys)[number]) => {
    const a = normalizeNumber(found[key]);
    const b = normalizeNumber(given[key]);
    return a && b ? a === b : undefined;
  };
  const fits = namesakes.filter((n) =>
    keys.every((key) => compare(n, key) !== false),
  );
  return (
    fits.find((n) => keys.some((key) => compare(n, key) === true)) ?? fits[0]
  );
}
