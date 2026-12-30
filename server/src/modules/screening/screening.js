import { Watchlist } from '../../models/Watchlist.js';
import { nameSimilarity } from './similarity.js';

export async function screenName(name) {
  const matches = (await Watchlist.find().lean())
    .map((entry) => {
      const names = [entry.name, ...(entry.aliases || [])];
      const score = Math.max(...names.map((n) => nameSimilarity(name, n)));
      return { name: entry.name, source: entry.source, score: Number(score.toFixed(2)) };
    })
    .filter((match) => match.score >= 0.75)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  return { topScore: matches[0]?.score || 0, matches, checkedAt: new Date() };
}
