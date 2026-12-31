// 비자/서류 · 교육 · 자동차 · 중국소식 게시판 화면 (네이버 모바일 목록과 비슷한 구성)
// - 목록: 위쪽 밑줄 탭(하위 분류) → 첫 글은 큰 사진 → 나머지는 "글 왼쪽 · 사진 오른쪽" 한 줄씩
// - 상세: 홈·목록에서 누른 바로 그 글, "목록" 누르면 같은 분류 목록으로
// - 홈 섹션(BoardSection)도 같은 데이터·같은 줄 모양을 써서 목록과 상세가 어긋나지 않음
import { useEffect, useMemo, useRef, useState, type ReactNode, Fragment } from 'react';
import { ArrowLeft, Search, X, ChevronRight, Sparkles, Lightbulb, AlertTriangle, ThumbsUp, MessageCircle, Share2, Eye, MapPin, MessagesSquare, Fuel, Wallet, CheckCircle2, Ticket, Camera, FileText, Download, ExternalLink, Globe } from 'lucide-react';
import { fetchBoardStats, recordBoardView, toggleBoardLike, type BoardStats } from '../../utils/community';
import { CommentSection } from '../CommentSection';
import { KeyPointsBox, HighlightedText, SourceBox, ArticleHero } from '../ArticleParts';
import { Marked } from '../PostMedia';
import { BOARD_META, boardDate, useBoardItems, type BoardItem, type BoardKey } from '../../utils/portalBoards';
import { StorySlides } from '../StorySlides';
import type { GuideBlock, GuideStep } from '../../data/portalGuides';

/** 사이트 안 링크: 'visa:글id' 처럼 다른 게시판 글, 또는 'driverlicense' 같은 페이지 */
export type BoardLinkHandler = (target: string) => void;

const big = (url?: string) => url?.replace('w=400&h=250', 'w=800&h=450');

// 목록·검색에는 굵은 글씨(**)·형광펜(==) 기호를 빼고 보여 줌
const plain = (t?: string) => (t || '').replace(/\*\*|==/g, '');

// ───────── 목록 한 줄 ─────────
export function BoardRow({ item, onOpen, showSub = true }: { item: BoardItem; onOpen: (item: BoardItem) => void; showSub?: boolean }) {
  return (
    <button onClick={() => onOpen(item)} className="w-full text-left flex gap-3 py-3.5 border-b border-gray-100 last:border-b-0 active:bg-gray-50">
      <div className="flex-1 min-w-0">
        <h3 className="text-[15px] sm:text-[16px] font-medium text-gray-900 leading-snug line-clamp-2">{item.title}</h3>
        {item.summary && <p className={`mt-1 text-[13.5px] text-gray-600 leading-snug ${item.thumb ? 'line-clamp-1' : 'line-clamp-2'}`}>{plain(item.summary)}</p>}
        <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-gray-500 min-w-0">
          {showSub && <span className="shrink-0 text-[#03a94d] font-medium">{item.sub}</span>}
          {showSub && <span className="shrink-0 text-gray-300">·</span>}
          {item.ai && <Sparkles className="shrink-0 w-3 h-3 text-teal-600" />}
          <span className="truncate">{item.source}</span>
          <span className="shrink-0 text-gray-300">·</span>
          <span className="shrink-0">{boardDate(item.date, !!item.ai)}</span>
        </div>
      </div>
      {item.thumb && <img src={item.thumb} alt="" loading="lazy" className="shrink-0 w-[96px] h-[66px] sm:w-[120px] sm:h-[80px] object-cover rounded-md bg-gray-100" />}
    </button>
  );
}

// ───────── 첫 글 (큰 사진) ─────────
function Headline({ item, onOpen }: { item: BoardItem; onOpen: (item: BoardItem) => void }) {
  return (
    <button onClick={() => onOpen(item)} className="w-full text-left pt-1 pb-4 border-b border-gray-100 active:opacity-90">
      <img src={big(item.thumb)} alt="" className="w-full aspect-[16/9] md:aspect-[21/9] object-cover rounded-lg bg-gray-100" />
      <div className="mt-2.5 text-[12.5px] text-[#03a94d] font-medium">{item.sub}</div>
      <h3 className="mt-0.5 text-[18px] sm:text-[19px] font-bold text-gray-900 leading-snug line-clamp-2 tracking-[-0.03em]">{item.title}</h3>
      {item.summary && <p className="mt-1 text-[13.5px] text-gray-600 leading-snug line-clamp-2">{plain(item.summary)}</p>}
    </button>
  );
}

// 눈에 띄게 조금 굵게 쓰는 하위 분류 (교육: 한국학교·국제학교)
const STRONG_SUBS = new Set(['한국학교', '국제학교']);

// ───────── 밑줄 탭 (하위 분류) ─────────
// 하위 분류 탭 글씨 (강조 분류는 빨간 글씨 + 빨간 점)
function tabTone(sub: string, active: string, hot?: string[]) {
  if (hot?.includes(sub)) return sub === active ? 'border-[#e5322d] text-[#e5322d] font-bold' : 'border-transparent text-[#e5322d] font-semibold';
  if (sub === active) return 'border-gray-900 text-gray-900 font-bold';
  return STRONG_SUBS.has(sub) ? 'border-transparent text-gray-800 font-semibold' : 'border-transparent text-gray-500';
}
function TabLabel({ sub, hot }: { sub: string; hot?: string[] }) {
  return (
    <>
      {sub}
      {sub === hot?.[0] && <span className="ml-0.5 inline-block w-1.5 h-1.5 rounded-full bg-[#e5322d] align-top"></span>}
    </>
  );
}

function SubTabs({ subs, active, onPick, hot }: { subs: string[]; active: string; onPick: (sub: string) => void; hot?: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-on="1"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active]);
  return (
    <div ref={ref} className="flex gap-5 overflow-x-auto scrollbar-hide px-4 border-b border-gray-200 bg-white" style={{ scrollbarWidth: 'none' }}>
      {['전체', ...subs].map((sub) => (
        <button
          key={sub}
          data-on={sub === active ? '1' : '0'}
          onClick={() => onPick(sub)}
          className={`shrink-0 py-3 text-[15px] whitespace-nowrap border-b-2 -mb-px ${tabTone(sub, active, hot)}`}
        >
          <TabLabel sub={sub} hot={hot} />
        </button>
      ))}
    </div>
  );
}

// ───────── 상세 본문 블록 ─────────
// 따라 하기 단계의 화면 사진. 이름만 쓰면 public/fuel/<이름>.webp, 파일이 없으면 '사진 준비 중' 자리를 보여 줌
// 누르면 크게 보기
function StepShot({ img, title }: { img: string; title: string }) {
  const src = /^(https?:|\/)/.test(img) ? img : `${import.meta.env.BASE_URL}fuel/${img}.webp`;
  const [ok, setOk] = useState(true);
  const [big, setBig] = useState(false);
  useEffect(() => setOk(true), [src]);
  if (!ok)
    return (
      <span className="shrink-0 w-24 h-44 rounded-lg border-2 border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center gap-1 text-gray-400">
        <Camera className="w-5 h-5" />
        <span className="text-[11px] leading-tight text-center">화면 사진
          <br />
          준비 중
        </span>
      </span>
    );
  return (
    <>
      <button onClick={() => setBig(true)} className="shrink-0" aria-label={`${title} 사진 크게 보기`}>
        <img src={src} alt={title} onError={() => setOk(false)} loading="lazy" className="w-24 h-44 object-cover object-top rounded-lg border border-gray-200 bg-gray-50" />
      </button>
      {big && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4" onClick={() => setBig(false)}>
          <img src={src} alt={title} className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </>
  );
}

const STEP_ICONS: Record<NonNullable<GuideStep['icon']>, typeof MapPin> = { map: MapPin, talk: MessagesSquare, pump: Fuel, pay: Wallet, done: CheckCircle2, search: Search, ticket: Ticket };

// 단계 안 "관련 서류" 칸: 양식 내려받기 + 작성 예시 사진 + 작성 방법 (자료가 없으면 준비 중 자리)
function StepDocBox({ doc }: { doc: NonNullable<GuideStep['doc']> }) {
  return (
    <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50/70 p-3">
      <div className="flex items-start gap-2">
        <FileText className="shrink-0 w-4 h-4 mt-0.5 text-gray-500" />
        <div className="min-w-0">
          <div className="text-[12px] font-medium text-gray-500">관련 서류</div>
          <div className="text-[14.5px] font-bold text-gray-900 leading-snug">
            {doc.name}
            {doc.zh && <span lang="zh-CN" className="ml-1.5 font-medium text-gray-500">{doc.zh}</span>}
          </div>
        </div>
      </div>
      <div className="mt-2.5 flex flex-col sm:flex-row gap-3">
        {doc.img && (
          <a href={doc.img} target="_blank" rel="noopener noreferrer" className="shrink-0 sm:w-52">
            <img src={doc.img} alt={`${doc.name} 작성 예시`} loading="lazy" className="w-full rounded-md border border-gray-200 bg-white" />
            <span className="mt-1 block text-[12px] text-gray-500">작성 예시 · 누르면 크게</span>
          </a>
        )}
        <div className="min-w-0 flex-1">
          {doc.how && (
            <ul className="space-y-1 text-[13.5px] text-gray-700 leading-snug">
              {doc.how.map((h) => (
                <li key={h} className="flex gap-1.5">
                  <span className="text-gray-400">·</span>
                  <span><Marked text={h} /></span>
                </li>
              ))}
            </ul>
          )}
          {doc.file ? (
            <a href={doc.file} target="_blank" rel="noopener noreferrer" download className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-gray-300 text-[13px] font-semibold text-gray-800 hover:bg-gray-100">
              <Download className="w-3.5 h-3.5" /> 양식 내려받기
            </a>
          ) : (
            <span className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-dashed border-gray-300 text-[13px] text-gray-400">
              <Download className="w-3.5 h-3.5" /> 양식 준비 중
            </span>
          )}
          {doc.file && doc.fileNote && <p className="mt-1 text-[12px] text-gray-500">{doc.fileNote}</p>}
        </div>
      </div>
    </div>
  );
}

// 단계 안 "온라인 신청하는 방법": 누르면 펼쳐지는 단계별 설명 (사진 있으면 사진)
/** 접는 단계 목록: 번호·제목만 한 줄씩, 누르면 그 단계만 펼쳐짐 (한 번에 하나) */
function StepsFold({ steps }: { steps: GuideStep[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ol className="rounded-xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
      {steps.map((s, n) => {
        const on = open === n;
        return (
          <li key={n} className={on ? 'bg-gray-50/60' : ''}>
            <button
              type="button"
              onClick={() => setOpen(on ? null : n)}
              aria-expanded={on}
              className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-gray-50"
            >
              <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold transition-colors ${on ? 'bg-[#03a94d] text-white' : 'bg-gray-100 text-gray-600'}`}>{n + 1}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-[15.5px] font-bold text-gray-900 leading-snug">{s.title}</span>
                {!on && (s.doc || s.online) && (
                  <span className="mt-0.5 block text-[12.5px] text-gray-400">
                    {[s.doc && '관련 서류', s.doc?.file && '양식 내려받기', s.online && '온라인 방법'].filter(Boolean).join(' · ')}
                  </span>
                )}
              </span>
              <ChevronRight className={`shrink-0 w-4 h-4 text-gray-400 transition-transform ${on ? 'rotate-90' : ''}`} />
            </button>
            {on && (
              <div className="px-3.5 pb-4 sm:pl-[58px]">
                <div className="flex items-start gap-2.5">
                  <div className="min-w-0 flex-1">
                    {s.keys && (
                      <div className="flex flex-wrap gap-1.5">
                        {s.keys.map(([zh, ko]) => (
                          <span key={zh} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-gray-200 bg-white text-[13px]">
                            <span lang="zh-CN" className="font-semibold text-gray-900">{zh}</span>
                            <span className="text-gray-500 text-[12px]">{ko}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {s.desc && <p className="mt-2 text-[14.5px] text-gray-700 leading-relaxed whitespace-pre-line"><Marked text={s.desc} /></p>}
                    {s.doc && <StepDocBox doc={s.doc} />}
                    {s.online && <OnlineMethodBox online={s.online} />}
                    {n < steps.length - 1 && (
                      <button type="button" onClick={() => setOpen(n + 1)} className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#03a94d] hover:underline">
                        다음 단계: {steps[n + 1].title} <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function OnlineMethodBox({ online }: { online: NonNullable<GuideStep['online']> }) {
  return (
    <details className="mt-3 group rounded-xl border border-[#03a94d]/30 bg-[#eefaf3]/60 overflow-hidden">
      <summary className="flex items-center justify-between px-3.5 py-2.5 cursor-pointer list-none text-[14px] font-semibold text-[#03a94d]">
        <span className="flex items-center gap-1.5">
          <Globe className="w-4 h-4" />
          {online.label || '온라인 신청하는 방법'}
        </span>
        <ChevronRight className="w-4 h-4 transition-transform group-open:rotate-90" />
      </summary>
      <div className="px-3.5 pb-3.5 pt-1 border-t border-[#03a94d]/15 flex flex-col gap-3">
        {online.steps.map((os, i) => (
          <div key={i} className="flex gap-2.5">
            {os.img ? (
              <StepShot img={os.img} title={os.title} />
            ) : (
              <span className="shrink-0 w-6 h-6 rounded-full bg-[#03a94d] text-white text-[13px] font-bold flex items-center justify-center mt-0.5">{i + 1}</span>
            )}
            <div className="min-w-0">
              <div className="text-[14.5px] font-bold text-gray-900 leading-snug">{os.title}</div>
              {os.keys && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {os.keys.map(([zh, ko]) => (
                    <span key={zh} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-gray-200 bg-white text-[13px]">
                      <span lang="zh-CN" className="font-semibold text-gray-900">{zh}</span>
                      <span className="text-gray-500 text-[12px]">{ko}</span>
                    </span>
                  ))}
                </div>
              )}
              {os.desc && <p className="mt-1 text-[13.5px] text-gray-700 leading-relaxed whitespace-pre-line"><Marked text={os.desc} /></p>}
              {os.cap && <p className="mt-1 text-[12.5px] text-gray-500 leading-snug">📷 {os.cap}</p>}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

// 본문 큰 그림 (작성 예시 등): 누르면 새 창에서 크게
function FigureImg({ src, cap }: { src: string; cap?: string }) {
  return (
    <figure>
      <a href={src} target="_blank" rel="noopener noreferrer">
        <img src={src} alt={cap || ''} loading="lazy" className="w-full rounded-xl border border-gray-200 bg-gray-50" />
      </a>
      {cap && <figcaption className="mt-1.5 text-[13px] text-gray-500">📷 {cap} · 누르면 크게 보여요</figcaption>}
    </figure>
  );
}

const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';

function Blocks({ blocks, onLink }: { blocks: GuideBlock[]; onLink: BoardLinkHandler }) {
  // 소제목이 2개 이상이면 ① ② ③ 번호를 붙여 순서가 보이게 (이미 번호가 있으면 그대로)
  const heads = blocks.filter((b) => 'h' in b).length;
  let hn = 0;
  return (
    <div className="flex flex-col gap-4">
      {blocks.map((b, i) => {
        if ('h' in b) {
          const num = heads >= 2 && !/^[①-⑳]/.test(b.h) ? CIRCLED[hn] : '';
          hn++;
          return <h2 key={i} className="mt-4 text-[18px] font-bold text-gray-900">{num && <span className="mr-1">{num}</span>}{b.h}</h2>;
        }
        if ('p' in b) return <p key={i} className="text-[17px] text-gray-900 leading-[1.65]"><Marked text={b.p} /></p>;
        if ('ul' in b)
          return (
            <ul key={i} className="flex flex-col gap-1.5 pl-1">
              {b.ul.map((t) => (
                <li key={t} className="flex gap-2 text-[17px] text-gray-900 leading-[1.65]">
                  <span className="mt-[11px] shrink-0 w-1.5 h-1.5 rounded-full bg-gray-400"></span>
                  <span><Marked text={t} /></span>
                </li>
              ))}
            </ul>
          );
        if ('ol' in b)
          return (
            <ol key={i} className="flex flex-col gap-2">
              {b.ol.map((t, n) => (
                <li key={t} className="flex gap-2.5 text-[17px] text-gray-900 leading-[1.65]">
                  <span className="mt-[3px] shrink-0 w-6 h-6 rounded-full bg-[#03a94d] text-white text-[13px] font-bold flex items-center justify-center">{n + 1}</span>
                  <span><Marked text={t} /></span>
                </li>
              ))}
            </ol>
          );
        if ('img' in b)
          return <FigureImg key={i} src={b.img} cap={b.cap} />;
        if ('tip' in b)
          return (
            <div key={i} className="flex gap-2 p-3.5 rounded-lg bg-[#eefaf3] text-[15px] text-gray-800 leading-relaxed">
              <Lightbulb className="shrink-0 w-4.5 h-4.5 mt-0.5 text-[#03a94d]" />
              <span><Marked text={b.tip} /></span>
            </div>
          );
        if ('warn' in b)
          return (
            <div key={i} className="flex gap-2 p-3.5 rounded-lg bg-[#fff6e5] text-[15px] text-gray-800 leading-relaxed">
              <AlertTriangle className="shrink-0 w-4.5 h-4.5 mt-0.5 text-[#e8a300]" />
              <span><Marked text={b.warn} /></span>
            </div>
          );
        if ('apps' in b)
          return (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {b.apps.map((a) => (
                <div key={a.zh} className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200">
                  <span className="shrink-0 w-10 h-10 rounded-[11px] flex items-center justify-center text-[19px] font-bold" style={{ background: a.color, color: a.text || '#fff' }}>
                    {a.mark}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-semibold text-gray-900 leading-tight">{a.name}</span>
                    <span className="block text-[12px] text-gray-500 leading-tight">{a.zh}</span>
                    {a.note && <span className="block mt-0.5 text-[11.5px] text-gray-400 leading-tight truncate">{a.note}</span>}
                  </span>
                </div>
              ))}
            </div>
          );
        if ('calc' in b)
          return (
            <div key={i} className="mt-2">
              <h2 className="text-[18px] font-bold text-gray-900">{b.calc.title}</h2>
              <p className="mt-1.5 text-[16px] text-gray-700">{b.calc.formula}</p>
              <table className="mt-3 w-full border-collapse text-[15px]">
                <thead>
                  <tr className="border-b border-gray-900 text-left text-[13px] text-gray-500">
                    <th className="py-2 font-medium">앱</th>
                    <th className="py-2 font-medium">할인 (가정)</th>
                    <th className="py-2 font-medium text-right">아끼는 돈</th>
                  </tr>
                </thead>
                <tbody>
                  {b.calc.rows.map((r) => (
                    <tr key={r.name} className="border-b border-gray-100 align-top">
                      <td className="py-2.5 pr-2 font-semibold text-gray-900 whitespace-nowrap">{r.name}</td>
                      <td className="py-2.5 pr-2 text-gray-600 leading-snug">{r.how}</td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <span className="font-bold text-gray-900 tabular-nums">약 {r.save}</span>
                        {r.note && <span className="block text-[12px] text-gray-500">{r.note}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {b.calc.best && <p className="mt-3 text-[16px] text-gray-900 leading-[1.65]"><Marked text={b.calc.best} /></p>}
            </div>
          );
        if ('table' in b)
          return (
            <div key={i} className="-mx-4 px-4 overflow-x-auto">
              <table className="min-w-[640px] w-full border-collapse text-[14px] leading-snug">
                <thead>
                  <tr>
                    {b.table.head.map((h, n) => (
                      <th key={n} className={`p-2.5 text-left font-bold text-gray-900 border-b-2 border-gray-900 ${n === 0 ? 'w-[88px]' : ''}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.table.rows.map((r, n) => (
                    <tr key={n} className="border-b border-gray-100 align-top">
                      {r.map((c, m) => (
                        <td key={m} className={`p-2.5 ${m === 0 ? 'font-semibold text-gray-500 whitespace-nowrap' : 'text-gray-800'}`}><Marked text={c} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        if ('steps' in b && b.fold) return <StepsFold key={i} steps={b.steps} />;
        if ('steps' in b)
          return (
            <ol key={i} className="flex flex-col gap-3">
              {b.steps.map((s, n) => {
                const Icon = STEP_ICONS[s.icon || 'done'];
                return (
                  <li key={n} className="flex gap-3 p-3 rounded-xl border border-gray-200">
                    {s.img ? (
                      <StepShot img={s.img} title={s.title} />
                    ) : (
                      <span className="shrink-0 w-12 h-12 rounded-full bg-[#eefaf3] text-[#03a94d] flex items-center justify-center">
                        <Icon className="w-6 h-6" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#03a94d]">{n + 1}단계</div>
                      <div className="text-[16px] font-bold text-gray-900">{s.title}</div>
                      {s.keys && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {s.keys.map(([zh, ko]) => (
                            <span key={zh} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-gray-200 bg-gray-50 text-[13px]">
                              <span lang="zh-CN" className="font-semibold text-gray-900">{zh}</span>
                              <span className="text-gray-500 text-[12px]">{ko}</span>
                            </span>
                          ))}
                        </div>
                      )}
                      {s.desc && <p className="mt-1.5 text-[14.5px] text-gray-700 leading-relaxed whitespace-pre-line"><Marked text={s.desc} /></p>}
                      {s.cap && <p className="mt-1.5 text-[13px] text-gray-500 leading-snug">📷 {s.cap}</p>}
                      {s.doc && <StepDocBox doc={s.doc} />}
                      {s.online && <OnlineMethodBox online={s.online} />}
                    </div>
                  </li>
                );
              })}
            </ol>
          );
        if ('faq' in b)
          return (
            <div key={i} className="border-t border-gray-200">
              {b.faq.map((f) => (
                <details key={f.q} className="group border-b border-gray-200">
                  <summary className="flex items-center gap-2 py-3.5 cursor-pointer list-none">
                    <span className="shrink-0 text-[16px] font-bold text-[#03a94d]">Q</span>
                    <span className="flex-1 text-[16px] font-semibold text-gray-900">{f.q}</span>
                    <ChevronRight className="shrink-0 w-4 h-4 text-gray-400 transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="pb-4 pl-6 text-[15px] text-gray-700 leading-relaxed"><Marked text={f.a} /></p>
                </details>
              ))}
            </div>
          );
        if ('files' in b)
          return (
            <div key={i} className="flex flex-col gap-2">
              {b.files.map((f) => (
                <div key={f.file} className="flex items-center gap-3 rounded-xl border border-gray-200 p-3">
                  <span className="shrink-0 w-10 h-10 rounded-lg bg-[#eefaf3] text-[#03a94d] flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold text-gray-900 leading-snug">
                      {f.name}
                      {f.zh && <span lang="zh-CN" className="ml-1.5 font-medium text-gray-500">{f.zh}</span>}
                    </div>
                    {f.note && <p className="mt-0.5 text-[12.5px] text-gray-500 leading-snug">{f.note}</p>}
                  </div>
                  <a href={f.file} target="_blank" rel="noopener noreferrer" download className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white border border-gray-300 text-[13px] font-semibold text-gray-800 hover:bg-gray-100">
                    <Download className="w-3.5 h-3.5" /> 내려받기
                  </a>
                </div>
              ))}
            </div>
          );
        if ('more' in b)
          return (
            <details key={i} className="group rounded-xl border border-gray-200">
              <summary className="flex items-center justify-between px-4 py-3 cursor-pointer list-none text-[15.5px] font-semibold text-gray-900">
                {b.more.title}
                <ChevronRight className="w-4 h-4 text-gray-400 transition-transform group-open:rotate-90" />
              </summary>
              <div className="px-4 pb-4 flex flex-col gap-3">
                {b.more.items.map((m) => (
                  <div key={m.title}>
                    <div className="text-[15px] font-bold text-gray-900">{m.title}</div>
                    <p className="mt-0.5 text-[14.5px] text-gray-700 leading-relaxed">{m.text}</p>
                  </div>
                ))}
              </div>
            </details>
          );
        if (/^https?:/.test(b.link.page))
          return (
            <a key={i} href={b.link.page} target="_blank" rel="noopener noreferrer" className="self-start flex items-center gap-1 px-3.5 py-2 rounded-full border border-gray-300 text-gray-800 text-[15px] font-medium hover:bg-gray-50">
              {b.link.label} <ExternalLink className="w-4 h-4 text-gray-400" />
            </a>
          );
        return (
          <button key={i} onClick={() => onLink(b.link.page)} className="self-start flex items-center gap-1 px-3.5 py-2 rounded-full border border-[#03a94d] text-[#03a94d] text-[15px] font-medium hover:bg-[#eefaf3]">
            {b.link.label} <ChevronRight className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
}

// ───────── 상세 ─────────
// 소식 글(AI 기사·주간 이슈)은 커뮤니티 글처럼: 작성자 줄 → 본문 → 추천·댓글·공유 → 댓글 → 다른 글
// 안내 글(비자 절차·학교 안내 등)은 정보가 중요해서 본문 모양은 그대로 두고, 추천·댓글만 같이 씀

// 조회·추천·댓글 수 (서버). 처음 열 때 조회수 +1
function useBoardStats(item: BoardItem) {
  const [stats, setStats] = useState<BoardStats | null>(null);
  useEffect(() => {
    let alive = true;
    setStats(null);
    const counted = recordBoardView(item.board, item.id);
    fetchBoardStats(item.board, item.id).then((s) => {
      if (alive && s) setStats(counted ? { ...s, views: s.views + 1 } : s);
    });
    return () => {
      alive = false;
    };
  }, [item.board, item.id]);
  return [stats, setStats] as const;
}

// 작성자 줄: 동그란 프로필 + 이름 + 시간·조회
function AuthorLine({ item, stats }: { item: BoardItem; stats: BoardStats | null }) {
  return (
    <div className="mt-3 flex items-center gap-2.5">
      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${item.ai ? 'bg-teal-50 text-teal-600' : 'bg-gray-100 text-gray-500'}`}>
        {item.ai ? <Sparkles className="w-4 h-4" /> : <span className="text-[14px] font-bold">S</span>}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[14px] font-semibold text-gray-900">
          {item.ai ? '시나뷰 AI' : '시나뷰 안내'}
          {item.ai && <span className="px-1.5 py-px rounded bg-teal-50 text-[11px] font-medium text-teal-700">AI 작성</span>}
        </div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-gray-500">
          <span>{item.ai ? boardDate(item.date) : `${boardDate(item.date, false)} 확인`}</span>
          {!!stats?.views && (
            <>
              <span className="text-gray-300">·</span>
              <span className="flex items-center gap-0.5">
                <Eye className="w-3.5 h-3.5" /> {stats.views}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// 추천 · 댓글 · 공유 (숫자는 0이면 숨김)
function ReactionBar({
  item,
  stats,
  setStats,
  currentUser,
  onComments,
}: {
  item: BoardItem;
  stats: BoardStats | null;
  setStats: (s: BoardStats) => void;
  currentUser?: { id: string; name: string } | null;
  onComments: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const flash = (m: string) => {
    setNote(m);
    setTimeout(() => setNote(''), 2000);
  };
  const like = async () => {
    if (!currentUser) return flash('로그인하면 추천할 수 있어요');
    if (busy) return;
    setBusy(true);
    try {
      setStats(await toggleBoardLike(item.board, item.id));
    } catch {
      flash('잠시 후 다시 눌러 주세요');
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: item.title, url });
      else {
        await navigator.clipboard.writeText(url);
        flash('링크를 복사했어요');
      }
    } catch {
      /* 공유 창을 닫음 */
    }
  };
  const btn = 'flex-1 h-11 flex items-center justify-center gap-1.5 rounded-full border text-[14px] font-medium transition-colors';
  return (
    <div className="mt-6">
      <div className="flex gap-2">
        <button onClick={like} className={`${btn} ${stats?.liked ? 'border-[#e5322d] bg-red-50 text-[#e5322d]' : 'border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
          <ThumbsUp className={`w-4 h-4 ${stats?.liked ? 'fill-current' : ''}`} /> 추천{!!stats?.likes && ` ${stats.likes}`}
        </button>
        <button onClick={onComments} className={`${btn} border-gray-200 text-gray-700 hover:bg-gray-50`}>
          <MessageCircle className="w-4 h-4" /> 댓글{!!stats?.comments && ` ${stats.comments}`}
        </button>
        <button onClick={share} className={`${btn} border-gray-200 text-gray-700 hover:bg-gray-50`}>
          <Share2 className="w-4 h-4" /> 공유
        </button>
      </div>
      {note && <p className="mt-2 text-center text-[13px] text-gray-500">{note}</p>}
    </div>
  );
}

function BoardDetail({
  item,
  items,
  onBack,
  onOpen,
  onLink,
  currentUser,
  isAdmin,
}: {
  item: BoardItem;
  items: BoardItem[];
  onBack: () => void;
  onOpen: (item: BoardItem) => void;
  onLink: BoardLinkHandler;
  currentUser?: { id: string; name: string } | null;
  isAdmin?: boolean;
}) {
  const meta = BOARD_META[item.board];
  const related = useMemo(() => {
    const others = items.filter((i) => i.id !== item.id);
    return [...others.filter((i) => i.sub === item.sub), ...others.filter((i) => i.sub !== item.sub)].slice(0, 5);
  }, [items, item]);
  const latest = useMemo(
    () => (item.body ? items.filter((i) => i.ai && !i.isSample).sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 3) : []),
    [items, item],
  );
  const [stats, setStats] = useBoardStats(item);
  const commentsRef = useRef<HTMLDivElement>(null);
  const toComments = () => commentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const story = !item.body; // 소식 글 = 커뮤니티 형식
  return (
    <div className="min-h-screen bg-white pb-24">
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gray-200">
        <div className="max-w-5xl mx-auto h-12 px-2 flex items-center">
          <button onClick={onBack} className="flex items-center gap-1 px-2 py-2 text-[15px] text-gray-800">
            <ArrowLeft className="w-5 h-5" /> 목록
          </button>
          <span className="ml-1 text-[15px] font-semibold text-gray-900 whitespace-nowrap">{meta.title}</span>
          <span className="ml-1.5 text-[14px] text-gray-500 whitespace-nowrap">· {item.sub}</span>
        </div>
      </div>
      <article className="max-w-5xl mx-auto px-4 pt-4">
        {story ? (
          <>
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-[12.5px] font-medium text-gray-600">{item.sub}</span>
              {item.city && <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[12.5px] font-medium text-blue-600">{item.city}</span>}
            </div>
            <h1 className="mt-2 text-[20px] sm:text-[23px] font-bold text-gray-900 leading-snug">{item.title}</h1>
            <AuthorLine item={item} stats={stats} />
            {/* 1) 사진 먼저 크게 (슬라이드가 있으면 슬라이드) */}
            {item.story?.length ? (
              <StorySlides key={item.id} slides={item.story} music={item.music} autoplay={item.musicAuto ?? true} />
            ) : (
              <ArticleHero image={big(item.thumb)} music={item.music} tag={item.city || item.sub} />
            )}
            {/* 2) 그 아래에 요약 */}
            {item.summary && (
              <section className="mt-5">
                <h2 className="text-[17px] font-extrabold text-gray-900">한 줄 요약</h2>
                <p className="mt-1.5 text-[16.5px] text-gray-800 leading-[1.75]"><Marked text={item.summary} /></p>
              </section>
            )}
            {item.keyPoints?.length ? <KeyPointsBox keyPoints={item.keyPoints} summary={item.summary} image={big(item.thumb)} tag={item.city || item.sub} noPhoto /> : null}
            {/* 3) 그다음 기사 본문 */}
            <HighlightedText className="mt-5 text-[16.5px] text-gray-900 leading-[1.75]" text={item.content || item.summary} keyPoints={item.keyPoints} />
            {item.tags && item.tags.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-1.5">
                {item.tags.map((t) => (
                  <span key={t} className="text-[14px] text-blue-600">
                    #{t}
                  </span>
                ))}
              </div>
            )}
            <SourceBox
              source={item.source}
              sourceOriginal={item.sourceOriginal}
              originalTitle={item.originalTitle}
              url={item.url}
              date={item.date}
              note="AI가 위 원문을 바탕으로 한국어로 요약·재구성한 글이에요. 틀린 내용은 댓글로 알려 주세요."
            />
          </>
        ) : (
          <>
            <div className="text-[13px] text-[#03a94d] font-semibold">{item.sub}</div>
            <h1 className="mt-1 text-[22px] sm:text-[26px] font-bold text-gray-900 leading-snug">{item.title}</h1>
            <AuthorLine item={item} stats={stats} />
            <div className="mt-4 border-t border-gray-100"></div>
            {item.story?.length ? <StorySlides key={item.id} slides={item.story} music={item.music} autoplay={item.musicAuto ?? true} /> : item.thumb && <img src={big(item.thumb)} alt="" className="mt-4 w-full aspect-[16/9] md:aspect-[21/9] object-cover rounded-lg bg-gray-100" />}
            {/* 한 줄 요약: 굵은 글씨(**)와 노란 형광펜(==)으로 핵심만 눈에 띄게 */}
            {item.summary && (
              <section className="mt-5">
                <h2 className="text-[17px] font-extrabold text-gray-900">한 줄 요약</h2>
                <p className="mt-1.5 text-[17px] text-gray-800 leading-[1.75]"><Marked text={item.summary} /></p>
              </section>
            )}
            <div className="mt-4">
              <Blocks blocks={item.body!} onLink={onLink} />
            </div>
            {item.tags && item.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-1.5">
                {item.tags.map((t) => (
                  <span key={t} className="px-2.5 py-1 rounded-full bg-gray-100 text-[13px] text-gray-600">
                    #{t}
                  </span>
                ))}
              </div>
            )}
            <p className="mt-6 pt-4 border-t border-gray-100 text-[12.5px] text-gray-500 leading-relaxed">
              {item.board === 'news'
                ? '공식 발표를 바탕으로 정리한 글이에요. 세부 조건·가맹점은 공식 안내를 확인하세요. 궁금한 점은 댓글로 남겨 주세요.'
                : '절차·서류는 도시와 시기에 따라 다를 수 있어요. 신청 전에 담당 기관(출입경관리국·학교·차량관리소 등)의 최신 안내를 꼭 확인하세요. 경험담은 댓글로 나눠 주세요.'}
            </p>
          </>
        )}
        <ReactionBar item={item} stats={stats} setStats={setStats} currentUser={currentUser} onComments={toComments} />
      </article>
      {latest.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 mt-8">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[16px] font-bold text-gray-900">{meta.aiSub?.startsWith('최신') ? meta.aiSub : `최신 ${meta.aiSub || '소식'}`}</h2>
            <span className="text-[12.5px] text-gray-400">바뀐 내용은 여기서 먼저 확인하세요</span>
          </div>
          <div className="mt-1 rounded-xl border border-gray-200 px-3">
            {latest.map((r) => (
              <BoardRow key={r.id} item={r} onOpen={onOpen} />
            ))}
          </div>
        </section>
      )}
      <div ref={commentsRef} className="max-w-5xl mx-auto px-4 mt-6 scroll-mt-14">
        <CommentSection pageType={`board-${item.board}`} itemId={item.id} currentUser={currentUser} isAdmin={isAdmin} />
      </div>
      {related.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 mt-8">
          <h2 className="text-[16px] font-bold text-gray-900 mb-1">{meta.title} 다른 글</h2>
          <div>
            {related.map((r) => (
              <BoardRow key={r.id} item={r} onOpen={onOpen} />
            ))}
          </div>
          <button onClick={onBack} className="mt-3 w-full py-3 rounded-lg border border-gray-200 text-[15px] text-gray-700">
            {item.sub} 목록 전체 보기
          </button>
        </section>
      )}
    </div>
  );
}


// ───────── 게시판 페이지 (목록 ↔ 상세) ─────────
export interface BoardTarget {
  sub?: string;
  nonce?: number;
}

// 게시판 주소 (Portal PAGE_PATH와 같음). 글은 "#주소/글id"
const BOARD_PATH: Record<BoardKey, string> = { visa: '/visa-documents', education: '/education', auto: '/auto', news: '/news' };

export function BoardPage({
  board,
  target,
  onBack,
  onLink,
  currentUser,
  isAdmin,
  top,
  adRow,
}: {
  board: BoardKey;
  target?: BoardTarget | null;
  onBack: () => void;
  onLink: BoardLinkHandler;
  currentUser?: { id: string; name: string; region?: string } | null;
  isAdmin?: boolean;
  top?: ReactNode; // 목록 위에 넣을 내용 (예: 자동차의 운전면허 바로가기)
  adRow?: ReactNode; // 목록 3번째 글 뒤에 끼우는 광고 글 (자동차)
}) {
  const meta = BOARD_META[board];
  const { items, subs } = useBoardItems(board, currentUser?.region);
  const base = BOARD_PATH[board];
  // 지금 열린 글은 주소에서 읽음 (#/visa-documents/글id) → 휴대폰 뒤로 가기·새로고침·공유가 됨
  const readId = () => {
    const h = window.location.hash.replace(/^#/, '');
    return h.startsWith(base + '/') ? decodeURIComponent(h.slice(base.length + 1)) : null;
  };
  const [sub, setSub] = useState(target?.sub ?? '전체');
  const [openId, setOpenId] = useState<string | null>(readId);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const listScroll = useRef(0);
  const depth = useRef(0); // 이 목록에서 연 글 수 (목록 버튼 = 그만큼 뒤로)

  useEffect(() => {
    const onHash = () => setOpenId(readId());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 홈의 "더보기"로 다시 들어오면 그 분류로
  useEffect(() => {
    if (target?.sub) setSub(target.sub);
  }, [target?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  // 글을 열면 맨 위로, 목록으로 돌아오면 보던 자리로 (브라우저 자동 스크롤 복원은 끔)
  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return;
    const prev = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = prev;
    };
  }, []);
  useEffect(() => {
    if (openId) window.scrollTo({ top: 0 });
    else requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: listScroll.current })));
  }, [openId]);

  const open = items.find((i) => i.id === openId) ?? null;
  const openItem = (item: BoardItem) => {
    if (!openId) listScroll.current = window.scrollY;
    depth.current += 1;
    window.location.hash = base + '/' + encodeURIComponent(item.id);
  };
  const backToList = () => {
    if (open && sub !== '전체' && open.sub !== sub) setSub(open.sub);
    if (depth.current > 0) {
      const n = depth.current;
      depth.current = 0;
      window.history.go(-n);
    } else {
      listScroll.current = 0;
      window.location.hash = base;
    }
  };
  const link: BoardLinkHandler = (to) => {
    const [b, id] = to.split(':');
    if (b === board && id) {
      const it = items.find((i) => i.id === id);
      if (it) return openItem(it);
    }
    onLink(to);
  };

  if (openId) {
    if (open) return <BoardDetail item={open} items={items} onBack={backToList} onOpen={openItem} onLink={link} currentUser={currentUser} isAdmin={isAdmin} />;
    // AI 기사가 아직 안 왔을 때 (홈에서 AI 기사를 눌러 들어온 경우)
    return <div className="min-h-screen bg-white pt-24 text-center text-gray-500">글을 불러오는 중...</div>;
  }

  const term = q.trim().toLowerCase();
  const shown = items.filter(
    (i) => (sub === '전체' || i.sub === sub) && (!term || [i.title, plain(i.summary), ...(i.tags ?? [])].some((t) => t?.toLowerCase().includes(term))),
  );
  const head = !term && shown[0]?.thumb ? shown[0] : null;
  const rest = head ? shown.slice(1) : shown;

  return (
    <div className="min-h-screen bg-white pb-24">
      <div className="sticky top-0 z-20 bg-white">
        <div className="max-w-5xl mx-auto h-[52px] px-2 flex items-center gap-1">
          <button onClick={onBack} aria-label="홈으로" className="p-2 text-gray-800">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 min-w-0 text-[19px] font-bold text-gray-900 whitespace-nowrap truncate">{meta.title}</h1>
          <button onClick={() => setSearchOpen((v) => !v)} aria-label="검색" className="p-2 text-gray-700">
            {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>
        </div>
        {searchOpen && (
          <div className="max-w-5xl mx-auto px-4 pb-2.5">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`${meta.title} 글 검색`}
              className="w-full h-10 px-3.5 rounded-full bg-gray-100 text-[15px] outline-none focus:ring-2 focus:ring-[#03a94d]/40"
            />
          </div>
        )}
        <div className="max-w-5xl mx-auto">
          <SubTabs subs={subs} active={sub} onPick={setSub} hot={meta.hot} />
        </div>
      </div>
      <div className="max-w-5xl mx-auto px-4">
        {top}
        <p className="pt-3 text-[13px] text-gray-500">{sub === '전체' ? meta.desc : `${meta.title} · ${sub}`} · {shown.length}개</p>
        {head && <Headline item={head} onOpen={openItem} />}
        <div>
          {rest.map((item, i) => (
            <Fragment key={item.id}>
              <BoardRow item={item} onOpen={openItem} showSub={sub === '전체'} />
              {i === 2 && sub === '전체' && !term && adRow}
            </Fragment>
          ))}
        </div>
        {shown.length === 0 && (
          <p className="py-16 text-center text-[15px] text-gray-500">
            {term ? '검색 결과가 없어요.' : board === 'news' || sub === meta.aiSub ? '소식을 불러오는 중이거나 아직 없어요.' : '아직 글이 없어요.'}
          </p>
        )}
      </div>
    </div>
  );
}

// ───────── 홈 섹션 (메뉴 탭 안의 짧은 목록) ─────────
export function BoardSection({
  board,
  onOpen,
  onMore,
  count = 4,
  extra,
  top,
  footer,
  adRow,
  userRegion,
  listTitle,
  listHead = true,
  hideList = false,
}: {
  board: BoardKey;
  onOpen?: (item: BoardItem) => void;
  onMore?: (sub?: string) => void;
  count?: number;
  extra?: ReactNode; // 탭 줄 오른쪽 끝
  top?: ReactNode; // 제목 바로 아래, 탭보다 먼저 (예: 자동차의 운전면허 연습)
  footer?: ReactNode;
  adRow?: ReactNode; // 목록 2번째 글 뒤에 끼우는 광고 글 (자동차)
  userRegion?: string;
  listTitle?: string; // 있으면 분류 탭 없이 "제목 · N개"만 (자동차: 글은 짧게, 전체는 게시판에서)
  listHead?: boolean; // listTitle 제목 줄을 보일지 (위에서 이미 제목을 보여 주면 false)
  hideList?: boolean; // 글 목록과 더보기 버튼을 숨김 (자동차의 '추천 전기차' 탭)
}) {
  const meta = BOARD_META[board];
  const { items, subs } = useBoardItems(board, userRegion);
  const [sub, setSub] = useState('전체');
  const shown = items.filter((i) => sub === '전체' || i.sub === sub).slice(0, count);
  // h-full + flex: 홈에서 옆 칸과 높이를 맞춤 (더보기 버튼은 맨 아래로)
  return (
    <div className="h-full flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm">
      <div className="px-4 pt-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 whitespace-nowrap">{meta.title}</h2>
        <button onClick={() => onMore?.(sub === '전체' ? undefined : sub)} className="flex items-center text-[13px] text-gray-500">
          전체보기 <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      {top && <div className="px-4 pt-3">{top}</div>}
      {hideList ? null : listTitle ? (
        listHead && <div className="mt-5 px-4 flex items-baseline justify-between">
          <h3 className="text-[16px] font-bold text-gray-900 tracking-[-0.02em]">{listTitle}</h3>
          <span className="text-[12.5px] text-gray-500">{items.length}개</span>
        </div>
      ) : (
      <div className="mt-1 flex gap-4 overflow-x-auto px-4 border-b border-gray-100" style={{ scrollbarWidth: 'none' }}>
        {['전체', ...subs].map((s) => (
          <button
            key={s}
            onClick={() => setSub(s)}
            className={`shrink-0 py-2.5 text-[14px] whitespace-nowrap border-b-2 -mb-px ${tabTone(s, sub, meta.hot)}`}
          >
            <TabLabel sub={s} hot={meta.hot} />
          </button>
        ))}
        {extra}
      </div>
      )}
      {!hideList && (
        <>
          <div className="flex-1 px-4">
            {shown.map((item, i) => (
              <Fragment key={item.id}>
                <BoardRow item={item} onOpen={(it) => onOpen?.(it)} showSub={sub === '전체'} />
                {i === 1 && sub === '전체' && adRow}
              </Fragment>
            ))}
            {shown.length === 0 && <p className="py-8 text-center text-[14px] text-gray-500">소식을 불러오는 중이거나 아직 없어요.</p>}
          </div>
          <button onClick={() => onMore?.(sub === '전체' ? undefined : sub)} className="w-full py-3 border-t border-gray-100 text-[14px] text-gray-600">
            {listTitle ? `${listTitle} ${items.length}개 모두 보기` : `${sub === '전체' ? meta.title : sub} 더보기`} <ChevronRight className="inline w-4 h-4 -mt-0.5" />
          </button>
        </>
      )}
      {footer && <div className="px-4 pb-3">{footer}</div>}
    </div>
  );
}
