// AI 기사 공통 부분: 핵심 요약 상자 · 출처 상자 (중국소식 상세, 증권 기사 창에서 같이 씀)
// 순서: 제목 → 핵심 요약 → 기사 내용 → 출처
import { ExternalLink, Music } from 'lucide-react';
import { useBgm } from './StorySlides';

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

/** 핵심 요약: 위 사진 + 번호 붙은 2칸 카드 (번호 → 항목 → 큰 숫자 → 설명 순으로 읽힘)
 *  noPhoto: 위에 슬라이드(사진·음악)가 따로 있을 때 사진 머리 부분을 빼고 카드만 */
export function KeyPointsBox({ keyPoints, summary, image, tag, music, noPhoto }: { keyPoints?: KeyPoint[]; summary?: string; image?: string; tag?: string; music?: string; noPhoto?: boolean }) {
  const bgm = useBgm(music || '/audio/story-bgm.mp3', !noPhoto); // 열자마자 켜짐 (위 슬라이드가 음악을 맡으면 끔) · 사진이 있으면 오른쪽 아래 '음악 켜기' 버튼
  const points = pointsOf(keyPoints, summary).slice(0, 5);
  if (!points.length) return null;
  const img = image || fallbackImage(tag);
  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_8px_rgba(15,23,42,0.06)]">
      {noPhoto && (
        <div className="flex items-center gap-2 px-4 pt-4">
          <h2 className="text-[16px] font-extrabold text-gray-900">핵심 요약</h2>
          <span className="rounded-full bg-[#ffd43b] px-2 py-0.5 text-[12px] font-bold leading-none text-[#1a1a1a]">{points.length}가지</span>
          <span className="ml-auto text-[12px] font-medium text-slate-500">sinaview 뉴스{tag ? ` · ${tag}` : ''}</span>
        </div>
      )}
      {!noPhoto && (
      <div className="relative h-40 sm:h-52 bg-gradient-to-br from-[#0f1b33] to-[#1d3a6b]">
        <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
        <div className="absolute left-4 right-24 bottom-3 sm:left-5 sm:bottom-4 text-white">
          <div className="text-[11.5px] font-medium tracking-wide text-white/75">
            sinaview 뉴스{tag ? ` · ${tag}` : ''}
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <h2 className="text-[19px] sm:text-[21px] font-extrabold">핵심 요약</h2>
            <span className="rounded-full bg-[#ffd43b] px-2 py-0.5 text-[12px] font-bold leading-none text-[#1a1a1a]">{points.length}가지</span>
          </div>
        </div>
        {/* 비자 슬라이드와 같은 모양·같은 자리 (오른쪽 아래) */}
        <button
          onClick={bgm.toggle}
          className={`absolute right-3 bottom-3 z-10 h-8 px-3 rounded-full flex items-center gap-1.5 text-[12.5px] font-medium ${bgm.on ? 'bg-white text-gray-900' : 'bg-black/35 text-white'}`}
        >
          <Music className="w-3.5 h-3.5" />
          {bgm.on ? '음악 끄기' : '음악 켜기'}
        </button>
      </div>
      )}
      {/* 휴대폰: 한 줄에 하나 / 컴퓨터: 2칸 카드 — 번호·항목·큰 숫자·설명 순서가 늘 같음 */}
      <ol className="grid gap-2 p-3 sm:grid-cols-2">
        {points.map((p, i) => {
          const big = headline(p.text);
          const label = p.label || `포인트 ${i + 1}`;
          return (
            <li key={i} className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0f1b33] text-[12px] font-bold text-white">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold text-slate-500">{label}</div>
                {big && <div className="mt-0.5 text-[21px] sm:text-[22px] font-extrabold tracking-tight text-[#0f1b33] leading-tight">{big}</div>}
                <p className={`mt-0.5 text-[14px] leading-snug text-slate-700 ${big ? '' : 'font-semibold text-slate-900'}`}>{brief(p.text)}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** AI 기사 맨 위 큰 사진 (오른쪽 아래 '음악 켜기' 버튼) — 사진 아래에 요약·기사가 이어짐 */
export function ArticleHero({ image, music, tag }: { image?: string; music?: string; tag?: string }) {
  const bgm = useBgm(music || '/audio/story-bgm.mp3', !!image); // 열자마자 켜짐
  if (!image) return null;
  return (
    <div className="relative mt-4 w-full aspect-video overflow-hidden rounded-xl bg-gray-900">
      <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      <div className="absolute left-4 bottom-3 text-[12px] font-medium text-white/85">sinaview 뉴스{tag ? ` · ${tag}` : ''}</div>
      <button
        onClick={bgm.toggle}
        data-sv-bgm
        className={`absolute right-3 bottom-3 z-10 h-8 px-3 rounded-full flex items-center gap-1.5 text-[12.5px] font-medium ${bgm.on ? 'bg-white text-gray-900' : 'bg-black/45 text-white'}`}
      >
        <Music className="w-3.5 h-3.5" />
        {bgm.on ? '음악 끄기' : '음악 켜기'}
      </button>
    </div>
  );
}

// 주요 문장 강조용 숫자+단위 (예: 30분·20%·100만 위안·3시간)
const KEY_NUM = /\d[\d,.]*\s*(?:만|억|천)?\s*(?:여\s*)?(?:개|명|위안|원|달러|%|곳|건|배|톤|가구|차례|학급|분|시간|년|월|일|차|회|등)/g;
const normSpace = (s: string) => s.replace(/\s+/g, ' ').trim();

function keyTokens(keyPoints?: KeyPoint[]) {
  const set = new Set<string>();
  for (const p of keyPoints || []) {
    for (const m of (p.text || '').matchAll(KEY_NUM)) set.add(normSpace(m[0]));
  }
  return [...set];
}

const sentencesOf = (paragraph: string) => paragraph.split(/(?<=[.!?])\s+/).filter((s) => s.trim());

/** 기사 본문: 주요 문장만 노란색·굵게 강조 (문단 사이 줄바꿈 유지) */
export function HighlightedText({ text, keyPoints, className = '' }: { text: string; keyPoints?: KeyPoint[]; className?: string }) {
  const tokens = keyTokens(keyPoints);
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  let budget = 4; // 강조할 문장은 전체 4개까지
  return (
    <div className={className}>
      {paragraphs.map((para, pi) => {
        let marked = false;
        const sentences = sentencesOf(para);
        return (
          <p key={pi} className="mt-3 first:mt-0">
            {sentences.map((s, si) => {
              const norm = normSpace(s);
              const hit = tokens.some((t) => norm.includes(t));
              const nums = norm.match(KEY_NUM)?.length || 0;
              const pick = !marked && budget > 0 && (hit || (!tokens.length && nums >= 1));
              if (pick) { marked = true; budget -= 1; }
              return (
                <span key={si}>
                  {si > 0 && ' '}
                  {pick ? (
                    <mark className="box-decoration-clone rounded-[3px] bg-[#fff0a8] px-0.5 font-bold text-gray-900">{s}</mark>
                  ) : (
                    s
                  )}
                </span>
              );
            })}
          </p>
        );
      })}
    </div>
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
