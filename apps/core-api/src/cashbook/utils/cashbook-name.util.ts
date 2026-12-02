/** A name as the finance team means it: Arabic ي/ك, half-spaces and extra spaces do not make a new person. */
export const normalizeName = (name: string) =>
  name
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/‌/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
