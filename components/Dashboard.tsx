import React, { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { FaceScores, ReportContent, AuthUser, DiaryEntry, Language } from '../types';
import { FACE_MAP, getFaceCode } from '../constants';
import { generateDynamicReport } from '../services/geminiService';
import { ShareModal } from './ShareModal';
import { ReadingLayerPrototype } from './ReadingLayerPrototype';
import { Compass, FileText, MessageCircle, PlayCircle } from 'lucide-react';
import { translations } from '../i18n';
import { submitNpcQuestion } from '../services/npcQuestionService';
import { getFaceRadarData, getFaceScorePairs } from '../lib/faceScorePresentation';
import { FACE_READING_CHAPTERS } from '../data/faceReadingChapters';

interface DashboardProps {
  dna: FaceScores;
  daily?: FaceScores;
  history?: DiaryEntry[];
  staticReport?: ReportContent;
  onSave?: (report: ReportContent, timestamp: string) => void;
  user: AuthUser | null;
  onLoginRequest: () => void;
  onGoToGallery?: () => void;
  onGoToMirrorTrade?: () => void;
  onOpenContent?: () => void;
  onOpenPricing?: () => void;
  onOpenCoach?: () => void;
  onOpenMemberHome?: () => void;
  onOpenCompatibility?: () => void;
  onOpenDeepDive?: (code: string) => void;
  onStartAwareness?: () => void;
  onRetest?: () => void;
  isSharedView?: boolean;
  language: Language;
}

const NPC_PROMPTS = [
  '這個結果真的像我嗎？',
  '有些地方我覺得不太像',
  '看完了，但不知道怎麼用在交易上',
  '我最近有一筆交易一直過不去',
  '我知道該怎麼做，但就是做不到',
  '我想找到更適合自己的交易方式',
];

interface NpcQuestionSectionProps {
  faceCode: string;
  initialEmail?: string;
}

const NpcQuestionSection: React.FC<NpcQuestionSectionProps> = ({ faceCode, initialEmail = '' }) => {
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [website, setWebsite] = useState('');
  const [hasConsent, setHasConsent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initialEmail) setEmail((currentEmail) => currentEmail || initialEmail);
  }, [initialEmail]);

  const appendPrompt = (prompt: string) => {
    const nextMessage = message.trimEnd() ? `${message.trimEnd()}\n${prompt}` : prompt;
    setMessage(nextMessage);
    setStatus('idle');
    setFeedback('');
    window.requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(nextMessage.length, nextMessage.length);
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback('');

    if (!message.trim()) {
      setStatus('error');
      setFeedback('請先寫下想和 NPC 說的話。');
      textareaRef.current?.focus();
      return;
    }

    const normalizedEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setStatus('error');
      setFeedback('請填寫可收信的 Email。');
      return;
    }
    if (!hasConsent) {
      setStatus('error');
      setFeedback('請先同意依隱私權政策處理你的留言。');
      return;
    }

    setStatus('submitting');
    try {
      await submitNpcQuestion({
        email: normalizedEmail,
        message,
        faceCode,
        website,
        consent: hasConsent,
      });
      setStatus('success');
      setFeedback('已收到你的留言。若需要進一步回覆，我們會使用你留下的 Email 聯絡你。');
      setMessage('');
    } catch (error) {
      setStatus('error');
      setFeedback(error instanceof Error ? error.message : '目前無法送出，請稍後再試。');
    }
  };

  return (
    <section
      className="relative mx-auto w-full max-w-5xl overflow-hidden bg-[#241916] bg-cover bg-center text-[#F7F0E7]"
      aria-labelledby="ask-npc-heading"
      style={{ backgroundImage: "url('/images/npc/ask-npc-bar-background.jpg')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,rgba(22,14,12,0.94)_0%,rgba(35,23,20,0.86)_48%,rgba(22,14,12,0.91)_100%)]" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_74%_18%,rgba(180,112,61,0.18),transparent_35%)]" aria-hidden="true" />
      <div className="relative grid gap-10 px-6 py-12 sm:px-10 sm:py-16 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16 lg:px-16 lg:py-20">
        <div>
          <p className="text-[11px] font-bold tracking-[0.28em] text-[#D2B8A2]">TRADING WORRY-FREE BAR</p>
          <h2 id="ask-npc-heading" className="mt-4 serif text-4xl leading-tight sm:text-5xl">問問 NPC</h2>
          <p className="mt-7 max-w-md serif text-xl font-medium leading-9 text-[#F5E9DC]">
            FACE Trader，是一個聊交易，也聊交易裡的自己的地方。
          </p>
          <div className="mt-6 max-w-md space-y-4 text-sm leading-7 text-[#DCCFC5] sm:text-base sm:leading-8">
            <p>我是 NPC。我想陪你看懂那些反覆卡住你的交易問題，慢慢找到更適合自己的交易方式。</p>
            <p>看完這次 FACE，如果有哪裡很像你、哪裡不像，或最近剛好有一筆交易讓你很困擾，都可以留給我。</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="min-w-0" noValidate>
          <fieldset disabled={status === 'submitting'}>
            <legend className="text-sm font-bold tracking-[0.08em] text-[#F5E9DC]">不知道怎麼開始？點一句聊聊</legend>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {NPC_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => appendPrompt(prompt)}
                  className="rounded-[1.25rem_1.25rem_1.25rem_0.35rem] border border-[#A98A7B]/70 bg-[#59433E]/80 px-4 py-2.5 text-left text-sm leading-6 text-[#F7F0E7] transition hover:border-[#D4BAA4] hover:bg-[#674D46] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E3C9B2]"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <label htmlFor="npc-message" className="mt-8 block text-sm font-bold tracking-[0.08em] text-[#F5E9DC]">
              想跟 NPC 說什麼？
            </label>
            <textarea
              ref={textareaRef}
              id="npc-message"
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                if (status !== 'submitting') {
                  setStatus('idle');
                  setFeedback('');
                }
              }}
              maxLength={4000}
              required
              placeholder="輸入你的問題或想法……"
              className="mt-3 min-h-44 w-full resize-y rounded-sm border border-[#8F756A] bg-[#F9F4ED] px-4 py-4 text-base leading-7 text-[#342B28] placeholder:text-[#9B8E84] focus:border-[#D2B8A2] focus:outline-none focus:ring-2 focus:ring-[#D2B8A2]/35"
            />

            <label htmlFor="npc-email" className="mt-6 block text-sm font-bold tracking-[0.08em] text-[#F5E9DC]">
              留下 Email，方便我們需要時回覆你
            </label>
            <input
              id="npc-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (status !== 'submitting') {
                  setStatus('idle');
                  setFeedback('');
                }
              }}
              required
              placeholder="你的 Email"
              className="mt-3 w-full rounded-sm border border-[#8F756A] bg-[#F9F4ED] px-4 py-3.5 text-base text-[#342B28] placeholder:text-[#9B8E84] focus:border-[#D2B8A2] focus:outline-none focus:ring-2 focus:ring-[#D2B8A2]/35"
            />

            <div className="absolute -left-[9999px]" aria-hidden="true">
              <label htmlFor="npc-website">Website</label>
              <input id="npc-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
            </div>

            <label className="mt-5 flex cursor-pointer items-start gap-3 text-xs leading-6 text-[#DCCFC5]">
              <input
                type="checkbox"
                checked={hasConsent}
                onChange={(event) => {
                  setHasConsent(event.target.checked);
                  if (status !== 'submitting') {
                    setStatus('idle');
                    setFeedback('');
                  }
                }}
                className="mt-1 h-4 w-4 shrink-0 accent-[#E8D6C3]"
              />
              <span>我同意 FACE 依<a href="/privacy" className="underline underline-offset-2 hover:text-white">隱私權政策</a>處理我的 Email、留言與測驗人格代碼，以處理這次提問與必要聯絡。</span>
            </label>

            <button
              type="submit"
              className="mt-6 inline-flex w-full items-center justify-center bg-[#E8D6C3] px-6 py-4 text-sm font-bold tracking-[0.08em] text-[#3E302D] transition hover:bg-[#F4E8DC] disabled:cursor-wait disabled:opacity-65 sm:w-auto sm:min-w-64"
              disabled={status === 'submitting'}
            >
              {status === 'submitting' ? '正在送出…' : '我想聽聽 NPC 怎麼看 →'}
            </button>

            <p className="mt-4 text-xs leading-6 text-[#CDBDB2]">🔒 你留下的內容不會公開。</p>
            <p
              className={`mt-3 min-h-6 text-sm leading-6 ${status === 'error' ? 'text-[#FFD0C7]' : 'text-[#E7D2BB]'}`}
              role="status"
              aria-live="polite"
            >
              {feedback}
            </p>
          </fieldset>
        </form>
      </div>
    </section>
  );
};

export const Dashboard: React.FC<DashboardProps> = ({ dna, daily, staticReport, onSave, user, onLoginRequest, onGoToGallery, onGoToMirrorTrade, onOpenContent, onOpenPricing, onOpenCoach, onOpenMemberHome, onOpenCompatibility, onOpenDeepDive, onRetest, isSharedView, language }) => {
  const code = getFaceCode(dna);
  const profile = FACE_MAP[code] || FACE_MAP['ARLC'];
  const [report, setReport] = useState<ReportContent | null>(staticReport || null);
  const [loading, setLoading] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [showMobileGuideCta, setShowMobileGuideCta] = useState(false);
  const t = translations[language];

  useEffect(() => {
    if (staticReport) { setReport(staticReport); return; }
    if (daily) {
      setLoading(true);
      generateDynamicReport(dna, daily, profile).then(res => {
        if (res) setReport(res);
        setLoading(false);
      });
    }
  }, [daily, dna, profile, staticReport]);

  useEffect(() => {
    if (isSharedView || daily || !onOpenPricing) return;
    const updateVisibility = () => setShowMobileGuideCta(window.scrollY > 520);
    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    return () => window.removeEventListener('scroll', updateVisibility);
  }, [daily, isSharedView, onOpenPricing]);

  const radarData = useMemo(() => getFaceRadarData(dna, daily), [dna, daily]);

  const faceData = useMemo(() => {
    const scores = daily || dna;
    return getFaceScorePairs(scores, !daily);
  }, [dna, daily]);

  const skippedScenarioCount = dna.assessmentMeta?.skippedQuestionIds.length ?? 0;
  const scenarioQuestionCount = dna.assessmentMeta?.scenarioQuestionCount ?? 16;
  const hasInsufficientScenarioData = dna.assessmentMeta?.hasInsufficientData
    ?? skippedScenarioCount / scenarioQuestionCount > 0.5;

  const scrollToResultSection = (event: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    event.preventDefault();
    const target = document.getElementById(sectionId);
    if (!target) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#${sectionId}`);
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-6">
        <div className="w-10 h-10 border-2 border-dashed border-[#8C635B] rounded-full animate-spin"></div>
        <p className="text-sm tracking-[0.16em] text-[#8C635B] font-bold">正在整理你的測驗結果...</p>
      </div>
    );
  }

  return (
    <div className="space-y-12 pb-32 fade-in max-w-6xl mx-auto">
      
      {/* 操作按鈕區 */}
      {false && !isSharedView && (
        <div className="space-y-5 pt-8">
          <div className="flex flex-col sm:flex-row justify-center gap-4 md:gap-6">
          <button 
            onClick={() => setIsShareModalOpen(true)}
            className="flex justify-center items-center gap-4 px-10 py-5 border border-[#2D2D2D] text-xs tracking-[0.5em] uppercase font-bold hover:bg-[#2D2D2D] hover:text-white transition-all shadow-md group active:scale-95"
          >
            <span>{t.common.share}</span>
            <span className="opacity-40 group-hover:opacity-100">›</span>
          </button>
          
          <button 
            onClick={onRetest}
            className="flex justify-center items-center gap-4 px-10 py-5 border border-[#8C7E6D]/50 text-xs tracking-[0.5em] uppercase font-bold text-[#8C7E6D] hover:border-[#2D2D2D] hover:text-[#2D2D2D] transition-all shadow-md active:scale-95"
          >
            <i className="fa-solid fa-rotate-right text-[10px]"></i>
            <span>{t.common.retestDna}</span>
          </button>
          </div>

          <section className="grid gap-px overflow-hidden border border-[#D1D1C7] bg-[#D1D1C7] text-left md:grid-cols-2">
            <button type="button" onClick={onGoToGallery} className="bg-white p-6 transition hover:bg-[#F7F4EF] md:p-7">
              <p className="text-[11px] font-bold tracking-[0.18em] text-[#8C635B]">YOUR RESULT</p>
              <h2 className="mt-3 serif text-2xl text-[#2D2D2D]">查看我的人格輪廓</h2>
              <p className="mt-3 text-sm leading-7 text-[#70665D]">從你的結果延伸閱讀完整的交易人格說明。</p>
            </button>
            <button type="button" onClick={onOpenContent} className="bg-white p-6 transition hover:bg-[#F7F4EF] md:p-7">
              <p className="text-[11px] font-bold tracking-[0.18em] text-[#8C635B]">WORRY-FREE BAR</p>
              <h2 className="mt-3 serif text-2xl text-[#2D2D2D]">看交易解憂 Bar</h2>
              <p className="mt-3 text-sm leading-7 text-[#70665D]">用影片與文章了解交易心態、人格與決策習慣。</p>
            </button>
            {user ? <button type="button" onClick={onOpenMemberHome} className="bg-[#F7F4EF] p-6 transition hover:bg-[#EEE9E1] md:p-7"><p className="text-[11px] font-bold tracking-[0.18em] text-[#8C635B]">MY FACE</p><h2 className="mt-3 serif text-2xl text-[#2D2D2D]">前往我的 FACE</h2><p className="mt-3 text-sm leading-7 text-[#70665D]">日後可從這裡回看測驗結果，也能開啟 RATE 示範。</p></button> : <button type="button" onClick={onLoginRequest} className="bg-[#F7F4EF] p-6 transition hover:bg-[#EEE9E1] md:p-7"><p className="text-[11px] font-bold tracking-[0.18em] text-[#8C635B]">SAVE MY FACE</p><h2 className="mt-3 serif text-2xl text-[#2D2D2D]">保存我的測驗結果</h2><p className="mt-3 text-sm leading-7 text-[#70665D]">登入後可記錄日後變化，並開啟 RATE 鏡相診股。</p></button>}
            <a href="https://line.me/ti/p/@227bctxh" target="_blank" rel="noreferrer" className="bg-[#2D2D2D] p-6 text-white transition hover:bg-black md:p-7"><p className="text-[11px] font-bold tracking-[0.18em] text-white/55">FIRST CONVERSATION</p><h2 className="mt-3 serif text-2xl">覺得交易卡住？</h2><p className="mt-3 text-sm leading-7 text-white/75">可聊交易壓力、決策流程與 FACE／RATE 的使用方式。</p><p className="mt-3 text-xs leading-5 text-white/50">不提供個別股票買賣建議、進出場時點、目標價、持股比例或報酬預估。</p></a>
          </section>
        </div>
      )}

      {hasInsufficientScenarioData && (
        <div className="mx-auto max-w-4xl border border-[#C99562] bg-[#FFF5E8] px-6 py-5 text-left text-[#6A4529]" role="alert">
          <p className="text-sm font-bold tracking-[0.08em]">問卷回答缺少足夠資料，產出的結果可能失真</p>
          <p className="mt-2 text-sm leading-7">你有 {skippedScenarioCount}／{scenarioQuestionCount} 題交易情境選擇「不適用於我」。本頁仍依其餘回答換算，但建議只作初步參考，並在累積更多交易經驗後重新測驗。</p>
        </div>
      )}

      {!isSharedView && !daily && (
        <nav className="sticky top-0 z-30 -mx-4 border-y border-[#D1C6B8] bg-[#F7F2EA]/95 px-4 py-3 shadow-[0_10px_28px_rgba(70,55,44,0.08)] backdrop-blur sm:mx-0 sm:px-5" aria-label="結果章節導覽">
          <div className="hide-scrollbar flex snap-x gap-2 overflow-x-auto">
            {FACE_READING_CHAPTERS.slice(0, 6).map((chapter) => (
              <a key={chapter.id} href={`#${chapter.id}`} onClick={(event) => scrollToResultSection(event, chapter.id)} className="inline-flex min-h-11 shrink-0 snap-start items-center gap-2 border border-[#CFC2B3] bg-[#FFFEFC] px-3 text-xs font-medium text-[#4A4038] transition hover:border-[#8C635B] hover:text-[#8C635B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C635B]">
                <span className="font-mono text-[10px] text-[#A36F63]">{chapter.number}</span>
                {chapter.number === '01' ? '你的 FACE' : chapter.number === '02' ? '兩面鏡子' : chapter.number === '03' ? '交易天賦' : chapter.number === '04' ? '優勢盲點' : chapter.number === '05' ? '失控觸發' : '回看自己'}
              </a>
            ))}
            <a href="#result-next-steps" onClick={(event) => scrollToResultSection(event, 'result-next-steps')} className="inline-flex min-h-11 shrink-0 snap-start items-center border border-[#4A382D] bg-[#4A382D] px-4 text-xs font-bold text-white transition hover:bg-[#2D2D2D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C635B]">
              下一步 →
            </a>
          </div>
        </nav>
      )}

          {/* Use the latest editorial content and layout from the personality atlas. */}
          <ReadingLayerPrototype
            profileCode={code}
            showPrototypeControls={false}
            isUserType={!isSharedView}
            previewOnly={isSharedView && !user}
            onUnlock={onLoginRequest}
            onShareResult={() => setIsShareModalOpen(true)}
            onRetest={onRetest}
            onViewGallery={onGoToGallery}
            resultVisualization={{
              pairs: faceData,
              radarData,
              showCurrent: Boolean(daily),
            }}
          />

          {!isSharedView && onOpenPricing && onOpenCoach && (
            <section id="result-next-steps" className="mx-auto max-w-5xl scroll-mt-24 border border-stone-200 bg-[#FCFBF8] p-6 sm:p-8 md:p-10" aria-labelledby="result-next-steps-heading">
              <div className="max-w-2xl">
                <p className="text-xs font-bold tracking-[0.2em] text-[#8C635B]">NEXT STEPS · {profile.code}</p>
                <h2 id="result-next-steps-heading" className="mt-3 serif text-3xl leading-[1.5] text-[#2D2D2D] md:text-4xl">從看見自己，走到下一個適合你的動作</h2>
                <p className="mt-4 text-sm leading-7 text-[#70665D] md:text-base">不需要一次做完。你可以先從《交易生存指南》開始，把這份人格分析轉成面對市場時能使用的原則；其他內容可按需要慢慢探索。</p>
              </div>

              <div className="mt-8 grid gap-px overflow-hidden border border-[#D1D1C7] bg-[#D1D1C7] md:grid-cols-2">
                <article className="bg-[#F7F4EF] p-6 md:p-7">
                  <PlayCircle size={24} strokeWidth={1.5} className="text-[#8C635B]" aria-hidden="true" />
                  <p className="mt-6 text-[11px] font-bold tracking-[0.18em] text-[#8C635B]">FOR {profile.name.toUpperCase()} · VIDEO</p>
                  <h3 className="mt-3 serif text-2xl text-[#2D2D2D]">你的交易人格影片</h3>
                  <p className="mt-3 text-sm leading-7 text-[#70665D]">針對你的優勢、壓力反應與常見盲點的短片解讀，正在製作中。</p>
                  <span className="mt-6 inline-flex border border-[#B9AA9D] px-3 py-2 text-xs font-bold tracking-[0.08em] text-[#8C7E6D]">即將推出</span>
                </article>

                <article className="bg-white p-6 md:p-7">
                  <FileText size={24} strokeWidth={1.5} className="text-[#8C635B]" aria-hidden="true" />
                  <p className="mt-6 text-[11px] font-bold tracking-[0.18em] text-[#8C635B]">FOR {profile.name.toUpperCase()} · READING</p>
                  <h3 className="mt-3 serif text-2xl text-[#2D2D2D]">最適合你的延伸文章</h3>
                  <p className="mt-3 text-sm leading-7 text-[#70665D]">依人格整理的專屬閱讀路徑正在編輯；完成後，會從你的結果直接帶你進入最相關的主題。</p>
                  <span className="mt-6 inline-flex border border-[#B9AA9D] px-3 py-2 text-xs font-bold tracking-[0.08em] text-[#8C7E6D]">即將推出</span>
                </article>

                <button type="button" onClick={onOpenPricing} className="group bg-white p-6 text-left transition hover:bg-[#F7F4EF] md:p-7">
                  <Compass size={24} strokeWidth={1.5} className="text-[#8C635B]" aria-hidden="true" />
                  <p className="mt-6 text-[11px] font-bold tracking-[0.18em] text-[#8C635B]">TRADING SURVIVAL GUIDE</p>
                  <h3 className="mt-3 serif text-2xl text-[#2D2D2D]">把觀察整理成可持續的方法</h3>
                  <p className="mt-3 text-sm leading-7 text-[#70665D]">從生存、計畫到覺察，先用一套通用框架，替每一次決定留下一個可以回看的依據。</p>
                  <span className="mt-6 inline-flex text-sm font-bold text-[#2D2D2D] transition group-hover:text-[#8C635B]">查看交易生存指南 →</span>
                </button>

                <button type="button" onClick={onOpenCoach} className="group bg-[#2D2D2D] p-6 text-left text-white transition hover:bg-[#3A302B] md:p-7">
                  <MessageCircle size={24} strokeWidth={1.5} className="text-[#D9C7A9]" aria-hidden="true" />
                  <p className="mt-6 text-[11px] font-bold tracking-[0.18em] text-white/55">1V1 FIRST CONVERSATION</p>
                  <h3 className="mt-3 serif text-2xl">想把困擾說得更清楚？</h3>
                  <p className="mt-3 text-sm leading-7 text-white/75">可聊交易壓力、決策流程與 FACE 的使用方式；不提供個別標的、買賣時點或報酬預估。</p>
                  <span className="mt-6 inline-flex text-sm font-bold text-white transition group-hover:text-[#D9C7A9]">了解 1V1 初談 →</span>
                </button>
              </div>
            </section>
          )}

          {false && <>
          {/* 4. 人格全貌 (Portrait) */}
          <div className="space-y-8 max-w-3xl mx-auto pt-8 md:pt-12">
             <span className="text-[10px] md:text-xs font-black text-[#8C7E6D] uppercase tracking-[0.6em] block">{t.dashboard.portrait}</span>
             <p className="text-lg md:text-2xl leading-[2.2] text-[#2D2D2D] serif italic tracking-wide px-2 md:px-0">{profile.portrait}</p>
          </div>

          {/* 5. 核心心理機制 (Psychology) */}
          <div className="bg-[#F5F5F0] py-16 md:py-24 px-6 md:px-24 border-y border-[#D1D1C7]/40 shadow-inner max-w-3xl mx-auto space-y-8 my-16">
             <p className="text-[10px] md:text-xs font-black text-[#8C7E6D] uppercase tracking-[0.5em] mb-4">{t.dashboard.psychology}</p>
             <p className="text-xl md:text-3xl leading-[2] text-[#2D2D2D] font-bold serif tracking-wide">{profile.psychology.mechanism}</p>
             <p className="text-base md:text-xl leading-[1.9] text-[#8C7E6D] serif italic mt-10 border-t border-[#D1D1C7]/30 pt-8 tracking-wide">“{profile.psychology.scene}”</p>
          </div>

          {/* 6. 投資盲區 (Blind Spots) */}
          <div className="space-y-12 md:space-y-16 pt-8">
            <h4 className="text-xs md:text-sm font-black text-[#8C635B] uppercase tracking-[0.8em] flex flex-col items-center gap-6">
              {t.dashboard.blindSpots}
              <span className="w-16 h-[1px] bg-[#8C635B]/50"></span>
            </h4>
            <div className="space-y-12 md:space-y-16 max-w-3xl mx-auto">
              {profile.blindSpots.map((bs, i) => (
                <div key={i} className="space-y-6 md:space-y-8 bg-white border border-[#D1D1C7]/30 py-12 md:py-16 px-6 md:px-12 shadow-sm">
                  <p className="text-xl md:text-2xl font-black text-[#2D2D2D] tracking-widest">【{bs.title}】</p>
                  <p className="text-base md:text-xl leading-[2] text-[#555] serif italic tracking-wide">{bs.description}</p>
                  <p className="text-sm md:text-lg leading-relaxed text-[#8C635B] font-bold border-t border-[#D1D1C7]/20 pt-6 mt-4 max-w-lg mx-auto">{bs.behavior}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 7. 錦囊 (Kit) */}
          <div className="space-y-12 pt-12">
            <h4 className="text-xs md:text-sm font-black text-[#8C635B] uppercase tracking-[1em] flex flex-col items-center gap-6 mb-8">
              {t.dashboard.kit}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 max-w-4xl mx-auto">
              {Object.entries(profile.pouches).map(([key, value], i) => {
                const icons = ['💊', '🛡️', '✨'];
                const labels = t.dashboard.pouchLabels;
                return (
                  <div key={key} className="bg-[#FBFBFA] border border-[#D1D1C7]/40 py-12 px-6 space-y-6 shadow-sm flex flex-col items-center text-center">
                    <span className="text-4xl md:text-5xl block opacity-90">{icons[i]}</span>
                    <p className="text-[10px] md:text-xs font-black text-[#8C7E6D] uppercase tracking-widest border-b border-[#D1D1C7]/50 pb-3">{labels[i]}</p>
                    <p className="text-lg md:text-xl font-bold text-[#2D2D2D] serif leading-[1.8] tracking-wide pt-2">{value}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 8. 靈魂處方箋 (Blessing) */}
          <div className="bg-[#2D2D2D] text-white py-16 px-6 md:p-24 text-center space-y-10 rounded-sm mt-24 relative overflow-hidden w-full shadow-2xl">
            <div className="absolute top-0 left-0 w-full h-2 bg-[#8C635B]"></div>
            <p className="text-[10px] md:text-xs uppercase tracking-[1em] opacity-40 font-black">{t.dashboard.blessing}</p>
            <p className="text-2xl md:text-4xl serif italic font-extralight leading-[2.1] tracking-wide">「{profile.antidote}」</p>
          </div>

          </>}

      {/* 動態分析報告 (每日解憂) */}
      {daily && report && (
        <div className="bg-white border border-[#D1D1C7] rounded-sm shadow-2xl overflow-hidden animate-fade-in flex flex-col items-center mt-20 mb-32">
          <div className="bg-[#2D2D2D] text-white py-6 w-full text-[10px] md:text-xs tracking-[0.6em] font-bold uppercase text-center">{t.dashboard.offsetInsight}</div>
          
          {/* ✅ 修正此區塊的手機端 Padding，確保不憋屈 */}
          <div className="p-6 md:p-24 space-y-16 md:space-y-20 text-center w-full">
            <section className="space-y-8">
              <h4 className="text-[10px] md:text-sm font-black text-[#2D2D2D] uppercase tracking-[0.6em]">1. 今日偏移畫像</h4>
              <p className="text-lg md:text-3xl text-[#2D2D2D] font-bold leading-[2] serif italic bg-[#FBFBFA] py-12 md:py-20 px-6 md:px-10 rounded-sm shadow-inner border border-[#8C635B]/10 max-w-3xl mx-auto">「{report.soulPortrait.description}」</p>
            </section>
            
            <section className="space-y-10">
              <h4 className="text-[10px] md:text-sm font-black text-[#2D2D2D] uppercase tracking-[0.6em]">2. 內心張力安撫</h4>
              <div className="space-y-8 md:space-y-10 max-w-2xl mx-auto">
                <div className="bg-[#F5F5F0] py-12 md:py-20 px-6 md:px-10 rounded-sm border-y border-[#A64D4D]/15">
                  <p className="text-lg md:text-2xl leading-[2] text-[#2D2D2D] font-bold serif italic px-2 md:px-6">{report.innerPain}</p>
                </div>
                <div className="bg-[#8C635B] py-10 md:py-12 px-6 md:px-10 rounded-sm text-white shadow-2xl">
                  <p className="text-[10px] md:text-xs font-black uppercase tracking-[0.4em] mb-4 opacity-80">Emergency Warning</p>
                  <p className="text-xl md:text-3xl font-black italic leading-tight tracking-wider">「{report.blindSpot}」</p>
                </div>
              </div>
            </section>

            <section className="space-y-10">
              <h4 className="text-[10px] md:text-sm font-black text-[#2D2D2D] uppercase tracking-[0.3em]">3. 下一步建議</h4>
              <div className="bg-[#FBFBFA] py-12 md:py-20 px-6 md:px-10 border border-[#D1D1C7]/40 flex flex-col items-center gap-6 rounded-sm max-w-2xl mx-auto shadow-sm">
                <span className="text-4xl md:text-5xl">🧘</span>
                <p className="text-xl md:text-3xl text-[#2D2D2D] font-black leading-[2] serif italic px-2 md:px-8">{report.zenSolution}</p>
              </div>
            </section>

            <div className="space-y-12 md:space-y-16">
               <h4 className="text-[10px] md:text-sm font-black text-[#8C635B] uppercase tracking-[0.3em]">4. 風險提醒與下一步</h4>
               <div className="grid grid-cols-1 gap-8 md:gap-10 max-w-2xl mx-auto">
                  <div className="bg-white border-y border-[#D1D1C7]/60 py-12 md:py-20 px-6 md:px-10 space-y-6 shadow-sm">
                    <span className="text-4xl md:text-5xl block opacity-80">🛡️</span>
                    <p className="text-[10px] md:text-xs font-black text-[#8C7E6D] uppercase tracking-[0.3em]">今天的風險提醒</p>
                    <p className="text-lg md:text-2xl font-bold text-[#2D2D2D] serif italic leading-[2] px-2 md:px-8">{report.antiHangover.lifesaver}</p>
                  </div>
                  <div className="bg-[#2D2D2D] py-16 md:py-20 px-6 md:px-10 rounded-sm text-white text-center space-y-8 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-2 bg-[#8C635B]"></div>
                    <p className="text-[10px] md:text-xs uppercase tracking-[0.3em] opacity-40 font-black">TODAY'S REMINDER</p>
                    <p className="text-xl md:text-4xl serif italic font-extralight leading-[2] tracking-widest">「{report.antiHangover.blessing}」</p>
                  </div>
               </div>
            </div>

            {onSave && (
               <div className="pt-12 md:pt-16">
                 <button onClick={() => onSave(report, new Date().toLocaleDateString('zh-TW'))} className="w-full max-w-lg py-6 md:py-8 bg-[#8C635B] text-white text-sm md:text-base tracking-[1em] md:tracking-[1.2em] uppercase font-black shadow-2xl hover:bg-[#7D5A50] transition-all rounded-none active:scale-[0.98]">{t.common.archive}</button>
               </div>
            )}
          </div>
        </div>
      )}

      {!isSharedView && !daily && (
        <NpcQuestionSection faceCode={code} initialEmail={user?.email} />
      )}

      {!isSharedView && !daily && onOpenPricing && (
        <div className={`fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition duration-300 sm:hidden ${showMobileGuideCta ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'}`}>
          <div className="mx-auto flex max-w-md items-center gap-3 border border-[#CFC2B3] bg-[#FFFEFC]/95 p-2 shadow-[0_-10px_30px_rgba(45,45,45,0.16)] backdrop-blur">
            <div className="min-w-0 flex-1 pl-2">
              <p className="text-[10px] font-bold tracking-[0.16em] text-[#8C635B]">你的下一步</p>
              <p className="truncate text-sm font-medium text-[#2D2D2D]">把人格觀察變成交易原則</p>
            </div>
            <button type="button" onClick={onOpenPricing} className="min-h-12 shrink-0 bg-[#4A382D] px-4 text-sm font-bold text-white transition active:bg-[#2D2D2D]">
              生存指南 →
            </button>
          </div>
        </div>
      )}

      {isShareModalOpen && (
        <ShareModal 
          dna={dna} 
          profile={profile} 
          onClose={() => setIsShareModalOpen(false)} 
        />
      )}
    </div>
  );
};
