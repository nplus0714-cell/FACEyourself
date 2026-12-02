import { getFaceScorePairs } from '../lib/faceScorePresentation';
import type { FaceScores, FaceTrait } from '../types';
import { CONTENT_CATALOG, type ContentItem } from './contentCatalog';

const articleByTrait: Record<FaceTrait, string> = {
  A: 'stop-loss-is-an-entry-fee',
  P: 'action-over-prediction',
  R: 'no-holy-grail-from-many-cups-to-humility',
  I: 'investing-or-speculating',
  L: 'trading-requires-belief',
  T: 'trading-decisions-under-uncertainty',
  C: 'what-is-your-tuition-budget',
  D: 'survival-stay-alive-to-have-a-voice',
};

const publicGuideArticles = new Map(CONTENT_CATALOG
  .filter((article) => article.channel === 'face-survival-guide' && article.kind === 'article'
    && article.status === 'published' && !article.requiresLogin && !article.requiresPurchase)
  .map((article) => [article.slug, article]));

export function getRelatedGuideArticles(scores: FaceScores): ContentItem[] {
  const ranked = getFaceScorePairs(scores, false)
    .filter((pair) => !pair.isBalanced)
    .sort((left, right) => Math.abs(right.v1 - 50) - Math.abs(left.v1 - 50))
    .map((pair) => articleByTrait[pair.v1 > pair.v2 ? pair.l1Key : pair.l2Key]);

  return [...new Set([...ranked, 'investing-or-speculating', 'what-is-your-tuition-budget'])]
    .flatMap((slug) => {
      const article = publicGuideArticles.get(slug);
      return article ? [article] : [];
    })
    .slice(0, 2);
}

export const guideQuizPrompts: Partial<Record<string, string>> = {
  'investing-or-speculating': '行情一熱就想進場？看看自己在壓力下會優先注意哪些線索。',
  'what-is-your-tuition-budget': '風險界線寫好了，行情一動又想改？看看自己在壓力下的決策習慣。',
  'stop-loss-is-an-entry-fee': '碰到波動就想延後退出？看看自己在壓力下容易出現哪一種反應。',
};
