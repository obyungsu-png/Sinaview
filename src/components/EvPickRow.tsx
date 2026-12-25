// 전기차 한 대 줄 (懂车帝 판매 순위처럼: 사진 · 이름 · 빨간 가격 · 지도가 · 태그 · 판매량) + 빌리빌리 영상 창
import { useEffect, useState } from 'react';
import { ArrowUpRight, Play, X } from 'lucide-react';
import { brandById } from '../data/autoAds';
import { biliPlayer, pickSearchUrl, priceText, type EvPick } from '../data/evPicks';
import { CarArt } from './EvArt';

export function PickPhoto({ p, className = '' }: { p: EvPick; className?: string }) {
  const b = brandById(p.brand);
  const [broken, setBroken] = useState(false);
  if (p.photo && !broken) {
    return <img src={p.photo} alt={p.name} loading="lazy" onError={() => setBroken(true)} className={`object-cover bg-gray-100 ${className}`} />;
  }
  return (
    <span className={`flex items-end justify-center px-2 pb-1.5 ${className}`} style={{ background: `linear-gradient(160deg, ${b?.color ?? '#94a3b8'}1c, #f3f4f6 75%)` }}>
      <CarArt type={p.type} color={b?.color ?? '#64748b'} className="w-[90%]" />
    </span>
  );
}

export function RankBadge({ rank }: { rank: number }) {
  return (
    <span className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-md text-[12px] font-black ${rank <= 3 ? 'bg-gray-900 text-white' : 'bg-white/90 text-gray-700'}`}>
      {rank}
    </span>
  );
}

export function VideoModal({ bv, title, onClose }: { bv: string; title: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-3" onClick={onClose}>
      <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-2 text-white">
          <span className="text-[15px] font-semibold truncate">{title}</span>
          <button onClick={onClose} aria-label="닫기" className="p-1.5 rounded-full hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black">
          <iframe src={biliPlayer(bv)} title={title} allow="autoplay; fullscreen" allowFullScreen className="absolute inset-0 w-full h-full border-0" />
        </div>
        <p className="pt-2 text-[12px] text-white/50">빌리빌리 영상 · VPN 없이 재생돼요</p>
      </div>
    </div>
  );
}

/** 목록 한 줄. compact = 홈 화면용 (버튼·설명 없이) */
export function EvPickRow({ p, rank, compact = false, onPlay }: { p: EvPick; rank?: number; compact?: boolean; onPlay?: (p: EvPick) => void }) {
  return (
    <div id={compact ? undefined : `pick-${p.id}`} className="flex gap-3 py-3.5 border-b border-gray-100 last:border-0 scroll-mt-28">
      <div className={`relative shrink-0 rounded-xl overflow-hidden ${compact ? 'w-[104px] h-[72px]' : 'w-[128px] h-[90px] sm:w-[168px] sm:h-[112px]'}`}>
        <PickPhoto p={p} className="w-full h-full" />
        {rank && <span className="absolute top-1.5 left-1.5"><RankBadge rank={rank} /></span>}
        {p.bv && onPlay && (
          <button onClick={() => onPlay(p)} aria-label={`${p.name} 영상 보기`} className="absolute inset-0 flex items-center justify-center bg-black/10 hover:bg-black/25">
            <span className="w-9 h-9 rounded-full bg-black/60 flex items-center justify-center">
              <Play className="w-4 h-4 text-white fill-white ml-0.5" />
            </span>
          </button>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-[16px] font-bold text-gray-900 tracking-[-0.02em] truncate">{p.name}</span>
        </div>
        <div lang="zh-CN" className="text-[12.5px] text-gray-500 truncate">{p.zh}</div>
        <div className="mt-1 flex items-baseline gap-2 flex-wrap">
          {p.price ? (
            <span className="text-[16px] font-bold text-[#e5322d] tracking-[-0.02em]">{priceText(p.price)}</span>
          ) : p.guide ? (
            <span className="text-[15px] font-bold text-gray-900">지도가 {priceText(p.guide)}</span>
          ) : p.guideFrom ? (
            <span className="text-[15px] font-bold text-gray-900">지도가 {p.guideFrom}만부터</span>
          ) : (
            <span className="text-[14px] font-semibold text-gray-700">가격은 매장 상담</span>
          )}
          {p.price && p.guide && <span className="text-[12px] text-gray-400">지도가 {priceText(p.guide)}</span>}
        </div>
        {!compact && <p className="mt-1 text-[13px] text-gray-600 leading-snug line-clamp-2">{p.point}</p>}
        <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
          <span className="px-1.5 py-0.5 rounded bg-[#e8f8ef] text-[11.5px] font-medium text-[#0f8a4b]">{p.power}</span>
          <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[11.5px] text-gray-600">{p.type}</span>
          {p.korean && <span className="px-1.5 py-0.5 rounded bg-[#eef4ff] text-[11.5px] font-medium text-[#2a5bd7]">한국 브랜드</span>}
          {p.sales && <span className="ml-auto text-[12px] text-gray-500"><b className="font-bold text-gray-900">{p.sales.toLocaleString()}</b>대/월</span>}
        </div>
        {!compact && (
          <div className="mt-2 flex gap-1.5">
            {p.bv && onPlay && (
              <button onClick={() => onPlay(p)} className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-gray-900 text-white text-[12.5px] font-medium">
                <Play className="w-3 h-3 fill-white" />
                영상
              </button>
            )}
            <a href={pickSearchUrl(p)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-0.5 px-2.5 py-1 rounded-md border border-[#7fd8c6] bg-[#effcf8] text-[#0b7a66] text-[12.5px] font-medium">
              가격표
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
