// AI 기사 공통 부분: 핵심 요약 상자 · 출처 상자 (중국소식 상세, 증권 기사 창에서 같이 씀)
// 순서: 제목 → 핵심 요약 → 기사 내용 → 출처
import { ExternalLink } from 'lucide-react';

export interface KeyPoint {
  label: string;
  text: string;
}

// 예전 기사(핵심 요약 항목이 없는 것)는 요약 문장을 나눠 항목으로 씀
function pointsOf(keyPoints: KeyPoint[] | undefined, summary: string | undefined): KeyPoint[] {
  if (keyPoints?.length) return keyPoints;
  return (summary || '')
    .split(/(?<=[.!?다요])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 4)
    .map((text) => ({ label: '', text }));
}

// 문장 끝 "~했다/한다" 를 떼어 개조식으로 짧게 (예: "…수요를 제시했다." → "…수요를 제시")
function brief(text: string) {
  return text
    .trim()
    .replace(/\.$/, '')
    .replace(/(하기로 했다|했습니다|합니다|했다|한다|된다|됐다|됩니다)$/, '')
    .trim();
}

// 칸마다 가장 앞의 숫자(단위 포함)를 크게 보여 줌
const NUM = /\d[\d,.]*\s*(?:만|억|천)?\s*(?:여\s*)?(?:개|명|위안|元|원|달러|%|곳|건|배|톤|가구|차례|학급|년|월|일)|\d{2,}[\d,.]*/;
const headline = (text: string) => text.match(NUM)?.[0].replace(/\s+/g, ' ').trim();

// 기사 사진이 없을 때 분류에 맞는 사진
const UNS = (id: string) => `https://images.unsplash.com/${id}?w=800&h=450&fit=crop`;
const FALLBACK: [RegExp, string][] = [
  [/교육|학교|입시|유학/, 'photo-1524178232363-1fb2b075b655'],
  [/교통|자동차|운전/, 'photo-1494976388531-d1058494cdd8'],
  [/금융|결제|증권|은행|물가/, 'photo-1601597111158-2fceff292cdc'],
];
const fallbackImage = (tag?: string) => UNS(FALLBACK.find(([re]) => re.test(tag || ''))?.[1] || 'photo-1460317442991-0ec209397118');

/** 핵심 요약: 슬라이드처럼 (위 사진 + 번호 붙은 칸) */
export function KeyPointsBox({ keyPoints, summary, image, tag }: { keyPoints?: KeyPoint[]; summary?: string; image?: string; tag?: string }) {
  const points = pointsOf(keyPoints, summary).slice(0, 5);
  if (!points.length) return null;
  const img = image || fallbackImage(tag);
  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_8px_rgba(15,23,42,0.06)]">
      <div className="relative h-40 sm:h-52 bg-gradient-to-br from-[#0f1b33] to-[#1d3a6b]">
        <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
        <div className="absolute left-4 right-4 bottom-3 sm:left-5 sm:bottom-4 text-white">
          <div className="text-[11.5px] font-medium tracking-wide text-white/75">
            sinaview 뉴스{tag ? ` · ${tag}` : ''}
          </div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <h2 className="text-[19px] sm:text-[21px] font-extrabold">핵심 요약</h2>
            <span className="text-[13px] text-white/80">{points.length}가지</span>
          </div>
        </div>
      </div>
      {/* 휴대폰: 줄마다 왼쪽 큰 숫자 + 오른쪽 설명 / 컴퓨터: 3칸 카드 */}
      <ol className="grid sm:grid-cols-3 gap-2 p-3">
        {points.map((p, i) => {
          const big = headline(p.text);
          const label = p.label || `포인트 ${i + 1}`;
          return (
            <li key={i} className="flex items-start gap-3 sm:block rounded-xl bg-slate-50 px-3.5 py-3">
              <div className="w-[104px] shrink-0 sm:w-auto">
                <div className="text-[12px] font-medium text-slate-500">{label}</div>
                {big && <div className="mt-0.5 text-[20px] sm:text-[23px] font-extrabold tracking-tight text-slate-900 leading-tight">{big}</div>}
              </div>
              <p className={`text-[14px] sm:text-[13.5px] text-slate-700 leading-snug sm:mt-1 ${big ? '' : 'font-medium text-slate-900'}`}>{brief(p.text)}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const fullDate = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  if (!d || !Number.isFinite(d.getTime())) return '';
  const c = new Date(d.getTime() + 8 * 3600 * 1000); // 중국 시간
  return `${c.getUTCFullYear()}.${c.getUTCMonth() + 1}.${c.getUTCDate()}`;
};

/** 출처: 언론사(원문 이름) · 원문 제목 · 날짜 · 원문 링크 + AI 작성 안내 */
export function SourceBox({
  source,
  sourceOriginal,
  originalTitle,
  url,
  date,
  note,
}: {
  source: string;
  sourceOriginal?: string;
  originalTitle?: string;
  url?: string;
  date?: string;
  note: string;
}) {
  const name = sourceOriginal && sourceOriginal !== source ? `${source} (${sourceOriginal})` : source;
  return (
    <div className="mt-6 rounded-xl bg-gray-50 px-4 py-3.5 text-[13px] text-gray-600 leading-relaxed">
      <div className="font-semibold text-gray-800">출처</div>
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-gray-400">언론사</dt>
        <dd className="text-gray-800">{name}</dd>
        {originalTitle && (
          <>
            <dt className="text-gray-400">원문 제목</dt>
            <dd className="text-gray-800 break-words">{originalTitle}</dd>
          </>
        )}
        {fullDate(date) && (
          <>
            <dt className="text-gray-400">보도일</dt>
            <dd className="text-gray-800">{fullDate(date)}</dd>
          </>
        )}
      </dl>
      {url && /^https?:\/\//.test(url) && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-blue-600 font-medium">
          원문 보기 <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
      <p className="mt-2 text-[12px] text-gray-400">{note}</p>
    </div>
  );
}
