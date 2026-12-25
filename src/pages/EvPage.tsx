// 전기차 (#/ev, 브랜드 페이지는 #/ev/byd)
// 구성: 추천 전기차 15대(懂车帝 판매 순위처럼: 사진 · 빨간 가격 · 지도가 · 판매량, 광고 차는 맨 위)
//      → 브랜드 → 중국에서 전기차 사기 → 자동차 정보 글 → 한국어 상담 → 사진 출처
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, ExternalLink, MessageCircle, Phone } from 'lucide-react';
import { EV_BRANDS, activeAutoAds, brandById, goEv, type CarType } from '../data/autoAds';
import { EV_PICKS, PRICE_NOTE, SALES_MONTH, type EvPick } from '../data/evPicks';
import { AdLabel, SponsorCard } from '../components/AutoAds';
import { EvPickRow, PickPhoto, VideoModal } from '../components/EvPickRow';
import { FeaturedBanner, SalesTop3 } from '../components/EvFeature';
import { shortKo, wordmark } from '../components/EvArt';
import { useBoardItems } from '../utils/portalBoards';

type Tab = '전체' | CarType | '한국 브랜드';
const TABS: Tab[] = ['전체', 'SUV', '세단', '소형', '한국 브랜드'];

const STEPS: { title: string; desc: string }[] = [
  { title: '고르고 시승하기', desc: '같은 차도 트림마다 가격·주행거리가 달라요. 매장에서 시승해 보세요.' },
  { title: '계약하기', desc: '여권과 거류허가증이 필요해요. 할부는 외국인 조건이 까다로울 수 있어요.' },
  { title: '보험 · 번호판', desc: '보험에 든 뒤 차량관리소에서 등록해요. 전기차는 초록 번호판, 규정은 도시마다 달라요.' },
  { title: '충전 준비', desc: '집 충전기는 주차 자리와 관리사무소(物业) 동의가 필요할 수 있어요. 밖에서는 特来电·星星充电 같은 앱을 써요.' },
];

const readBrand = () => {
  const h = window.location.hash.replace(/^#/, '');
  return h.startsWith('/ev/') ? decodeURIComponent(h.slice(4)) : null;
};

function SectionTitle({ children, sub, right }: { children: React.ReactNode; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="mt-8 mb-2 flex items-end justify-between gap-3">
      <div>
        <h3 className="text-[19px] sm:text-[21px] font-bold text-gray-900 tracking-[-0.03em]">{children}</h3>
        {sub && <p className="mt-0.5 text-[12.5px] text-gray-500">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function EvPage({ onBack }: { onBack: () => void }) {
  const [brandId, setBrandId] = useState<string | null>(readBrand);
  const [tab, setTab] = useState<Tab>('전체');
  const [sort, setSort] = useState<'추천' | '판매'>('추천');
  const [playing, setPlaying] = useState<{ bv: string; title: string } | null>(null);
  const play = (p: EvPick) => p.bv && setPlaying({ bv: p.bv, title: p.name });
  const showAll = () => {
    setTab('전체');
    setSort('판매');
    document.getElementById('ev-list')?.scrollIntoView({ behavior: 'smooth' });
  };
  const { items } = useBoardItems('auto');
  useEffect(() => {
    const on = () => {
      setBrandId(readBrand());
      setTab('전체');
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const brand = brandById(brandId);
  const ads = activeAutoAds().filter((a) => !brand || a.brand === brand.id);
  const dealers = ads.filter((a) => a.dealer || a.phone || a.wechat || a.link);

  const picks = useMemo(() => {
    let list = EV_PICKS.filter((p) => (brand ? p.brand === brand.id : true));
    if (tab === '한국 브랜드') list = list.filter((p) => p.korean);
    else if (tab !== '전체') list = list.filter((p) => p.type === tab);
    if (sort === '판매') list = [...list].sort((a, b) => (b.sales ?? 0) - (a.sales ?? 0));
    return list;
  }, [brand, tab, sort]);
  const usedTabs = TABS.filter((t) => t === '전체' || EV_PICKS.some((p) => (!brand || p.brand === brand.id) && (t === '한국 브랜드' ? p.korean : p.type === t)));
  const otherModels = brand ? brand.models.filter((m) => !EV_PICKS.some((p) => p.brand === brand.id && p.name.includes(m.name))) : [];
  const articles = items.filter((i) => ['차량 구입', '전기차', '보험·검사'].includes(i.sub)).slice(0, 4);
  const credits = EV_PICKS.filter((p) => p.photo && p.credit);
  const brandPhoto = brand ? EV_PICKS.find((p) => p.brand === brand.id) : null;

  return (
    <div className="min-h-screen bg-white pb-16">
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gray-100">
        <div className="max-w-3xl mx-auto h-14 px-3 flex items-center gap-2">
          <button onClick={brand ? () => goEv() : onBack} aria-label="뒤로" className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[17px] font-bold text-gray-900 tracking-[-0.02em]">{brand ? `${shortKo(brand)} 전기차` : '전기차'}</h1>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4">
        {brand ? (
          <section className="mt-4 rounded-2xl bg-[#f6f7f9] overflow-hidden sm:flex">
            <div className="p-5 sm:flex-1">
              <div className="text-[30px] font-black tracking-[-0.045em] leading-none" style={{ color: brand.color }}>
                {wordmark(brand)}
              </div>
              <div className="mt-2 text-[13.5px] text-gray-500">
                {shortKo(brand)} · <span lang="zh-CN">{brand.zh}</span> · {brand.country} 브랜드
              </div>
              <p className="mt-2.5 text-[15px] text-gray-800 leading-relaxed">{brand.note}</p>
            </div>
            {brandPhoto && <PickPhoto p={brandPhoto} className="w-full h-[170px] sm:w-[260px] sm:h-auto" />}
          </section>
        ) : (
          <>
            <FeaturedBanner onPlay={(bv, title) => setPlaying({ bv, title })} />
            <SalesTop3 onAll={showAll} />
            <section id="ev-list" className="pt-7 scroll-mt-14">
              <div className="text-[12px] font-bold tracking-[0.16em] text-[#0b7a66]">EV PICKS · {SALES_MONTH}</div>
              <h2 className="mt-1 text-[22px] sm:text-[26px] font-bold text-gray-900 leading-[1.25] tracking-[-0.035em]">한국 사람에게 맞는 전기차 {EV_PICKS.length}대</h2>
              <p className="mt-1 text-[13px] text-gray-500">한국 브랜드, 많이 팔리는 차, 가족용·시내용으로 골랐어요.</p>
            </section>
          </>
        )}

        {/* 광고 차 (맨 위) */}
        {brand && ads.map((ad) => <SponsorCard key={ad.id} ad={ad} big />)}

        {/* 추천 목록 */}
        <div className="sticky top-14 z-10 -mx-4 px-4 pt-4 pb-2 bg-white">
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 flex gap-1.5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
              {usedTabs.map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-[13.5px] border ${tab === t ? 'border-[#18b39a] bg-[#effcf8] text-[#0b7a66] font-semibold' : 'border-transparent bg-gray-100 text-gray-600'}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="shrink-0 inline-flex rounded-lg bg-gray-100 p-0.5 text-[12.5px]">
              {(['추천', '판매'] as const).map((s) => (
                <button key={s} onClick={() => setSort(s)} className={`px-2 py-1 rounded-md ${sort === s ? 'bg-white text-gray-900 font-semibold shadow-sm' : 'text-gray-500'}`}>
                  {s === '추천' ? '추천순' : '판매순'}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          {picks.map((p) => (
            <EvPickRow key={p.id} p={p} rank={sort === '판매' ? p.rank : undefined} onPlay={play} />
          ))}
          {picks.length === 0 && <p className="py-10 text-center text-[14px] text-gray-500">아직 추천 차가 없어요.</p>}
        </div>
        <p className="mt-2 text-[12px] text-gray-400 leading-relaxed">
          {PRICE_NOTE} 판매량은 {SALES_MONTH} 乘联会 집계(懂车帝), 순위 숫자는 신에너지차 전체 순위예요. 가격은 자주 바뀌니 '가격표'에서 최신 값을 확인하세요.
        </p>

        {brand && otherModels.length > 0 && (
          <>
            <SectionTitle>다른 모델</SectionTitle>
            <div className="flex flex-wrap gap-1.5">
              {otherModels.map((m) => (
                <a
                  key={m.name}
                  href={`https://www.dongchedi.com/search?keyword=${encodeURIComponent(`${brand.zh}${m.zh ?? m.name}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-full border border-gray-200 text-[13px] text-gray-700"
                >
                  {m.name}
                  {m.zh && <span className="ml-1 text-gray-400">{m.zh}</span>}
                </a>
              ))}
            </div>
          </>
        )}

        {/* 브랜드 */}
        <SectionTitle>브랜드별로 보기</SectionTitle>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {EV_BRANDS.map((b) => {
            const w = wordmark(b);
            return (
              <button
                key={b.id}
                onClick={() => goEv(b.id)}
                className={`text-left rounded-xl px-3 py-3 border transition hover:border-gray-300 ${b.id === brand?.id ? 'border-gray-900' : 'border-gray-100 bg-[#f8f9fa]'}`}
              >
                <div className={`font-black tracking-[-0.04em] leading-tight whitespace-nowrap ${w.length > 7 ? 'text-[12.5px]' : 'text-[15px]'}`} style={{ color: b.color }}>
                  {w}
                </div>
                <div className="mt-0.5 text-[12px] text-gray-500 truncate">{shortKo(b)}</div>
              </button>
            );
          })}
        </div>

        {/* 중국에서 전기차 사기 */}
        <SectionTitle>중국에서 전기차 사기</SectionTitle>
        <ol className="rounded-2xl bg-[#f6f7f9] p-4 sm:p-5 grid sm:grid-cols-2 gap-x-6 gap-y-4">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="shrink-0 w-7 h-7 rounded-full bg-gray-900 text-white text-[13px] font-bold flex items-center justify-center">{i + 1}</span>
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-gray-900">{step.title}</div>
                <p className="mt-0.5 text-[13.5px] text-gray-600 leading-relaxed">{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-2 grid sm:grid-cols-2 gap-2">
          <div className="rounded-xl border border-gray-100 px-4 py-3">
            <div className="text-[12px] font-semibold text-[#0f8a4b]">구매세</div>
            <div className="mt-0.5 text-[14px] text-gray-800 leading-snug">
              신에너지차는 2026~2027년 <b>구매세 절반 감면</b> (대당 최대 1.5만 위안)
            </div>
          </div>
          <button onClick={() => (window.location.hash = '/driver-license')} className="text-left rounded-xl border border-gray-100 px-4 py-3 hover:bg-gray-50">
            <div className="text-[12px] font-semibold text-[#2a6fb5]">운전면허</div>
            <div className="mt-0.5 flex items-center justify-between gap-2 text-[14px] text-gray-800 leading-snug">
              <span>
                <b>중국 운전면허</b>가 있어야 해요 · 필기 연습하기
              </span>
              <ChevronRight className="shrink-0 w-4 h-4 text-gray-400" />
            </div>
          </button>
        </div>

        {/* 자동차 정보 글 */}
        {articles.length > 0 && (
          <>
            <SectionTitle right={<button onClick={() => (window.location.hash = '/auto')} className="text-[13px] text-gray-500 flex items-center">전체 글 <ChevronRight className="w-4 h-4" /></button>}>
              차 살 때 읽어 볼 글
            </SectionTitle>
            <ul className="divide-y divide-gray-100">
              {articles.map((a) => (
                <li key={a.id}>
                  <button onClick={() => (window.location.hash = `/auto/${encodeURIComponent(a.id)}`)} className="w-full text-left py-3 flex items-center gap-3">
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-medium text-gray-900 leading-snug line-clamp-1">{a.title}</span>
                      <span className="block text-[12.5px] text-[#03a94d]">{a.sub}</span>
                    </span>
                    <ChevronRight className="shrink-0 w-4 h-4 text-gray-300" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* 한국어 상담 */}
        <section id="ev-consult" className="scroll-mt-20">
          <SectionTitle>한국어 상담</SectionTitle>
          {dealers.length ? (
            <ul className="rounded-2xl border border-gray-100 divide-y divide-gray-100">
              {dealers.map((d) => (
                <li key={d.id} className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
                  <AdLabel />
                  <span className="font-semibold text-gray-900">{d.dealer}</span>
                  {d.city && <span className="text-gray-500">{d.city}</span>}
                  {d.phone && (
                    <a href={`tel:${d.phone}`} className="flex items-center gap-1 text-[#1f4e8c]">
                      <Phone className="w-3.5 h-3.5" />
                      {d.phone}
                    </a>
                  )}
                  {d.wechat && <span className="text-gray-600">위챗 {d.wechat}</span>}
                  {d.link && (
                    <a href={d.link} target="_blank" rel="noopener noreferrer sponsored" className="flex items-center gap-1 text-[#1f4e8c]">
                      매장 보기
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl bg-gray-900 text-white px-4 py-4">
              <span className="shrink-0 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-[#5eead4]" />
              </span>
              <span className="flex-1 min-w-0 leading-snug">
                <span className="block text-[15px] font-bold">한국어로 상담할 수 있는 매장</span>
                <span className="block text-[12.5px] text-white/60">지역별 매장을 연결하고 있어요</span>
              </span>
            </div>
          )}
        </section>

        {credits.length > 0 && (
          <p className="mt-6 text-[11px] text-gray-400 leading-relaxed">
            사진:{' '}
            {credits.map((p, i) => (
              <span key={p.id}>
                {i > 0 && ' · '}
                {p.name}{' '}
                <a href={p.credit!.url} target="_blank" rel="noopener noreferrer" className="underline">
                  {p.credit!.author}
                </a>{' '}
                ({p.credit!.license})
              </span>
            ))}{' '}
            / Wikimedia Commons
          </p>
        )}
      </div>

      {playing && <VideoModal bv={playing.bv} title={playing.title} onClose={() => setPlaying(null)} />}
    </div>
  );
}
