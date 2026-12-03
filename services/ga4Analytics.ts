import { isPublishedContentSlug } from '../data/contentCatalogRoutes';
import { FACE_MAP } from '../constants';
import { readCampaignAttribution } from '../lib/campaignAttribution';
import { FACE_SHORTS, type FaceShortId } from '../data/faceShorts';

type Consent = 'granted' | 'denied';
type PageParameters = { page_location: string; page_referrer: string; page_title: string };
type GoogleTagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
} & Partial<Record<`ga-disable-${string}`, boolean>>;

const consentKey = 'face_ga4_consent_v1';
const hostname = typeof window === 'undefined' ? '' : window.location.hostname;
const entryCampaign = hostname ? readCampaignAttribution(new URLSearchParams(location.search)) : {};
const debugVisit = entryCampaign.source === 'face_qa';
const productionTag = hostname === 'faceyourself.vercel.app' ? import.meta.env.VITE_GA4_MEASUREMENT_ID : undefined;
const qaTag = hostname.endsWith('.vercel.app') && hostname !== 'faceyourself.vercel.app' && debugVisit
  ? import.meta.env.VITE_GA4_QA_MEASUREMENT_ID
  : undefined;
const measurementId = (productionTag ?? qaTag)?.trim() ?? '';
export const ga4Configured = /^G-[A-Z0-9]{5,20}$/.test(measurementId);

const publicPaths = new Set([
  '/', '/test', '/my-result', '/types', '/types/compatibility', '/watch', '/survival-kit',
  '/guide', '/guide/line', '/manual', '/about', '/coach', '/privacy',
]);
const quizEvents = new Set(['quiz_start', 'quiz_question_progress', 'quiz_complete']);

export function isMeasuredPath(path: string): boolean {
  return publicPaths.has(path)
    || (path.startsWith('/watch/') && isPublishedContentSlug(path.slice(7)))
    || (/^\/types\/[a-z]{4}$/i.test(path) && Object.hasOwn(FACE_MAP, path.slice(7).toUpperCase()));
}

const gaWindow = globalThis as unknown as GoogleTagWindow;
const disableKey = `ga-disable-${measurementId}` as const;
const campaign = ga4Configured ? entryCampaign : {};
let entryReferrer = '';
try {
  const referrer = new URL(document.referrer);
  if (['http:', 'https:'].includes(referrer.protocol) && referrer.origin !== location.origin) {
    entryReferrer = `${referrer.origin}/`;
  }
} catch { /* No referrer is a valid entry. */ }

function readSavedConsent(): Consent | null {
  if (!ga4Configured) return null;
  try {
    const saved = localStorage.getItem(consentKey);
    return saved === 'granted' || saved === 'denied' ? saved : null;
  } catch { return null; }
}

let consent = readSavedConsent();
export const readAnalyticsConsent = (): Consent | null => consent;
let tagInitialized = false;
let lastPath: string | null = null;
let previousPage = '';
let firstPage = true;
let currentPage: PageParameters | undefined;

const advertisingDenied = {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
} as const;

function initializeTag(page: PageParameters) {
  gaWindow.dataLayer ??= [];
  gaWindow.gtag ??= function () { gaWindow.dataLayer!.push(arguments); };
  gaWindow.gtag('consent', 'default', { ...advertisingDenied, analytics_storage: 'denied' });
  gaWindow.gtag('consent', 'update', { ...advertisingDenied, analytics_storage: 'granted' });
  gaWindow.gtag('js', new Date());
  gaWindow.gtag('config', measurementId, {
    ...page,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...(debugVisit ? { debug_mode: true } : {}),
  });
  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.appendChild(script);
  tagInitialized = true;
}

export function trackGa4Page(path: string): void {
  if (!ga4Configured || consent !== 'granted') return;
  if (!isMeasuredPath(path)) {
    gaWindow[disableKey] = true;
    lastPath = null;
    return;
  }
  if (path === lastPath) return;

  gaWindow[disableKey] = false;
  const pageUrl = new URL(path, location.origin);
  if (firstPage) {
    for (const [key, value] of Object.entries(campaign)) pageUrl.searchParams.set(`utm_${key}`, value);
  }
  const page: PageParameters = {
    page_location: pageUrl.href,
    page_referrer: firstPage ? entryReferrer : previousPage,
    page_title: path === '/test' ? 'FACE 交易人格測驗' : 'FACE Trader 知己交易',
  };

  if (!tagInitialized) initializeTag(page);
  gaWindow.gtag?.('set', page);
  const parameters = { ...page, send_to: measurementId };
  gaWindow.gtag?.('event', 'page_view', parameters);
  if (path === '/test') gaWindow.gtag?.('event', 'quiz_landing_view', parameters);
  currentPage = page;
  lastPath = path;
  previousPage = `${location.origin}${path}`;
  firstPage = false;
}

export function trackGa4QuizEvent(event: string, step?: number): void {
  if (!ga4Configured || consent !== 'granted' || !quizEvents.has(event)) return;
  if (location.pathname !== '/test') return;
  trackGa4Page('/test');
  const parameters: Record<string, string | number> = { ...currentPage, send_to: measurementId };
  if (event === 'quiz_question_progress') {
    if (step === undefined || !Number.isInteger(step) || step < 1 || step > 24) return;
    parameters.question_number = step;
  }
  gaWindow.gtag?.('event', event, parameters);
}

type JourneyEvent =
  | { name: 'cta_quiz_click'; placement: 'hero' | 'preview' | 'retest' }
  | { name: 'cta_guide_click'; placement: 'hero' | 'guide_list' | 'result'; articleSlug?: string }
  | { name: 'guide_to_quiz_click'; placement: 'article_footer' | 'guide_footer'; articleSlug: string }
  | { name: 'short_video_outbound_click' | 'short_video_next_click'; placement: 'home' | 'content_hub' | 'article_footer'; videoId: FaceShortId }
  | { name: 'result_save_login_click' | 'result_saved_to_account' };

export function trackGa4JourneyEvent(event: JourneyEvent): void {
  const path = location.pathname;
  if (!ga4Configured || consent !== 'granted' || !isMeasuredPath(path)) return;
  if ('articleSlug' in event && event.articleSlug && !isPublishedContentSlug(event.articleSlug)) return;
  if ('videoId' in event && !FACE_SHORTS.some((video) => video.id === event.videoId)) return;

  try {
    trackGa4Page(path);
    gaWindow.gtag?.('event', event.name, {
      ...currentPage,
      send_to: measurementId,
      ...('placement' in event ? { placement: event.placement } : {}),
      ...('articleSlug' in event && event.articleSlug ? { article_slug: event.articleSlug } : {}),
      ...('videoId' in event ? { video_id: event.videoId } : {}),
    });
  } catch (error) {
    console.warn('Unable to record GA4 journey event', error);
  }
}

export function setAnalyticsConsent(value: Consent): void {
  if (!ga4Configured || consent === value) return;
  consent = value;
  try { localStorage.setItem(consentKey, value); } catch { /* The choice still applies in this document. */ }
  gaWindow[disableKey] = value === 'denied';
  if (tagInitialized) {
    gaWindow.gtag?.('consent', 'update', { ...advertisingDenied, analytics_storage: value });
  }
  if (value === 'granted') trackGa4Page(location.pathname);
  else lastPath = null;
}
