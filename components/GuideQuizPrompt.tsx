import React from 'react';
import { guideQuizPrompts } from '../data/guideJourney';
import { isPlainNavigationClick } from '../lib/navigation';
import { trackGa4JourneyEvent } from '../services/ga4Analytics';

interface GuideQuizPromptProps {
  articleSlug: string;
  placement: 'article_footer' | 'guide_footer';
  onStartTest: () => void;
}

export const GuideQuizPrompt: React.FC<GuideQuizPromptProps> = ({ articleSlug, placement, onStartTest }) => (
  <aside className="mt-8 border-l-2 border-[#8C635B] bg-[#F5EEE7] px-5 py-4 sm:px-7">
    <p className="serif text-lg leading-8 text-[#2D2D2D]">
      {guideQuizPrompts[articleSlug] ?? '下次遇到相似的交易情境，你通常會怎麼決定？'}
    </p>
    <a href="/test" onClick={(event) => {
      trackGa4JourneyEvent({ name: 'guide_to_quiz_click', placement, articleSlug });
      if (!isPlainNavigationClick(event)) return;
      event.preventDefault();
      onStartTest();
    }} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-[#4A382D] underline underline-offset-4">用 24 題看看我的交易人格 →</a>
    <p className="text-xs leading-6 text-[#625A53]">約 5 分鐘・免費・免登入看結果</p>
  </aside>
);
