// Fuzzy name matching with Levenshtein (edit) distance
const normalize = (name) =>
  String(name || '').toLowerCase().replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).join(' ');

function levenshtein(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

const ratio = (a, b) => 1 - levenshtein(a, b) / Math.max(a.length, b.length);
const sortWords = (name) => name.split(' ').sort().join(' ');

// 1 means identical. Sorting words also catches "Ling Sun Wei" for "Sun Wei Ling"
export function nameSimilarity(first, second) {
  const a = normalize(first);
  const b = normalize(second);
  if (!a || !b) return 0;
  return Math.max(ratio(a, b), ratio(sortWords(a), sortWords(b)));
}
