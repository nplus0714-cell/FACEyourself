import React, { useEffect, useRef } from 'react';

const productTiers = [
  {
    title: '免費探索',
    copy: '免登入做 24 題交易人格測驗，立即看核心結果。破繭與生存篇章也可直接閱讀。',
    links: [{ href: '/test', label: '開始測驗' }, { href: '/guide/line', label: '閱讀免費篇章' }],
  },
  {
    title: '免費會員',
    copy: '保存測驗結果，回看完整人格分析與進場前核對卡。也可登入體驗 RATE 的持倉整理示範。',
    links: [{ href: '/my-result', label: '查看我的結果' }, { href: '/mirror-trade', label: '了解 RATE 示範' }],
  },
  {
    title: '進階內容與工具',
    copy: '個人交易使用說明書、進攻與歸真完整版仍在規劃，開放時間與價格尚未公布。',
    links: [{ href: '#manual-plan', label: '了解開放規劃' }],
  },
] as const;

export const ProductAvailability: React.FC = () => {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (window.location.hash !== '#available-now') return;
    // This route is lazy-loaded; its anchor may not exist at initial navigation.
    const frame = window.requestAnimationFrame(() => {
      titleRef.current?.scrollIntoView({ block: 'start' });
      titleRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return <section className="mt-10 border border-[#D1D1C7] bg-[#F7F4EF] p-6 sm:p-10" aria-labelledby="available-now">
    <h2 id="available-now" ref={titleRef} tabIndex={-1} className="scroll-mt-6 serif text-3xl leading-[1.5] text-[#2D2D2D] focus:outline-none">內容與工具一覽</h2>
    <div className="mt-6 grid gap-4 md:grid-cols-3">
      {productTiers.map((tier) => <article key={tier.title} className="flex flex-col border border-[#D1D1C7] bg-white p-5 sm:p-6">
        <h3 className="serif text-2xl text-[#2D2D2D]">{tier.title}</h3>
        <p className="mt-3 text-sm leading-7 text-[#70665D]">{tier.copy}</p>
        <ul className="mt-auto pt-3">
          {tier.links.map((link) => <li key={link.href}><a href={link.href} className="inline-flex min-h-11 items-center text-sm font-bold text-[#4A382D] underline underline-offset-4">{link.label} →</a></li>)}
        </ul>
      </article>)}
    </div>
    <p className="mt-5 border-t border-[#D1D1C7] pt-5 text-sm leading-7 text-[#70665D]">RATE 使用示範資料。FACE Daily 與其他交易工具尚未公開。</p>
  </section>;
};
