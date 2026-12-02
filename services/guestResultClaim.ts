import {
  FACE_BASELINE_40_QUESTIONS,
  FACE_BASELINE_40_VERSION,
} from '../data/faceQuestions';
import {
  FACE_BASELINE_V2_QUESTIONS,
  FACE_BASELINE_V2_VERSION,
} from '../data/faceQuestionsV2';
import { claimGuestFaceAssessmentRun } from './assessmentPersistence';
import { getSupabaseClient } from '../lib/supabase';
import type { AssessmentAnswer, FaceQuestion, FaceScores } from '../types';
import { saveBrowserAssessment } from './localAssessmentResult';

type PendingAssessment = {
  assessmentVersion: string;
  answers: Record<string, AssessmentAnswer['selected_option']>;
  scores: FaceScores;
  savedAt: string;
  submissionId?: string;
  claim?: { userId: string; runId: string };
  ownerId?: string;
};

type ClaimedAssessment = {
  runId: string;
  scores: FaceScores;
  completedAt: string;
};

const PENDING_ASSESSMENTS: Array<{
  storageKey: string;
  version: string;
  questions: FaceQuestion[];
}> = [
  {
    storageKey: 'face_pending_assessment_v3',
    version: FACE_BASELINE_V2_VERSION,
    questions: FACE_BASELINE_V2_QUESTIONS,
  },
  {
    storageKey: 'face_pending_assessment_v1',
    version: FACE_BASELINE_40_VERSION,
    questions: FACE_BASELINE_40_QUESTIONS,
  },
];

const gradedValues: Partial<Record<AssessmentAnswer['selected_option'], number>> = {
  very_agree: 10,
  somewhat_agree: 7,
  neutral: 5,
  somewhat_disagree: 3,
  very_disagree: 0,
  very_a: 10,
  somewhat_a: 7,
  balanced: 5,
  somewhat_b: 3,
  very_b: 0,
  not_applicable: 0,
};
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const stableClaimRunId = async (memberId: string, version: string, pending: PendingAssessment): Promise<string> => {
  // Auth callbacks can run in several same-origin tabs at once. Every tab must
  // choose the same run ID before any of them writes the claim back to storage.
  const identity = pending.submissionId && UUID_PATTERN.test(pending.submissionId)
    ? JSON.stringify([memberId, version, pending.submissionId])
    : JSON.stringify([
      memberId,
      version,
      pending.savedAt ?? '',
      Object.entries(pending.answers).sort(([left], [right]) => left.localeCompare(right)),
    ]);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity))).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const isPendingAssessment = (value: unknown, version: string): value is PendingAssessment => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<PendingAssessment>;
  return item.assessmentVersion === version && !!item.answers && !!item.scores;
};

const getScoreValue = (question: FaceQuestion, answer: AssessmentAnswer['selected_option']): number => {
  if (question.type === 'agreement' || question.responseMode === 'bipolar' || answer === 'not_applicable') {
    return gradedValues[answer] ?? 0;
  }
  return 10;
};

/** Copies completed guest results into the account selected by the visitor. */
const claimPendingGuestAssessmentUnlocked = async (): Promise<ClaimedAssessment | null> => {
  let latestClaim: ClaimedAssessment | null = null;
  if (!PENDING_ASSESSMENTS.some((source) => localStorage.getItem(source.storageKey))) return null;
  const { data: { session }, error } = await getSupabaseClient().auth.getSession();
  if (error || !session?.user || session.user.is_anonymous) {
    throw new Error('A member session is required to claim a guest assessment.');
  }
  const memberId = session.user.id;

  for (const source of PENDING_ASSESSMENTS) {
    const raw = localStorage.getItem(source.storageKey);
    if (!raw) continue;

    let pending: PendingAssessment;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isPendingAssessment(parsed, source.version)) continue;
      pending = parsed;
      const owner = pending.ownerId ?? pending.claim?.userId;
      if (owner && owner !== memberId) continue;
    } catch {
      continue;
    }

    const scoreValues = Object.fromEntries(source.questions.map((question) => {
      const answer = pending.answers[question.id];
      return [question.id, getScoreValue(question, answer)];
    }));

    // Keep the same run ID across retries. A lost response after the server
    // saved the result must not create a duplicate assessment on refresh.
    const canReuseClaim = pending.claim?.userId === memberId
      && UUID_PATTERN.test(pending.claim.runId);
    const claimRunId = canReuseClaim
      ? pending.claim.runId
      : await stableClaimRunId(memberId, source.version, pending);
    if (!canReuseClaim) {
      pending = { ...pending, claim: { userId: memberId, runId: claimRunId } };
      localStorage.setItem(source.storageKey, JSON.stringify(pending));
    }
    const runId = await claimGuestFaceAssessmentRun(
      claimRunId,
      source.version,
      source.questions,
      pending.answers,
      pending.scores,
      scoreValues,
    );
    const completedAt = Number.isFinite(Date.parse(pending.savedAt)) ? pending.savedAt : new Date().toISOString();
    saveBrowserAssessment(pending.scores, memberId, completedAt);
    // Another tab may finish a new test while this request is in flight.
    const current = JSON.parse(localStorage.getItem(source.storageKey) ?? 'null');
    if (current?.claim?.runId === claimRunId) localStorage.removeItem(source.storageKey);
    if (!latestClaim || Date.parse(completedAt) > Date.parse(latestClaim.completedAt)) {
      latestClaim = { runId, scores: pending.scores, completedAt };
    }
  }

  return latestClaim;
};

export const claimPendingGuestAssessment = async (): Promise<ClaimedAssessment | null> => {
  // Several open result tabs receive the same auth change. Read and remove the
  // shared pending result while holding one origin-wide lock, so only the first
  // tab can claim it. The stable run ID above also protects retries when a
  // browser does not support Web Locks or a response is lost.
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('face-guest-result-claim', claimPendingGuestAssessmentUnlocked);
  }
  return claimPendingGuestAssessmentUnlocked();
};
