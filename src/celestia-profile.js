export const DEFAULT_CELESTIA_PROFILE = Object.freeze({
  name: 'Birthday Star',
  greeting: 'Today the whole sky celebrates you.',
  wish: 'May the year ahead bring wonder, kindness and bright new beginnings.',
  memories: Object.freeze([
    'May your favorite memories keep shining long after today.',
    'The people who love you make every year brighter.',
    'Here is to all the beautiful moments still waiting for you.'
  ]),
  wishes: Object.freeze([
    'May your next adventure be filled with joy.',
    'May every kind thing you give find its way back to you.',
    'May a little wonder meet you wherever you go.'
  ])
});

function cleanText(value, fallback, maxLength) {
  const text = String(value ?? '').replace(/[<>]/g, '').trim().slice(0, maxLength);
  return text || fallback;
}

export function normalizeCelestiaProfile(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const arrayText = (value, defaults) => Array.isArray(value)
    ? defaults.map((fallback, index) => cleanText(value[index], fallback, 180))
    : [...defaults];
  return {
    name: cleanText(source.name, DEFAULT_CELESTIA_PROFILE.name, 32),
    greeting: cleanText(source.greeting, DEFAULT_CELESTIA_PROFILE.greeting, 180),
    wish: cleanText(source.wish, DEFAULT_CELESTIA_PROFILE.wish, 180),
    memories: arrayText(source.memories, DEFAULT_CELESTIA_PROFILE.memories),
    wishes: arrayText(source.wishes, DEFAULT_CELESTIA_PROFILE.wishes)
  };
}
