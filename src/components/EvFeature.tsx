// 전기차 화면 맨 위: ① 추천 배너 (광고 차가 먼저, 영상이 있으면 ▶ 재생) ② 판매 순위 TOP 3
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronRight, Play } from 'lucide-react';
import { activeAutoAds, goEv } from '../data/autoAds';
import { BANNER_PICKS, EV_PICKS, SALES_MONTH, pickById, pickSearchUrl, priceText, type EvPick } from '../data/evPicks';
import { PickPhoto, RankBadge } from './EvPickRow';

type Slide = { key: string; img?: string; pick?: EvPick; title: string; sub: string; ad: boolean; bv?: string; go: () => void };

const priceLine = (p: EvPick) => (p.price ? priceText(p.price) + ' 위안' : p.guide ? '지도가 ' + priceText(p.guide) : p.guideFrom ? `지도가 ${p.guideFrom}만부터` : '가격은 매장 상담');
export const scrollToPick = (id: string) => document.getElementById('pick-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

export function FeaturedBanner({ onPlay }: { onPlay: (bv: string, title: string) => void }) {
  const slides: Slide[] = [
    ...activeAutoAds().map((ad) => {
      const pick = EV_PICKS.find((p) => p.brand === ad.brand && p.photo);
      return { key: ad.id, img: ad.image, pick, title: ad.model, sub: ad.price || ad.headline, ad: true, bv: ad.bv, go: () => goEv(ad.brand) };
    }),
    ...BANNER_PICKS.map((id) => pickById(id)!).filter(Boolean).map((p) => ({
      key: p.id, img: `/ev/wide-${p.id}.jpg`, pick: p, title: p.name, sub: `${priceLine(p)} · ${p.point}`, ad: false, bv: p.bv, go: () => scrollToPick(p.id),
    })),
  ];
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const touched = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      const el = box.current;
      if (!el || touched.current) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % slides.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
    }, 5000);
    return () => clearInterval(t);
  }, [slides.length]);

  return (
    <div className="relative mt-4 -mx-4 sm:mx-0">
      <div
        ref={box}
        onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        onTouchStart={() => (touched.current = true)}
        className="flex overflow-x-auto snap-x snap-mandatory sm:rounded-2xl"
        style={{ scrollbarWidth: 'none' }}
      >
        {slides.map((s) => (
          <div key={s.key} className="relative shrink-0 w-full snap-start aspect-[16/10] sm:aspect-[21/9] bg-gray-900 overflow-hidden">
            <button onClick={s.go} className="absolute inset-0 w-full h-full text-left">
              {s.img ? (
                <img src={s.img} alt={s.title} className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
              ) : (
                s.pick && <PickPhoto p={s.pick} className="w-full h-full" />
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent"></span>
              <span className={`absolute top-0 left-0 px-3 py-1 rounded-br-xl text-[13px] font-bold text-white ${s.ad ? 'bg-[#e5322d]' : 'bg-[#2f7cf6]'}`}>{s.ad ? '광고' : '추천'}</span>
              <span className="absolute left-4 right-4 bottom-4 sm:left-6 sm:bottom-6">
                <span className="block text-[24px] sm:text-[30px] font-bold text-white tracking-[-0.03em] leading-tight">{s.title}</span>
                <span className="mt-1 block text-[13.5px] text-white/80 truncate">{s.sub}</span>
              </span>
            </button>
            {s.bv && (
              <button onClick={() => onPlay(s.bv!, s.title)} aria-label="영상 보기" className="absolute right-4 bottom-4 sm:right-6 sm:bottom-6 w-12 h-12 rounded-full bg-white/20 backdrop-blur border border-white/60 flex items-center justify-center">
                <Play className="w-5 h-5 text-white fill-white ml-0.5" />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5 pointer-events-none">
        {slides.map((s, k) => (
          <span key={s.key} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-4 bg-white' : 'w-1.5 bg-white/50'}`}></span>
        ))}
      </div>
    </div>
  );
}

export function SalesTop3({ onAll }: { onAll: () => void }) {
  const top = EV_PICKS.filter((p) => p.rank).sort((a, b) => a.rank! - b.rank!).slice(0, 3);
  return (
    <section className="mt-5">
      <div className="flex items-end justify-between">
        <div>
          <h3 className="text-[18px] font-bold text-gray-900 tracking-[-0.03em]">판매 순위</h3>
          <p className="text-[12px] text-gray-500">{SALES_MONTH} 신에너지차 전체</p>
        </div>
        <button onClick={onAll} className="text-[13px] text-gray-500 flex items-center">
          전체 순위 <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      <ul className="mt-1">
        {top.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2.5 border-b border-gray-100 last:border-0">
            <RankBadge rank={p.rank!} />
            <button onClick={() => scrollToPick(p.id)} className="flex-1 min-w-0 flex items-center gap-3 text-left">
              <PickPhoto p={p} className="shrink-0 w-[84px] h-[56px] rounded-lg" />
              <span className="min-w-0">
                <span className="block text-[15px] font-bold text-gray-900 truncate">{p.name}</span>
                <span className="block text-[13.5px] font-semibold text-[#e5322d]">{p.price && priceText(p.price)}</span>
                <span className="block text-[11.5px] text-gray-400">월 {p.sales?.toLocaleString()}대</span>
              </span>
            </button>
            <a href={pickSearchUrl(p)} target="_blank" rel="noopener noreferrer" className="shrink-0 flex items-center gap-0.5 px-2.5 py-1.5 rounded-md bg-[#5fe0cf] text-[#06403a] text-[12.5px] font-bold">
              가격표
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
