import React from 'react';
import { FACE_MAP, getFaceCode } from '../constants';
import { getFaceScorePairs } from '../lib/faceScorePresentation';
import type { FaceScores, FaceTrait } from '../types';

const firstQuestionByTrait: Record<FaceTrait, string> = {
  A: '我現在想行動，是因為原先的條件出現了，還是因為怕錯過？',
  P: '我再等一下想確認的是哪個條件？什麼時候會重新檢查？',
  R: '目前有什麼訊號和我的原判斷不同？',
  I: '除了此刻的感覺，我看到了哪些支持這個判斷的事實？',
  L: '我願意繼續等，是因為原先的理由仍成立，還是因為還不想改變？',
  T: '這次價格的變動，改變了我的交易理由，還是只改變了我的心情？',
  C: '如果原判斷出錯，這個部位會怎麼影響我接下來的選擇？',
  D: '這些部位是否仍可能同時受到同一個風險影響？',
};

export const TradingReminderCard: React.FC<{ scores: FaceScores }> = ({ scores }) => {
  const strongest = scores.assessmentMeta?.hasInsufficientData ? undefined : getFaceScorePairs(scores)
    .filter((pair) => !pair.isBalanced && pair.confidence !== 'low')
    .sort((left, right) => Math.abs(right.v1 - 50) - Math.abs(left.v1 - 50))[0];
  const profile = FACE_MAP[getFaceCode(scores)];
  const firstQuestion = strongest
    ? firstQuestionByTrait[strongest.v1 > strongest.v2 ? strongest.l1Key : strongest.l2Key]
    : '我現在最在意的訊號是什麼？它和原先的交易理由有什麼關係？';

  return (
    <section className="border border-[#B9AA9D] bg-[#F7F1E9] p-6 sm:p-8" aria-labelledby="trading-reminder-title">
      <div className="grid gap-4 md:grid-cols-[0.85fr_1.15fr] md:gap-8">
        <div>
          <h2 id="trading-reminder-title" className="serif text-2xl leading-snug text-[#2D2D2D] sm:text-3xl">進場前核對卡</h2>
          <p className="mt-2 text-sm leading-7 text-[#625A53]">
            {strongest && profile ? `依你的「${profile.name}」報告，從${strongest.label}開始自我核對。` : '用這三個問題，把這次交易的理由與風險寫清楚。'}
          </p>
        </div>
        <ol className="divide-y divide-[#D9CDBD] border-y border-[#D9CDBD]">
          {[firstQuestion, '這筆交易的風險是否仍在我事前設定的範圍？', '哪個條件出現時，我會重新評估原先的做法？'].map((question, index) => (
            <li key={question} className="flex items-baseline gap-3 py-3 text-sm leading-7 text-[#4A382D]">
              <span className="text-xs font-bold text-[#78574D]" aria-hidden="true">{index + 1}</span>
              <span>{question}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
