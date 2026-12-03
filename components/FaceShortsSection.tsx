import React, { useEffect, useRef } from 'react';
import { FACE_SHORTS } from '../data/faceShorts';
import { trackGa4JourneyEvent } from '../services/ga4Analytics';
import { isPlainNavigationClick } from '../lib/navigation';

interface FaceShortsSectionProps {
  placement: 'home' | 'content_hub' | 'article_footer';
  articleSlug?: string;
  onNext?: (path: string) => boolean;
}

export const FaceShortsSection: React.FC<FaceShortsSectionProps> = ({ placement, articleSlug, onNext }) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isHome = placement === 'home';
  const isArticle = placement === 'article_footer';
  const videos = FACE_SHORTS.filter((video) => {
    if (isHome) return 'featured' in video && video.featured;
    if (isArticle) return video.next === `/watch/${articleSlug}`;
    return true;
  });

  useEffect(() => {
    if (placement !== 'content_hub' || window.location.hash !== '#short-videos') return;
    const frame = window.requestAnimationFrame(() => {
      headingRef.current?.scrollIntoView({ block: 'start' });
      headingRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [placement]);

  if (!videos.length) return null;

  return (
    <section id="short-videos" className={`scroll-mt-6 ${isArticle ? 'mt-10' : ''}`} aria-labelledby="face-shorts-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 ref={headingRef} id="face-shorts-heading" tabIndex={placement === 'content_hub' ? -1 : undefined} className="scroll-mt-6 serif text-2xl leading-snug text-[#2D2D2D] sm:text-3xl">
          {isArticle ? '相關短影音' : '從一支短片，看見你的交易習慣'}
        </h2>
        {isHome && <a href="/watch#short-videos" className="inline-flex min-h-11 items-center text-sm font-medium text-[#4A382D] underline underline-offset-4">看所有短影音 →</a>}
      </div>
      <ul className={`mt-4 grid gap-3 sm:grid-cols-2 ${isArticle ? '' : 'lg:grid-cols-3'}`}>
        {videos.map((video) => (
          <li key={video.id} className="flex min-w-0 flex-col border border-[#D1D1C7] bg-[#FFFDFA]">
            <a href={`https://www.youtube.com/shorts/${video.youtubeId}`} target="_blank" rel="noopener noreferrer" onClick={() => trackGa4JourneyEvent({ name: 'short_video_outbound_click', placement, videoId: video.id })} className="group flex gap-3 p-4 text-[#2D2D2D] hover:bg-[#F7F1E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8C635B]">
              <img src={`/images/shorts/${video.youtubeId}.webp`} width="480" height="360" loading="lazy" decoding="async" className="h-auto w-24 shrink-0 self-start bg-[#EDE3D7] object-contain sm:w-28" alt="" />
              <span className="min-w-0">
                <span className="block text-xs font-medium text-[#78574D]">{video.topic}</span>
                <span className="mt-1 block serif text-base leading-6">{video.title}</span>
                <span className="mt-1.5 block text-xs leading-5 text-[#4A382D] group-hover:underline">YouTube 觀看（另開視窗）</span>
              </span>
            </a>
            {!isArticle && <a href={video.next} onClick={(event) => {
              trackGa4JourneyEvent({ name: 'short_video_next_click', placement, videoId: video.id });
              if (isPlainNavigationClick(event) && onNext?.(video.next)) event.preventDefault();
            }} className="mt-auto inline-flex min-h-11 items-center border-t border-[#E5DDD3] px-4 text-sm font-medium text-[#4A382D] underline underline-offset-4">{video.nextLabel} →</a>}
          </li>
        ))}
      </ul>
    </section>
  );
};
