import React, { useEffect, useRef, useState } from 'react';
import {
  FACE_BASELINE_V2_QUESTION_COUNT,
  FACE_BASELINE_V2_QUESTIONS,
  FACE_BASELINE_V2_VERSION,
  FACE_V2_AGREEMENT_SCALE,
} from '../data/faceQuestionsV2';
import { FACE_SCENARIO_VISUALS } from '../data/faceScenarioVisuals';
import { FaceScenarioVisual } from './FaceScenarioVisual';
import {
  completeFaceAssessmentRun,
  startAssessmentRun,
} from '../services/assessmentPersistence';
import { getSupabaseClient } from '../lib/supabase';
import { saveBrowserAssessment, markPendingAssessmentOwner } from '../services/localAssessmentResult';
import { trackFunnelEvent } from '../services/funnelAnalytics';
import {
  clearLocalAssessmentProgress,
  getLocalAssessmentProgress,
  saveLocalAssessmentProgress,
} from '../services/localAssessmentProgress';
import type {
  AssessmentAnswer,
  FaceAssessmentMeta,
  FaceDimension,
  FaceScores,
  FaceTrait,
} from '../types';

type FaceResponse = AssessmentAnswer['selected_option'];
type AgreementResponse = Extract<FaceResponse, 'very_agree' | 'somewhat_agree' | 'neutral' | 'somewhat_disagree' | 'very_disagree'>;
type BipolarResponse = Extract<FaceResponse, 'very_a' | 'somewhat_a' | 'balanced' | 'somewhat_b' | 'very_b'>;

const TYPE_LABELS = {
  scenario: '情境量尺',
  image: '圖像題',
  intuition: '直覺題',
  agreement: '同意程度',
} as const;

const AGREEMENT_SCORES: Record<AgreementResponse, number> = {
  very_agree: 10,
  somewhat_agree: 7,
  neutral: 5,
  somewhat_disagree: 3,
  very_disagree: 0,
};

const AGREEMENT_RESPONSES: Array<{ id: AgreementResponse; label: string }> = [
  { id: 'very_agree', label: FACE_V2_AGREEMENT_SCALE[0] },
  { id: 'somewhat_agree', label: FACE_V2_AGREEMENT_SCALE[1] },
  { id: 'neutral', label: FACE_V2_AGREEMENT_SCALE[2] },
  { id: 'somewhat_disagree', label: FACE_V2_AGREEMENT_SCALE[3] },
  { id: 'very_disagree', label: FACE_V2_AGREEMENT_SCALE[4] },
];

const BIPOLAR_SCORES: Record<BipolarResponse, number> = {
  very_a: 10,
  somewhat_a: 7,
  balanced: 5,
  somewhat_b: 3,
  very_b: 0,
};

const BIPOLAR_RESPONSES: Array<{ id: BipolarResponse; label: string }> = [
  { id: 'very_a', label: '非常接近 A' },
  { id: 'somewhat_a', label: '比較接近 A' },
  { id: 'balanced', label: '兩者都會\n看情況' },
  { id: 'somewhat_b', label: '比較接近 B' },
  { id: 'very_b', label: '非常接近 B' },
];

const SCALE_COLORS = [
  'border-[#8C635B] bg-[#8C635B] text-white shadow-md',
  'border-[#C8A99E] bg-[#F4E8E3] text-[#6D4F47]',
  'border-[#D1D1C7] bg-white text-[#5D5D56]',
  'border-[#BFC8CC] bg-[#E9EFF0] text-[#47575D]',
  'border-[#56616A] bg-[#56616A] text-white shadow-md',
] as const;

const ANSWER_BUTTON = 'flex min-h-14 min-w-0 touch-manipulation items-center justify-center rounded-md border py-2 text-center font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#51443D] aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-[#51443D] disabled:cursor-wait disabled:opacity-60';
const ANSWER_LINK = 'min-h-11 touch-manipulation rounded px-1.5 text-xs text-[#66564D] underline-offset-4 hover:underline aria-pressed:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#51443D]';
const BINARY_COLORS = {
  a: 'border-[#D8B4AA] bg-[#F8E8E4] text-[#733E37] hover:bg-[#F1D7D0] active:bg-[#ECC9BF]',
  b: 'border-[#B6C8D0] bg-[#E8EFF2] text-[#365465] hover:bg-[#DCE8ED] active:bg-[#CDDFE7]',
} as const;

const mobileQuestionImage = (filename: string, width: 480 | 800) =>
  `/images/questions/v2/mobile/${width}/face-mobile-${filename}`;

const DIMENSION_TRAITS: Record<FaceDimension, [FaceTrait, FaceTrait]> = {
  FOCUS: ['A', 'P'],
  ANALYSIS: ['R', 'I'],
  CYCLE: ['L', 'T'],
  EXPOSURE: ['C', 'D'],
};

const emptyScores = (): FaceScores => ({ A: 0, P: 0, R: 0, I: 0, L: 0, T: 0, C: 0, D: 0 });
const emptyDimensionCounts = (): Record<FaceDimension, number> => ({
  FOCUS: 0,
  ANALYSIS: 0,
  CYCLE: 0,
  EXPOSURE: 0,
});
const LOCAL_PENDING_ASSESSMENT_KEY = 'face_pending_assessment_v3';
const CLOUD_SAVE_TIMEOUT_MS = 12_000;

const waitForCloudSave = async (save: Promise<unknown>): Promise<void> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      save,
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('Assessment cloud save timed out.')), CLOUD_SAVE_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};

const cacheCompletedAssessment = (
  answers: Record<string, FaceResponse>,
  scores: FaceScores,
): boolean => {
  try {
    localStorage.setItem(LOCAL_PENDING_ASSESSMENT_KEY, JSON.stringify({
      assessmentVersion: FACE_BASELINE_V2_VERSION,
      answers,
      scores,
      savedAt: new Date().toISOString(),
      submissionId: crypto.randomUUID(),
    }));
    return true;
  } catch (error) {
    // The result is still passed back to App below. This only affects the
    // browser backup when storage is unavailable or full.
    console.warn('Unable to cache FACE assessment locally', error);
    return false;
  }
};

const addScore = (scores: FaceScores, trait: FaceTrait, amount: number) => {
  scores[trait] += amount;
};

const calculateScores = (answers: Record<string, FaceResponse>): { scores: FaceScores; scoreValues: Record<string, number> } => {
  const scores = emptyScores();
  const scoreValues: Record<string, number> = {};
  const answeredCountByDimension = emptyDimensionCounts();
  const skippedQuestionIds: string[] = [];

  FACE_BASELINE_V2_QUESTIONS.forEach((question) => {
    const response = answers[question.id];
    if (!response) return;

    if (response === 'not_applicable') {
      scoreValues[question.id] = 0;
      skippedQuestionIds.push(question.id);
      return;
    }

    answeredCountByDimension[question.dimension] += 1;

    if (question.type === 'agreement') {
      const agreeScore = AGREEMENT_SCORES[response as AgreementResponse];
      const disagreeScore = 10 - agreeScore;
      addScore(scores, question.agreement!.agreeTrait, agreeScore);
      addScore(scores, question.agreement!.disagreeTrait, disagreeScore);
      scoreValues[question.id] = agreeScore;
      return;
    }

    if (question.responseMode === 'bipolar') {
      const aScore = BIPOLAR_SCORES[response as BipolarResponse];
      const bScore = 10 - aScore;
      addScore(scores, question.options![0].trait, aScore);
      addScore(scores, question.options![1].trait, bScore);
      scoreValues[question.id] = aScore;
      return;
    }

    const option = question.options!.find((item) => (item.id === 'a' ? 'A' : 'B') === response);
    if (!option) return;
    addScore(scores, option.trait, 10);
    scoreValues[question.id] = 10;
  });

  const scenarioConsistencyBonuses: NonNullable<FaceAssessmentMeta['scenarioConsistencyBonuses']> = [];
  const scenarioGroups = [...new Set(FACE_BASELINE_V2_QUESTIONS.flatMap((question) => question.scenarioGroup ? [question.scenarioGroup] : []))];
  scenarioGroups.forEach((group) => {
    const groupQuestions = FACE_BASELINE_V2_QUESTIONS.filter((question) => question.scenarioGroup === group);
    const responses = groupQuestions.map((question) => answers[question.id]);
    const usable = responses.every((response) => response && response !== 'balanced' && response !== 'not_applicable');
    const sides = responses.map((response) => response === 'very_a' || response === 'somewhat_a' ? 'a' : 'b');
    if (!usable || !sides.every((side) => side === sides[0])) return;
    const trait = sides[0] === 'a' ? groupQuestions[0].options![0].trait : groupQuestions[0].options![1].trait;
    addScore(scores, trait, 2);
    scenarioConsistencyBonuses.push({ group, title: groupQuestions[0].scenarioGroupTitle ?? group, trait, points: 2 });
  });

  Object.values(DIMENSION_TRAITS).forEach(([firstTrait, secondTrait]) => {
    const rawTotal = scores[firstTrait] + scores[secondTrait];
    const firstScore = rawTotal === 0 ? 50 : Math.round((scores[firstTrait] / rawTotal) * 100);
    scores[firstTrait] = firstScore;
    scores[secondTrait] = 100 - firstScore;
  });

  const confidenceByDimension = Object.fromEntries(
    Object.entries(answeredCountByDimension).map(([dimension, count]) => [
      dimension,
      (() => {
        const expectedCount = FACE_BASELINE_V2_QUESTIONS.filter((question) => question.dimension === dimension).length;
        if (count === expectedCount) return 'high';
        if (count >= Math.max(1, expectedCount - 1)) return 'medium';
        return 'low';
      })(),
    ]),
  ) as FaceAssessmentMeta['confidenceByDimension'];
  const scenarioQuestionCount = FACE_BASELINE_V2_QUESTIONS.filter((question) => question.allowNotApplicable).length;
  const notApplicableRate = scenarioQuestionCount === 0 ? 0 : skippedQuestionIds.length / scenarioQuestionCount;

  scores.assessmentMeta = {
    assessmentVersion: FACE_BASELINE_V2_VERSION,
    answeredCountByDimension,
    skippedQuestionIds,
    scenarioQuestionCount,
    notApplicableRate,
    hasInsufficientData: notApplicableRate > 0.5,
    scenarioConsistencyBonuses,
    confidenceByDimension,
  };

  return { scores, scoreValues };
};

interface FaceAssessmentProps {
  onComplete: (scores: FaceScores, saveStatus: 'cloud' | 'browser' | 'memory') => void;
  ownerId?: string;
}

interface ImagePreview {
  side: string;
  label: string;
  src: string;
}

export const FaceAssessment: React.FC<FaceAssessmentProps> = ({ onComplete, ownerId }) => {
  const [initialProgress] = useState(getLocalAssessmentProgress);
  const [step, setStep] = useState(initialProgress?.step ?? 0);
  const [answers, setAnswers] = useState<Record<string, FaceResponse>>(initialProgress?.answers ?? {});
  const [showResumeNotice, setShowResumeNotice] = useState(() => Boolean(
    initialProgress && (initialProgress.step > 0 || Object.keys(initialProgress.answers).length > 0),
  ));
  const [isSaving, setIsSaving] = useState(false);
  const [imagePreview, setImagePreview] = useState<ImagePreview | null>(null);
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const clientRunIdRef = useRef<string | null>(null);
  const runIdRef = useRef<string | null>(null);
  const runPromiseRef = useRef<Promise<string> | null>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);
  const questionContentRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const answerDockRef = useRef<HTMLDivElement>(null);
  const imageDialogRef = useRef<HTMLDialogElement>(null);
  const previousStepRef = useRef<number | null>(null);
  const trackedAnswers = useRef(new Set(Object.keys(initialProgress?.answers ?? {})));
  const finishingRef = useRef(false);
  const question = FACE_BASELINE_V2_QUESTIONS[step];

  useEffect(() => {
    if (previousStepRef.current === step) return;
    const stepChanged = previousStepRef.current !== null;
    const frame = window.requestAnimationFrame(() => {
      previousStepRef.current = step;
      if (stepChanged) questionHeadingRef.current?.focus({ preventScroll: true });
      const content = questionContentRef.current;
      const dock = answerDockRef.current;
      if (!content || !dock) return;
      const { top, bottom } = content.getBoundingClientRect();
      const progressBottom = progressRef.current?.getBoundingClientRect().bottom ?? 0;
      if (top < progressBottom + 4 || bottom > dock.getBoundingClientRect().top - 12) {
        content.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [step]);

  const getOrStartRun = (): Promise<string> => {
    if (runIdRef.current) return Promise.resolve(runIdRef.current);

    if (!runPromiseRef.current) {
      clientRunIdRef.current ??= crypto.randomUUID();
      runPromiseRef.current = startAssessmentRun(
        clientRunIdRef.current,
        FACE_BASELINE_V2_VERSION,
        FACE_BASELINE_V2_QUESTION_COUNT,
      )
        .then((runId) => {
          runIdRef.current = runId;
          return runId;
        })
        .catch((error) => {
          runPromiseRef.current = null;
          throw error;
        });
    }

    return runPromiseRef.current;
  };

  const finish = async (completedAnswers: Record<string, FaceResponse>) => {
    setIsSaving(true);
    const { scores, scoreValues } = calculateScores(completedAnswers);

    // Keep an anonymous browser copy before attempting the cloud write.
    // App also saves the final result card into its persisted local state.
    const cachedInBrowser = cacheCompletedAssessment(completedAnswers, scores);
    const snapshotSaved = saveBrowserAssessment(scores, ownerId ?? null);
    if (ownerId) markPendingAssessmentOwner(ownerId);
    clearLocalAssessmentProgress();
    trackFunnelEvent('quiz_complete', { once: false });

    try {
      await waitForCloudSave((async () => {
        const runId = await getOrStartRun();
        await completeFaceAssessmentRun(runId, FACE_BASELINE_V2_QUESTIONS, completedAnswers, scores, scoreValues);
      })());
      void getSupabaseClient().auth.getSession()
        .then(({ data: { session } }) => {
          if (session?.user && !session.user.is_anonymous) localStorage.removeItem(LOCAL_PENDING_ASSESSMENT_KEY);
        })
        .catch((error) => console.warn('Unable to check the current session after saving the assessment', error));
      onComplete(scores, 'cloud');
    } catch (error) {
      console.error('Failed to persist FACE 24q assessment', error);

      // Do not make an anonymous visitor lose a completed result because a
      // cloud write is unavailable. The browser copy remains available until
      // a future signed-in account can merge it.
      onComplete(scores, cachedInBrowser || snapshotSaved ? 'browser' : 'memory');
      return;
    } finally {
      setIsSaving(false);
    }
  };

  const choose = (response: FaceResponse) => {
    if (isSaving || finishingRef.current) return;

    setShowResumeNotice(false);
    const updated = { ...answers, [question.id]: response };
    setAnswers(updated);
    if (!trackedAnswers.current.has(question.id)) {
      if (trackedAnswers.current.size === 0) trackFunnelEvent('quiz_start', { once: false });
      trackedAnswers.current.add(question.id);
      trackFunnelEvent('quiz_question_progress', { step: step + 1, once: false });
    }
    if (!runIdRef.current && !runPromiseRef.current) void getOrStartRun().catch(() => undefined);

    if (step === FACE_BASELINE_V2_QUESTIONS.length - 1) {
      finishingRef.current = true;
      void finish(updated);
      return;
    }

    const nextStep = step + 1;
    saveLocalAssessmentProgress({ step: nextStep, answers: updated });
    setStep(nextStep);
  };

  const goBack = () => {
    const previousStep = Math.max(0, step - 1);
    saveLocalAssessmentProgress({ step: previousStep, answers });
    setStep(previousStep);
  };

  const restartAssessment = () => {
    if (!window.confirm('確定要清除這台裝置上的測驗進度，從第 1 題重新開始嗎？')) return;
    clearLocalAssessmentProgress();
    setAnswers({});
    setStep(0);
    setShowResumeNotice(false);
    trackedAnswers.current.clear();
    finishingRef.current = false;
    clientRunIdRef.current = null;
    runIdRef.current = null;
    runPromiseRef.current = null;
  };

  const scale = question.responseMode === 'bipolar' ? BIPOLAR_RESPONSES
    : question.responseMode === 'agreement' ? AGREEMENT_RESPONSES : null;
  const { images } = question;
  const illustrations = !question.compositeImage && images && question.options?.map(({ id, label }, index) => {
    const { assetKey, src } = images[index];
    const mobileFilename = src?.match(/\/original-split\/face-original-(\d{2}-[ab]\.webp)$/)?.[1];
    return { assetKey, src, id, label, mobileFilename };
  });
  const scenarioVisual = FACE_SCENARIO_VISUALS[question.id];
  const prompt = (
    <h2
      ref={questionHeadingRef}
      id="assessment-question"
      tabIndex={-1}
      aria-describedby={scenarioVisual ? 'assessment-question-position assessment-scenario-context assessment-scenario-summary' : 'assessment-question-position'}
      className="face-assessment-question text-lg leading-[1.5] text-[#2D2D2D] focus:outline-none sm:text-xl"
    >
      {scenarioVisual?.question ?? question.prompt}
    </h2>
  );

  return (
    <div className="face-assessment mx-auto max-w-xl">
      <h1 className="serif text-center text-xl tracking-wide text-[#2D2D2D]">FACE 交易人格測驗</h1>
      {step === 0 && <p className="mt-1 text-center text-xs leading-5 text-[#625A53]">約 5 分鐘・免費・免登入看結果</p>}
      <div ref={progressRef} className="face-assessment-progress py-2.5">
        <div className="flex justify-between text-xs leading-5 text-[#66564D]">
          <span>{TYPE_LABELS[question.type]}</span>
          <span id="assessment-question-position">第 {step + 1} 題 / {FACE_BASELINE_V2_QUESTION_COUNT}</span>
        </div>
        <div
          className="mt-1 h-1 overflow-hidden rounded-full bg-[#DED7CE]"
          role="progressbar"
          aria-label="測驗進度"
          aria-valuemin={0}
          aria-valuemax={FACE_BASELINE_V2_QUESTION_COUNT}
          aria-valuenow={step + 1}
        >
          <div className="h-full rounded-full bg-[#8C635B] motion-safe:transition-[width]" style={{ width: `${((step + 1) / FACE_BASELINE_V2_QUESTION_COUNT) * 100}%` }} />
        </div>
      </div>
      {showResumeNotice && (
        <div className="mb-2 flex flex-col gap-2 rounded-lg border border-[#CDBDB0] bg-[#F7F1EC] px-3 py-2 text-left sm:flex-row sm:items-center sm:justify-between" role="status" aria-live="polite">
          <p className="text-sm leading-6 text-[#5F574F]">
            已從這台裝置的第 {step + 1} 題接續，上次作答會保留。完成測驗後，這份暫存進度會自動清除。
          </p>
          <button type="button" onClick={restartAssessment} className="min-h-11 shrink-0 border-b border-[#8C635B] px-1 text-sm font-medium text-[#7A5148] transition hover:text-[#2D2D2D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C635B]">
            重新開始
          </button>
        </div>
      )}

      <div ref={questionContentRef} className="face-assessment-step space-y-3 rounded-2xl border border-[#E4DBD0] bg-[#FFFDF9] p-2.5 sm:p-4">
        {question.scenarioGroup && (
          <div className="flex items-center justify-between gap-2 border-b border-[#E4DBD0] pb-1.5 text-xs font-medium leading-5 text-[#79574C]">
            <span>{question.scenarioGroupTitle}</span>
            <span className="shrink-0">情境進展 {question.scenarioStage} / 2</span>
          </div>
        )}
        {scenarioVisual && (
          <>
            <div id="assessment-scenario-context" className="space-y-1 text-base leading-6 text-[#3C332D]">
              {scenarioVisual.context.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </div>
            <FaceScenarioVisual visual={scenarioVisual} />
          </>
        )}
        {prompt}

        {question.type === 'image' && question.compositeImage && question.options && (
          <div className="overflow-hidden border border-[#D1D1C7]/70 bg-white shadow-sm">
            <img src={question.compositeImage.src} alt={question.compositeImage.alt} className="block h-auto w-full" />
          </div>
        )}

        {illustrations && (
          <div key={question.id} className="face-assessment-illustrations mx-auto max-w-lg">
            <div className="grid grid-cols-2 gap-2">
              {illustrations.map(({ assetKey, src, id, label, mobileFilename }) => {
                const side = id.toUpperCase();
                return (
                  <figure key={assetKey} className={`min-w-0 rounded-lg border bg-white p-2 ${id === 'a' ? 'border-[#D9C9C4]' : 'border-[#CBD5DB]'}`}>
                    {src && (
                      <button
                        type="button"
                        aria-label={`放大 ${side} 圖片`}
                        aria-haspopup="dialog"
                        className="block min-h-11 w-full rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#51443D]"
                        onClick={(event) => {
                          event.currentTarget.focus({ preventScroll: true });
                          setImagePreview({ side, label, src: mobileFilename ? mobileQuestionImage(mobileFilename, 800) : src });
                          setIsImageZoomed(false);
                          imageDialogRef.current?.showModal();
                        }}
                      >
                        <span aria-hidden="true" className="mb-1 flex items-center justify-between gap-1 text-sm text-[#66564D]">
                          <span className={`grid size-6 place-items-center rounded-full text-sm font-medium text-white ${id === 'a' ? 'bg-[#8C433D]' : 'bg-[#355C74]'}`}>{side}</span>
                          <span className="underline underline-offset-2">放大</span>
                        </span>
                        <img
                          src={mobileFilename ? mobileQuestionImage(mobileFilename, 480) : src}
                          srcSet={mobileFilename ? `${mobileQuestionImage(mobileFilename, 480)} 480w, ${mobileQuestionImage(mobileFilename, 800)} 800w` : undefined}
                          sizes={mobileFilename ? '(max-height: 480px) and (orientation: landscape) calc((clamp(208px, 100svh - 128px, 512px) - 44px) / 2), (max-width: 543px) calc((100vw - 60px) / 2), 234px' : undefined}
                          width={480}
                          height={480}
                          alt=""
                          className="block aspect-square w-full rounded object-contain"
                        />
                      </button>
                    )}
                    <figcaption className="mt-1 text-base leading-5"><span className="sr-only">{side}：</span>{label}</figcaption>
                  </figure>
                );
              })}
            </div>
          </div>
        )}

        {question.responseMode === 'bipolar' && question.options && (
          <div className="grid gap-1.5 sm:grid-cols-2">
            {question.options.map(({ id, label }) => (
              <div key={id} className={`grid grid-cols-[1rem_minmax(0,1fr)] items-baseline gap-1.5 rounded-md border px-2.5 py-1.5 ${id === 'a' ? 'border-[#E7C0BA] bg-[#FCF2F0]' : 'border-[#BFCCD3] bg-[#F0F5F7]'}`}>
                <p className={`text-xs font-medium ${id === 'a' ? 'text-[#733E37]' : 'text-[#365465]'}`}><span className="sr-only">做法 </span>{id.toUpperCase()}</p>
                <p className="text-base leading-[1.45] text-[#2D2D2D]">{label}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div ref={answerDockRef} className="face-assessment-dock rounded-xl border border-[#D8CEC3] bg-[#FBFAF7] px-2 pt-2 shadow-[0_8px_26px_rgba(56,43,31,0.15)]">
        <div key={question.id} role="group" aria-labelledby="assessment-question" className={`grid gap-1 sm:gap-1.5 ${scale ? 'grid-cols-5' : 'grid-cols-2'}`}>
          {scale ? scale.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => choose(item.id)}
              disabled={isSaving}
              aria-pressed={answers[question.id] === item.id}
              aria-label={item.label.replace('\n', ' ')}
              className={`${ANSWER_BUTTON} whitespace-pre-line px-px text-xs leading-4 hover:brightness-95 active:brightness-90 sm:text-sm/4 ${SCALE_COLORS[index]}`}
            >
              {item.label.replace(/ ([AB])$/, '\n$1')}
            </button>
          )) : question.options?.map((item, index) => {
            const side = item.id === 'a' ? 'A' : 'B';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => choose(side)}
                disabled={isSaving}
                aria-pressed={answers[question.id] === side}
                aria-label={`${side}：${item.label}`}
                className={`${ANSWER_BUTTON} gap-2 px-2 text-sm leading-5 ${BINARY_COLORS[item.id]}`}
              >
                <span aria-hidden="true" className="font-bold">{side}</span>
                <span>{images?.[index].shortLabel ?? item.label}</span>
              </button>
            );
          })}
        </div>
        <div className="flex min-h-11 items-center justify-between gap-1 px-0.5">
          {isSaving ? (
            <p className="w-full text-center text-xs text-[#66564D]" role="status">正在保存你的測驗結果…</p>
          ) : (
            <>
              <button type="button" onClick={goBack} disabled={step === 0} className={`${ANSWER_LINK} disabled:opacity-40 disabled:no-underline`}>
                回上一題
              </button>
              {question.allowNotApplicable && (
                <button type="button" onClick={() => choose('not_applicable')} aria-pressed={answers[question.id] === 'not_applicable'} className={ANSWER_LINK}>
                  這個情境不適用於我
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <dialog
        ref={imageDialogRef}
        aria-labelledby="face-image-preview-title"
        onClose={() => setImagePreview(null)}
        className="face-assessment-image-dialog fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl overflow-hidden rounded-xl border border-[#D8CEC3] bg-[#FFFDF9] p-0 text-[#2D2D2D] shadow-xl backdrop:bg-[#2D2D2D]/65"
      >
        <div className="flex max-h-[calc(100dvh-1rem)] flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-[#E3D9CF] px-3 py-1">
            <h2 id="face-image-preview-title" className="min-w-0 [font-family:var(--face-sans)] text-base leading-5">{imagePreview?.side}　{imagePreview?.label}</h2>
            <button type="button" onClick={() => imageDialogRef.current?.close()} className="min-h-11 shrink-0 rounded-md px-2 text-base font-medium text-[#5F4D42] hover:bg-[#F6F0E9]">
              關閉
            </button>
          </div>
          {imagePreview && (
            <>
              <div tabIndex={0} aria-label="圖片查看區" role="region" className="min-h-0 overflow-auto overscroll-contain bg-white focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#51443D]">
                <img src={imagePreview.src} alt={`${imagePreview.side}：${imagePreview.label}`} width={800} height={800} className={`block h-auto ${isImageZoomed ? 'w-[150%] max-w-none' : 'w-full'}`} />
              </div>
              <div className="flex items-center justify-end border-t border-[#E3D9CF] px-3">
                <button type="button" aria-pressed={isImageZoomed} onClick={() => setIsImageZoomed((zoomed) => !zoomed)} className="min-h-11 rounded-md px-2 text-base font-medium text-[#5F4D42] hover:bg-[#F6F0E9] aria-pressed:bg-[#EAE0D8]">
                  放大至 150%
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
};
