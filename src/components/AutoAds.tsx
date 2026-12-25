// 자동차 칸 광고: ① 브랜드 줄 ② 이달의 스폰서 차 ③ 게시판 사이 광고 글 ④ 상담 줄
import { Car, ChevronRight, MessageCircle } from 'lucide-react';
import { EV_BRANDS, activeAutoAds, brandById, goEv, sponsorOfTheDay, sponsoredBrandIds, type AutoAd } from '../data/autoAds';

export function AdLabel({ className = '' }: { className?: string }) {
  return <span className={`shrink-0 text-[11.5px] font-medium text-[#d93025] ${className}`}>광고 · 广告</span>;
}

export function BrandBadge({ id, size = 36 }: { id: string; size?: number }) {
  const b = brandById(id);
  if (!b) return null;
  const word = b.mark;
  return (
    <span
      className="shrink-0 rounded-lg text-white font-bold flex items-center justify-center tracking-[-0.03em]"
      style={{ width: size, height: size, background: b.color, fontSize: word.length > 4 ? size * 0.24 : size * 0.32 }}
    >
      {word}
    </span>
  );
}

/** ① 브랜드 줄 — 광고 중인 브랜드가 앞에, 초록 테두리 */
export function AutoBrandStrip() {
  const sp = sponsoredBrandIds();
  const brands = [...EV_BRANDS].sort((a, b) => Number(sp.includes(b.id)) - Number(sp.includes(a.id)));
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[14px] font-bold text-gray-900">전기차 브랜드</span>
        <button onClick={() => goEv()} className="text-[12.5px] text-gray-500 flex items-center">
          전체 비교 <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
        {brands.map((b) => (
          <button
            key={b.id}
            onClick={() => goEv(b.id)}
            className={`shrink-0 flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border text-[13px] whitespace-nowrap hover:bg-gray-50 ${sp.includes(b.id) ? 'border-[#03c75a] text-gray-900 font-medium' : 'border-gray-200 text-gray-700'}`}
          >
            <BrandBadge id={b.id} size={24} />
            {b.ko}
          </button>
        ))}
      </div>
    </div>
  );
}

/** ② 이달의 스폰서 차 — 광고주가 없으면 "광고 자리" 안내 */
export function SponsorCarCard() {
  const ad = sponsorOfTheDay();
  if (!ad) {
    return (
      <button onClick={() => goEv()} className="mt-3 w-full flex items-center gap-3 rounded-xl border border-dashed border-gray-300 px-3 py-3 text-left hover:bg-gray-50">
        <span className="shrink-0 w-10 h-10 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center"><Car className="w-5 h-5" /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[14.5px] font-bold text-gray-900">이달의 전기차 광고 자리</span>
          <span className="block text-[12.5px] text-gray-500">BYD·현대·기아 등 전기차 광고를 받고 있어요</span>
        </span>
        <ChevronRight className="shrink-0 w-4 h-4 text-gray-400" />
      </button>
    );
  }
  return <SponsorCard ad={ad} />;
}

export function SponsorCard({ ad, big = false }: { ad: AutoAd; big?: boolean }) {
  const b = brandById(ad.brand);
  return (
    <div className={`mt-3 rounded-xl border border-gray-200 p-3 flex gap-3 ${big ? 'sm:p-4' : ''}`}>
      {ad.image ? (
        <img src={ad.image} alt={ad.model} className="shrink-0 w-[110px] h-[80px] sm:w-[140px] sm:h-[96px] object-cover rounded-lg bg-gray-100" />
      ) : (
        <span className="shrink-0 w-[110px] h-[80px] sm:w-[140px] sm:h-[96px] rounded-lg bg-gray-50 flex items-center justify-center"><BrandBadge id={ad.brand} size={44} /></span>
      )}
      <div className="flex-1 min-w-0">
        <AdLabel />
        <div className="text-[15.5px] font-bold text-gray-900 leading-snug truncate">
          {ad.model}{ad.zh && <span className="ml-1.5 text-[13px] font-normal text-gray-500">{ad.zh}</span>}
        </div>
        <div className="text-[12.5px] text-gray-600 leading-snug">
          {[ad.price, ad.range, ad.city && `${ad.city} 한국어 상담`].filter(Boolean).join(' · ') || b?.note}
        </div>
        <div className="mt-2 flex gap-1.5">
          <button onClick={() => goEv(ad.brand)} className="px-3 py-1 rounded-md bg-[#03c75a] text-white text-[12.5px] font-medium hover:bg-[#02b350]">시승 신청</button>
          <button onClick={() => goEv(ad.brand)} className="px-3 py-1 rounded-md border border-gray-300 text-gray-700 text-[12.5px] hover:bg-gray-50">가까운 매장</button>
        </div>
      </div>
    </div>
  );
}

/** ③ 게시판 글 사이 광고 글 (게시판 줄과 같은 모양) */
export function NativeAdRow({ ad }: { ad: AutoAd }) {
  return (
    <button onClick={() => goEv(ad.brand)} className="w-full text-left flex gap-3 py-3.5 border-b border-gray-100 active:bg-gray-50">
      <div className="flex-1 min-w-0">
        <h3 className="text-[16px] sm:text-[17px] font-medium text-gray-900 leading-snug line-clamp-2">{ad.headline}</h3>
        <p className="mt-1 text-[14px] text-gray-600 leading-snug line-clamp-1">{ad.summary}</p>
        <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-gray-500">
          <AdLabel />
          <span className="text-gray-300">·</span>
          <span className="truncate">{ad.dealer || brandById(ad.brand)?.ko}</span>
        </div>
      </div>
      {ad.image && <img src={ad.image} alt="" loading="lazy" className="shrink-0 w-[96px] h-[66px] sm:w-[120px] sm:h-[80px] object-cover rounded-md bg-gray-100" />}
    </button>
  );
}

/** 게시판 화면용: 오늘의 광고 글 1개 (광고가 없으면 아무것도 안 보임) */
export function AutoNativeAd() {
  const ads = activeAutoAds();
  if (!ads.length) return null;
  return <NativeAdRow ad={ads[(Math.floor(Date.now() / 86400000) + 1) % ads.length]} />;
}

/** ④ 맨 아래 상담 줄 */
export function AutoConsultBar() {
  return (
    <button onClick={() => goEv()} className="mt-3 w-full flex items-center gap-2.5 rounded-xl bg-[#f3f6fb] px-3.5 py-3 text-left hover:bg-[#e9eef7]">
      <MessageCircle className="shrink-0 w-5 h-5 text-[#1f4e8c]" />
      <span className="flex-1 min-w-0 text-[14px] text-gray-800 leading-snug">
        외국인도 중국에서 차 살 수 있어요 · <b className="font-bold">한국어로 견적 받기</b>
      </span>
      <span className="shrink-0 text-[13px] font-medium text-[#1f4e8c]">상담 신청 ›</span>
    </button>
  );
}
