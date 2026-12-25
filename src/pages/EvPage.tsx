// 전기차 (#/ev, 브랜드 페이지는 #/ev/byd)
// 구성: 첫 화면 → 목적별 추천 → 브랜드 → 모델(최신 가격 링크) → 중국에서 전기차 사기 → 한국어 상담
// 가짜 로고 대신 브랜드 글자(워드마크), 차 사진 대신 차종 그림(브랜드 색). 광고주 차는 맨 위에
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronRight, ExternalLink, MessageCircle, Phone } from 'lucide-react';
import { EV_BRANDS, activeAutoAds, brandById, goEv, type CarType, type EvBrand, type EvModel } from '../data/autoAds';
import { AdLabel, SponsorCard } from '../components/AutoAds';
import { CarArt, carSearchUrl, shortKo, wordmark } from '../components/EvArt';

const TYPES: ('전체' | CarType)[] = ['전체', '세단', 'SUV', '소형', 'MPV'];

// 목적별 추천 (브랜드 소개 글을 바탕으로 고름)
const PICKS: { title: string; desc: string; items: [string, string][] }[] = [
  { title: '한국 브랜드로 편하게', desc: '한국어 상담 매장을 찾기 쉬워요', items: [['hyundai', 'IONIQ 5'], ['hyundai', 'ELEXIO'], ['kia', 'EV5']] },
  { title: '작고 부담 없는 차', desc: '시내 출퇴근·장보기용', items: [['byd', 'Seagull'], ['geely', 'Xingyuan (EX2)']] },
  { title: '가족용 큰 차', desc: '넓은 실내, 주행거리 연장형도 있어요', items: [['liauto', 'L6'], ['liauto', 'MEGA'], ['byd', 'Sealion 07']] },
  { title: '충전 대신 배터리 교환', desc: '교환소에서 몇 분이면 끝나요', items: [['nio', 'ET5'], ['nio', 'ES6']] },
  { title: '스마트·운전 보조', desc: '자율주행 기능을 내세우는 브랜드', items: [['xpeng', 'G6'], ['xiaomi', 'SU7']] },
];

const STEPS: { title: string; desc: string }[] = [
  { title: '고르고 시승하기', desc: '매장에서 시승해 보세요. 같은 차도 트림마다 가격·주행거리가 달라요.' },
  { title: '계약하기', desc: '여권과 거류허가증이 필요해요. 할부는 외국인 조건이 까다로울 수 있어요.' },
  { title: '보험 · 번호판', desc: '보험에 든 뒤 차량관리소에서 등록해요. 전기차는 초록 번호판이고, 규정은 도시마다 달라요.' },
  { title: '충전 준비', desc: '집 충전기는 주차 자리와 관리사무소(物业) 동의가 필요할 수 있어요. 밖에서는 特来电·星星充电 같은 충전 앱을 써요.' },
];

const readBrand = () => {
  const h = window.location.hash.replace(/^#/, '');
  return h.startsWith('/ev/') ? decodeURIComponent(h.slice(4)) : null;
};

const findModel = (brandId: string, name: string) => {
  const b = brandById(brandId);
  const m = b?.models.find((x) => x.name === name);
  return b && m ? { b, m } : null;
};

function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mt-8 mb-3 flex items-end justify-between gap-3">
      <h3 className="text-[18px] sm:text-[20px] font-bold text-gray-900 tracking-[-0.03em]">{children}</h3>
      {right}
    </div>
  );
}

function ModelCard({ b, m, showBrand, onOpen }: { b: EvBrand; m: EvModel; showBrand: boolean; onOpen: () => void }) {
  return (
    <div className="group rounded-2xl bg-white border border-gray-100 overflow-hidden transition hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)]">
      <button onClick={onOpen} className="block w-full text-left active:scale-[0.99] transition">
        <div className="relative aspect-[16/10] flex items-end justify-center px-3 pb-2" style={{ background: `linear-gradient(160deg, ${b.color}17, #f8fafc 72%)` }}>
          <span className="absolute top-2.5 left-3 rounded-full bg-white/80 px-2 py-0.5 text-[10.5px] font-semibold text-gray-500">{m.type}</span>
          <CarArt type={m.type} color={b.color} className="w-[92%] transition-transform duration-300 group-hover:-translate-y-0.5" />
        </div>
        <div className="px-3 pt-2.5">
          {showBrand && (
            <div className="text-[11px] font-black tracking-[-0.02em] truncate" style={{ color: b.color }}>
              {wordmark(b)}
            </div>
          )}
          <div className="text-[16px] font-bold text-gray-900 tracking-[-0.02em] leading-snug truncate">{m.name}</div>
          <div lang="zh-CN" className="text-[12.5px] text-gray-500 truncate">
            {m.zh ?? shortKo(b)}
          </div>
        </div>
      </button>
      <a
        href={carSearchUrl(b, m)}
        target="_blank"
        rel="noopener noreferrer"
        className="mx-3 mt-2 mb-3 flex items-center justify-between rounded-lg bg-gray-50 px-2.5 py-1.5 text-[12px] text-gray-600 hover:bg-gray-100"
      >
        최신 가격·제원
        <ArrowUpRight className="w-3.5 h-3.5 text-gray-400" />
      </a>
    </div>
  );
}

export function EvPage({ onBack }: { onBack: () => void }) {
  const [brandId, setBrandId] = useState<string | null>(readBrand);
  const [type, setType] = useState<(typeof TYPES)[number]>('전체');
  useEffect(() => {
    const on = () => {
      setBrandId(readBrand());
      setType('전체');
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const brand = brandById(brandId);
  const ads = activeAutoAds().filter((a) => !brand || a.brand === brand.id);
  const sponsored = new Set(activeAutoAds().map((a) => a.brand));
  const brands = brand ? [brand] : [...EV_BRANDS].sort((a, b) => Number(sponsored.has(b.id)) - Number(sponsored.has(a.id)));
  const cars = brands.flatMap((b) => b.models.map((m) => ({ b, m }))).filter(({ m }) => type === '전체' || m.type === type);
  const usedTypes = new Set(brands.flatMap((b) => b.models.map((m) => m.type)));
  const dealers = ads.filter((a) => a.dealer || a.phone || a.wechat || a.link);
  const modelCount = EV_BRANDS.reduce((n, b) => n + b.models.length, 0);
  const scrollToConsult = () => document.getElementById('ev-consult')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="min-h-screen bg-[#f6f7f9] pb-16">
      <div className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-4xl mx-auto h-14 px-3 flex items-center gap-2">
          <button onClick={brand ? () => goEv() : onBack} aria-label="뒤로" className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[17px] font-bold text-gray-900 tracking-[-0.02em]">{brand ? `${shortKo(brand)} 전기차` : '전기차'}</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4">
        {brand ? (
          <>
            {/* 브랜드 바꾸기 */}
            <div className="pt-3 -mx-4 px-4 flex gap-1.5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
              <button onClick={() => goEv()} className="shrink-0 px-3.5 py-1.5 rounded-full text-[13.5px] text-gray-600 bg-white border border-gray-200">
                전체
              </button>
              {EV_BRANDS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => goEv(b.id)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13.5px] whitespace-nowrap border ${b.id === brand.id ? 'bg-gray-900 border-gray-900 text-white font-semibold' : 'bg-white border-gray-200 text-gray-600'}`}
                >
                  {shortKo(b)}
                </button>
              ))}
            </div>

            {/* 브랜드 소개: 큰 글자 + 대표 차 그림 */}
            <section className="mt-3 relative overflow-hidden rounded-3xl bg-white border border-gray-100 p-5 sm:p-8">
              <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(110% 90% at 100% 0%, ${brand.color}24, transparent 62%)` }}></div>
              <div className="relative sm:flex sm:items-end sm:gap-6">
                <div className="sm:flex-1">
                  <div className="text-[34px] sm:text-[46px] font-black tracking-[-0.045em] leading-none" style={{ color: brand.color }}>
                    {wordmark(brand)}
                  </div>
                  <div className="mt-2 text-[14px] text-gray-500">
                    {shortKo(brand)} · <span lang="zh-CN">{brand.zh}</span> · {brand.country} 브랜드
                  </div>
                  <p className="mt-3 text-[15px] sm:text-base text-gray-800 leading-relaxed">{brand.note}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {brand.models.map((m) => (
                      <span key={m.name} className="rounded-full bg-gray-100 px-2.5 py-1 text-[12.5px] text-gray-700">
                        {m.name}
                      </span>
                    ))}
                  </div>
                </div>
                <CarArt type={brand.models[0].type} color={brand.color} className="mt-4 sm:mt-0 w-full sm:w-[46%]" />
              </div>
            </section>
          </>
        ) : (
          <>
            {/* 첫 화면 */}
            <section className="mt-4 relative overflow-hidden rounded-3xl bg-[#0b1220] text-white p-6 sm:p-10">
              <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(90%_80%_at_85%_10%,rgba(56,189,248,0.3),transparent_60%),radial-gradient(70%_70%_at_0%_100%,rgba(34,197,94,0.2),transparent_60%)]"></div>
              <div className="relative sm:max-w-[52%]">
                <div className="text-[12px] font-semibold tracking-[0.2em] text-sky-300">EV GUIDE · CHINA</div>
                <h2 className="mt-2 text-[27px] sm:text-[36px] font-bold leading-[1.2] tracking-[-0.035em]">
                  중국에서 타는 전기차,
                  <br />
                  한눈에 골라 보세요
                </h2>
                <div className="mt-4 flex gap-5">
                  {[
                    [EV_BRANDS.length, '브랜드'],
                    [modelCount, '대표 모델'],
                    [PICKS.length, '목적별 추천'],
                  ].map(([n, label]) => (
                    <div key={label}>
                      <div className="text-[22px] font-bold leading-none">{n}</div>
                      <div className="mt-1 text-[12px] text-white/55">{label}</div>
                    </div>
                  ))}
                </div>
              </div>
              <CarArt type="세단" color="#e2e8f0" className="relative mt-5 w-[82%] sm:w-[48%] ml-auto -mr-3 sm:absolute sm:right-8 sm:bottom-6 sm:mt-0" />
            </section>

            {/* 목적별 추천 */}
            <SectionTitle>이런 차를 찾는다면</SectionTitle>
            <div className="-mx-4 px-4 flex gap-2.5 overflow-x-auto pb-1 snap-x" style={{ scrollbarWidth: 'none' }}>
              {PICKS.map((pick) => {
                const first = findModel(pick.items[0][0], pick.items[0][1]);
                return (
                  <div key={pick.title} className="snap-start shrink-0 w-[230px] rounded-2xl bg-white border border-gray-100 p-4">
                    {first && (
                      <div className="h-[72px] flex items-end justify-center rounded-xl mb-3" style={{ background: `linear-gradient(160deg, ${first.b.color}17, #f8fafc 75%)` }}>
                        <CarArt type={first.m.type} color={first.b.color} className="w-[78%]" />
                      </div>
                    )}
                    <div className="text-[15.5px] font-bold text-gray-900 tracking-[-0.02em]">{pick.title}</div>
                    <div className="mt-0.5 text-[12.5px] text-gray-500">{pick.desc}</div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {pick.items.map(([bid, name]) => (
                        <button key={bid + name} onClick={() => goEv(bid)} className="rounded-full border border-gray-200 px-2.5 py-1 text-[12.5px] text-gray-700 hover:border-gray-400">
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 브랜드 */}
            <SectionTitle>브랜드</SectionTitle>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {brands.map((b) => {
                const w = wordmark(b);
                return (
                  <button
                    key={b.id}
                    onClick={() => goEv(b.id)}
                    className={`text-left rounded-2xl bg-white px-3 py-3.5 border transition hover:shadow-md active:scale-[0.98] ${sponsored.has(b.id) ? 'border-[#03c75a]' : 'border-gray-100'}`}
                  >
                    <div className={`font-black tracking-[-0.04em] leading-tight whitespace-nowrap ${w.length > 7 ? 'text-[12.5px] sm:text-[14px]' : 'text-[15px] sm:text-[16px]'}`} style={{ color: b.color }}>
                      {w}
                    </div>
                    <div className="mt-1 text-[12px] text-gray-500 truncate">{shortKo(b)}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* 광고주 차 (맨 위 고정) */}
        {ads.map((ad) => (
          <SponsorCard key={ad.id} ad={ad} big />
        ))}

        {/* 모델 */}
        <SectionTitle
          right={
            usedTypes.size > 1 && (
              <div className="inline-flex rounded-full bg-gray-200/70 p-0.5">
                {TYPES.filter((t) => t === '전체' || usedTypes.has(t)).map((t) => (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-full text-[12.5px] sm:text-[13px] transition ${type === t ? 'bg-white text-gray-900 font-semibold shadow-sm' : 'text-gray-500'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )
          }
        >
          {brand ? '대표 모델' : '모델'}
        </SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {cars.map(({ b, m }) => (
            <ModelCard key={b.id + m.name} b={b} m={m} showBrand={!brand} onOpen={brand ? scrollToConsult : () => goEv(b.id)} />
          ))}
          {cars.length === 0 && <p className="col-span-full py-8 text-center text-[14px] text-gray-500">이 차종은 아직 없어요.</p>}
        </div>
        <p className="mt-2.5 text-[12px] text-gray-400">그림은 차종을 나타낸 그림이에요. 가격·주행거리는 트림과 매장마다 달라요. '최신 가격·제원'은 중국 자동차 사이트 懂车帝로 연결돼요.</p>

        {/* 중국에서 전기차 사기 */}
        <SectionTitle>중국에서 전기차 사기</SectionTitle>
        <div className="rounded-3xl bg-white border border-gray-100 p-4 sm:p-6">
          <ol className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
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
          <div className="mt-5 grid sm:grid-cols-2 gap-2">
            <div className="rounded-2xl bg-[#f0f9f4] px-4 py-3">
              <div className="text-[12px] font-semibold text-[#0f7a43]">구매세</div>
              <div className="mt-0.5 text-[14px] text-gray-800 leading-snug">
                신에너지차는 2026~2027년 <b>구매세 절반 감면</b> (대당 최대 1.5만 위안)
              </div>
            </div>
            <button onClick={() => (window.location.hash = '/driver-license')} className="text-left rounded-2xl bg-[#eef5fd] px-4 py-3 hover:bg-[#e3eefb]">
              <div className="text-[12px] font-semibold text-[#2a6fb5]">운전면허</div>
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[14px] text-gray-800 leading-snug">
                <span>
                  운전하려면 <b>중국 운전면허</b>가 필요해요 · 필기 연습하기
                </span>
                <ChevronRight className="shrink-0 w-4 h-4 text-gray-400" />
              </div>
            </button>
          </div>
        </div>

        {/* 한국어 상담 */}
        <section id="ev-consult" className="scroll-mt-20">
          <SectionTitle>한국어 상담</SectionTitle>
          {dealers.length ? (
            <ul className="rounded-2xl bg-white border border-gray-100 divide-y divide-gray-100">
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
                <MessageCircle className="w-5 h-5 text-sky-300" />
              </span>
              <span className="flex-1 min-w-0 leading-snug">
                <span className="block text-[15px] font-bold">한국어로 상담할 수 있는 매장</span>
                <span className="block text-[12.5px] text-white/60">지역별 매장을 연결하고 있어요</span>
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
