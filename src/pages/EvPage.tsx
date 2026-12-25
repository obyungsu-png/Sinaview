// 전기차 고르기 (#/ev, 브랜드 페이지는 #/ev/byd) — 브랜드 · 차종으로 고르고, 광고주 차는 맨 위에
import { useEffect, useState } from 'react';
import { ArrowLeft, MessageCircle, Phone, ExternalLink } from 'lucide-react';
import { EV_BRANDS, activeAutoAds, brandById, goEv, type CarType } from '../data/autoAds';
import { AdLabel, BrandBadge, SponsorCard } from '../components/AutoAds';

const TYPES: ('전체' | CarType)[] = ['전체', '세단', 'SUV', '소형', 'MPV'];

const readBrand = () => {
  const h = window.location.hash.replace(/^#/, '');
  return h.startsWith('/ev/') ? decodeURIComponent(h.slice(4)) : null;
};

export function EvPage({ onBack }: { onBack: () => void }) {
  const [brandId, setBrandId] = useState<string | null>(readBrand);
  const [type, setType] = useState<(typeof TYPES)[number]>('전체');
  useEffect(() => {
    const on = () => setBrandId(readBrand());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const brand = brandById(brandId);
  const ads = activeAutoAds().filter((a) => !brand || a.brand === brand.id);
  const sponsored = new Set(activeAutoAds().map((a) => a.brand));
  const brands = (brand ? [brand] : [...EV_BRANDS].sort((a, b) => Number(sponsored.has(b.id)) - Number(sponsored.has(a.id))));
  const cars = brands.flatMap((b) => b.models.map((m) => ({ b, m }))).filter(({ m }) => type === '전체' || m.type === type);
  const dealers = ads.filter((a) => a.dealer || a.phone || a.wechat || a.link);

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <div className="sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto h-14 px-3 flex items-center gap-2">
          <button onClick={brand ? () => goEv() : onBack} aria-label="뒤로" className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[18px] font-bold text-gray-900">{brand ? `${brand.ko} 전기차` : '전기차 고르기'}</h1>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4">
        {/* 브랜드 고르기 */}
        <div className="pt-4 flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
          <button onClick={() => goEv()} className={`shrink-0 px-3 py-1.5 rounded-full border text-[13.5px] ${!brand ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-200 text-gray-700'}`}>전체</button>
          {EV_BRANDS.map((b) => (
            <button
              key={b.id}
              onClick={() => goEv(b.id)}
              className={`shrink-0 flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border text-[13.5px] whitespace-nowrap ${brand?.id === b.id ? 'bg-gray-900 border-gray-900 text-white' : sponsored.has(b.id) ? 'bg-white border-[#03c75a] text-gray-900' : 'bg-white border-gray-200 text-gray-700'}`}
            >
              <BrandBadge id={b.id} size={24} />
              {b.ko}
            </button>
          ))}
        </div>

        {/* 브랜드 소개 */}
        {brand && (
          <div className="mt-3 bg-white rounded-xl border border-gray-200 p-4 flex gap-3">
            <BrandBadge id={brand.id} size={52} />
            <div className="min-w-0">
              <div className="text-[17px] font-bold text-gray-900">{brand.ko} <span className="text-[14px] font-normal text-gray-500">{brand.zh} · {brand.en}</span></div>
              <p className="mt-0.5 text-[14px] text-gray-600 leading-relaxed">{brand.note}</p>
              <p className="mt-0.5 text-[12.5px] text-gray-400">{brand.country} 브랜드</p>
            </div>
          </div>
        )}

        {/* 광고주 차 (맨 위 고정) */}
        {ads.map((ad) => <SponsorCard key={ad.id} ad={ad} big />)}

        {/* 차종 고르기 + 차 목록 */}
        <div className="mt-5 flex items-center gap-1.5">
          {TYPES.map((t) => (
            <button key={t} onClick={() => setType(t)} className={`px-3 py-1 rounded-md text-[13.5px] ${type === t ? 'bg-[#03c75a] text-white font-medium' : 'bg-white border border-gray-200 text-gray-700'}`}>{t}</button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {cars.map(({ b, m }) => (
            <button key={b.id + m.name} onClick={() => (brand ? document.getElementById('ev-consult')?.scrollIntoView({ behavior: 'smooth' }) : goEv(b.id))} className="bg-white rounded-xl border border-gray-200 p-3 text-left hover:border-gray-400">
              <BrandBadge id={b.id} size={30} />
              <div className="mt-2 text-[15px] font-bold text-gray-900 leading-snug">{m.name}</div>
              <div className="text-[13px] text-gray-500">{[m.zh, b.ko].filter(Boolean).join(' · ')}</div>
              <div className="mt-1.5 inline-block px-1.5 py-0.5 rounded bg-gray-100 text-[12px] text-gray-600">{m.type}</div>
            </button>
          ))}
          {cars.length === 0 && <p className="col-span-full py-8 text-center text-[14px] text-gray-500">이 차종은 아직 없어요.</p>}
        </div>
        <p className="mt-2 text-[12px] text-gray-400">대표 차만 모았어요. 가격과 주행거리는 매장마다 달라 상담으로 확인하세요.</p>

        {/* 한국어 상담 */}
        <div id="ev-consult" className="mt-6 bg-white rounded-xl border border-gray-200 p-4 scroll-mt-20">
          <div className="flex items-center gap-2 text-[16px] font-bold text-gray-900"><MessageCircle className="w-5 h-5 text-[#1f4e8c]" />한국어 상담 · 견적</div>
          {dealers.length ? (
            <ul className="mt-2 divide-y divide-gray-100">
              {dealers.map((d) => (
                <li key={d.id} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
                  <AdLabel />
                  <span className="font-medium text-gray-900">{d.dealer}</span>
                  {d.city && <span className="text-gray-500">{d.city}</span>}
                  {d.phone && <a href={`tel:${d.phone}`} className="flex items-center gap-1 text-[#1f4e8c]"><Phone className="w-3.5 h-3.5" />{d.phone}</a>}
                  {d.wechat && <span className="text-gray-600">위챗 {d.wechat}</span>}
                  {d.link && <a href={d.link} target="_blank" rel="noopener noreferrer sponsored" className="flex items-center gap-1 text-[#1f4e8c]">매장 보기<ExternalLink className="w-3.5 h-3.5" /></a>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[14px] text-gray-600 leading-relaxed">지금은 연결된 매장이 없어요. 한국어로 상담할 수 있는 전기차 매장을 곧 연결할게요.</p>
          )}
          <div className="mt-3 rounded-lg bg-[#f3f6fb] p-3 text-[13.5px] text-gray-700 leading-relaxed">
            <b className="font-bold">외국인도 중국에서 차를 살 수 있어요.</b> 보통 여권과 거류허가증, 중국 운전면허가 필요해요. 번호판 규정(전기차 초록 번호판 등)은 도시마다 달라 매장에 먼저 물어보세요.
          </div>
        </div>
      </div>
    </div>
  );
}
