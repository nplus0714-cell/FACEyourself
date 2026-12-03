import React from 'react';
import { FACE_MAP } from '../constants';
import { getFaceScorePairs } from '../lib/faceScorePresentation';
import { isPlainNavigationClick } from '../lib/navigation';
import { trackGa4JourneyEvent } from '../services/ga4Analytics';
import { FaceShortsSection } from './FaceShortsSection';

interface FunnelLandingProps {
  hasResult: boolean;
  isLoggedIn: boolean;
  onStartTest: () => void;
  onViewResult: () => void;
  onOpenGuide: () => void;
  onOpenArticle: (slug: string) => void;
}

const sampleProfile = FACE_MAP.ARLD;
const samplePairs = getFaceScorePairs({ A: 64, P: 36, R: 76, I: 24, L: 62, T: 38, C: 32, D: 68 }, false);
const featuredArticles = [
  { slug: 'investing-or-speculating', topic: '進場理由', title: '一筆交易，到底是投資，還是投機？' },
  { slug: 'what-is-your-tuition-budget', topic: '風險界線', title: '你的學費預算是多少？' },
  { slug: 'stop-loss-is-an-entry-fee', topic: '停損紀律', title: '停損不是失敗，是入場費' },
] as const;

export const FunnelLanding: React.FC<FunnelLandingProps> = ({ hasResult, isLoggedIn, onStartTest, onViewResult, onOpenGuide, onOpenArticle }) => {
  const startQuiz = (event: React.MouseEvent<HTMLAnchorElement>, placement: 'hero' | 'preview' | 'retest') => {
    trackGa4JourneyEvent({ name: 'cta_quiz_click', placement });
    if (!isPlainNavigationClick(event)) return;
    event.preventDefault();
    onStartTest();
  };

  const openGuide = (event: React.MouseEvent<HTMLAnchorElement>, placement: 'hero' | 'guide_list') => {
    trackGa4JourneyEvent({ name: 'cta_guide_click', placement });
    if (!isPlainNavigationClick(event)) return;
    event.preventDefault();
    onOpenGuide();
  };

  return (
    <div className="-mx-4 fade-in sm:-mx-6 md:mx-0">
      <section className="relative isolate overflow-hidden border-y border-[#CFC6B8] bg-[#F6F1E9] lg:border" aria-labelledby="home-title">
        <picture className="pointer-events-none absolute inset-0" aria-hidden="true">
          <source media="(max-width: 767px)" srcSet="/images/homepage-trading-salon-768.webp" />
          <img src="/images/homepage-trading-salon-1440.webp" alt="" width="1440" height="810" decoding="async" className="absolute inset-0 h-full w-full object-cover object-bottom opacity-25 mix-blend-multiply" />
        </picture>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#F6F1E9] via-[#F6F1E9]/90 to-[#F6F1E9]/30" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl gap-7 px-6 py-8 sm:gap-10 sm:px-10 sm:py-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:px-14 lg:py-16">
          <div>
            <p className="text-[11px] font-bold tracking-[0.22em] text-[#78574D]">FACE TRADER · 知己交易</p>
            <h1 id="home-title" className="mt-3 serif text-[2rem] leading-[1.35] text-[#2D2D2D] sm:text-5xl lg:text-[3.5rem]">
              先看懂自己，<br />再做交易決定。
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-7 text-[#625A53] sm:text-base sm:leading-8">
              追高、停損，還是在持有和賣出之間猶豫？用 24 題看見你的交易習慣和壓力反應，帶走一個下次交易前可核對的提醒。
            </p>
            <div className="mt-5 flex max-w-sm flex-col items-start">
              <a href={hasResult ? '/my-result' : '/test'} onClick={(event) => {
                if (!hasResult) { startQuiz(event, 'hero'); return; }
                if (!isPlainNavigationClick(event)) return;
                event.preventDefault();
                onViewResult();
              }} className="inline-flex min-h-12 w-full items-center justify-center gap-3 bg-[#4A382D] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#34261F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C635B] sm:w-auto sm:text-base">
                {hasResult ? (isLoggedIn ? '查看我的人格報告' : '查看上次結果') : '測測你的交易人格'} <span aria-hidden="true">→</span>
              </a>
              {!hasResult && <p className="mt-2.5 text-sm leading-6 text-[#625A53]">約 5 分鐘・免費・免登入看結果</p>}
              {hasResult && <a href="/test" onClick={(event) => startQuiz(event, 'retest')} className="inline-flex min-h-11 items-center text-sm font-medium text-[#4A382D] underline underline-offset-4">開始新測驗</a>}
              <a href="/guide/line" onClick={(event) => openGuide(event, 'hero')} className="inline-flex min-h-11 items-center text-sm font-medium text-[#4A382D] underline decoration-[#A99182] underline-offset-4">想先看方法？閱讀免費指南 →</a>
            </div>
          </div>

          <article className="border border-[#BFAF9C] bg-[#FFFDFA] p-5 shadow-[0_12px_30px_rgba(74,56,45,0.1)] sm:p-7" aria-labelledby="sample-report-title">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#78574D]">交易人格報告・範例</p>
                <h2 id="sample-report-title" className="mt-2 serif text-2xl text-[#2D2D2D] sm:text-3xl">{sampleProfile.name}</h2>
              </div>
              <img src="/images/personality-report-preview.webp" alt="" width="160" height="160" decoding="async" className="h-14 w-14 shrink-0 object-contain mix-blend-multiply sm:h-[72px] sm:w-[72px]" />
            </div>
            <dl className="mt-3 space-y-2" aria-label="範例四維偏好">
              {samplePairs.map((pair) => (
                <div key={pair.dimension} className="grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
                  <dt className="text-xs text-[#625A53]">{pair.label}</dt>
                  <dd>
                    <span className="sr-only">{pair.l1Name} {pair.v1}%、{pair.l2Name} {pair.v2}%</span>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#E7DDD1]" aria-hidden="true">
                      <div className="h-full bg-[#8C635B]" style={{ width: `${pair.v1}%` }} />
                    </div>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 border-l-2 border-[#8C635B] bg-[#F5EEE7] px-3 py-3 text-sm leading-6 text-[#504039]">
              <p className="font-medium">壓力下的提醒</p>
              <p className="mt-1">行情快速變動時，先回頭看事前寫下的條件，再決定是否調整原判斷。</p>
            </div>
            {!hasResult && <a href="/test" onClick={(event) => startQuiz(event, 'preview')} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-[#4A382D] underline underline-offset-4">開始測驗，看我的報告 →</a>}
          </article>
        </div>
      </section>

      <section className="border-b border-[#D1D1C7] bg-[#FCFBF8] px-6 py-10 sm:px-10 sm:py-14" aria-labelledby="home-guide-title">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-bold tracking-[0.15em] text-[#78574D]">交易生存指南・破繭與生存</p>
          <h2 id="home-guide-title" className="mt-3 serif text-3xl leading-snug text-[#2D2D2D]">先從你手上的交易問題讀起</h2>
          <p className="mt-3 text-sm leading-7 text-[#625A53]">從進場理由、風險界線到停損紀律。免費全文，免登入直接讀。</p>
          <ul className="mt-6 grid gap-3 md:grid-cols-3">
            {featuredArticles.map((article) => <li key={article.slug} className="flex">
              <a href={`/watch/${article.slug}`} onClick={(event) => {
                trackGa4JourneyEvent({ name: 'cta_guide_click', placement: 'guide_list', articleSlug: article.slug });
                if (!isPlainNavigationClick(event)) return;
                event.preventDefault();
                onOpenArticle(article.slug);
              }} className="group flex w-full flex-col border border-[#D1D1C7] bg-white p-5 transition hover:border-[#8C635B]">
                <span className="text-xs font-medium text-[#78574D]">{article.topic}</span>
                <span className="mt-2 serif text-lg leading-relaxed text-[#2D2D2D]">{article.title}</span>
                <span className="mt-auto pt-3 text-sm text-[#4A382D] group-hover:underline" aria-hidden="true">閱讀文章 →</span>
              </a>
            </li>)}
          </ul>
          <a href="/guide/line" onClick={(event) => openGuide(event, 'guide_list')} className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-[#4A382D] underline underline-offset-4">看所有免費篇章 →</a>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-6 pt-9 sm:px-10 sm:pt-12">
        <FaceShortsSection placement="home" onNext={(path) => {
          if (path === '/test') {
            onStartTest();
            return true;
          }
          if (!path.startsWith('/watch/')) return false;
          onOpenArticle(path.slice('/watch/'.length));
          return true;
        }} />
      </div>

      <section className="mx-auto max-w-5xl px-6 py-9 sm:px-10 sm:py-12" aria-labelledby="home-method-title">
        <h2 id="home-method-title" className="serif text-2xl text-[#2D2D2D]">FACE 怎麼幫你看懂交易習慣</h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#625A53]">FACE 用交易情境整理決策偏好。你可以拿報告對照一次真實交易，回想自己當時在意什麼、做了什麼。</p>
        <a href="/about" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-[#4A382D] underline underline-offset-4">了解 FACE 的方法與邊界 →</a>
      </section>
    </div>
  );
};
