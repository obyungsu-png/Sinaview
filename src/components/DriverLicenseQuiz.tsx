import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react';
import { STAGE_INFO, type StageInfo, type StageSection } from '../data/driverLicenseStages';
import { FAST_CARDS } from '../data/driverLicenseFastCards';
import { bankCheckQuestions, buildPictureGuide, buildSectionGalleries, cardCheckQuestions, sectionCheckQuestions, type GuidePicture } from '../data/driverLicenseCheckQuestions';
import { ContentCheck, checkedCount, scrollToId } from './DriverLicenseContentCheck';
import { BlurredChineseParts, ChineseParts } from './DriverLicenseChinese';
import {
  getFavorites,
  getMockResults,
  getProgress,
  getWrongMap,
  recordAnswers,
  setFavorites as saveFavorites,
  setMockResult,
  setProgress as saveProgress,
  useDriverLicenseRecords,
} from '../utils/driverLicenseRecords';
import { askAi, setAiContext } from '../utils/aiAssistant';
import { ReviewHub } from './DriverLicenseReview';
import { QuestionVideoButton } from './DriverLicenseVideos';

// 과목1 문제 데이터 (원본: 2026年科目一新规2309题, 한국어 번역본)
// 과목1 공식 문제 유형은 판단형(判断题)과 단일 선택형(单选题) 두 가지뿐
export type DLQuestion = {
  id: number;
  c: number; // 단계(장) 번호
  t: 'j' | 's' | 'm'; // 판단형 / 단일 선택형 / 다답형(학법 감점, 여러 개 고르기)
  k?: 'pic' | 'sign' | 'sig'; // 그림 상황 / 교통 표지·노면 표시 / 신호등·교통경찰 수신호 (없으면 글 문제)
  q: string;
  o?: string[];
  a: number;
  e?: string;
  img?: string[];
  // 만점 교육(중국어로만 시험): q·o 가 중국어 원문일 때 한국어 번역
  ko?: { q: string; o?: string[] };
  kw?: [string, string, string][]; // 핵심 단어 [한자, 병음, 뜻]
  ez?: string; // 중국어 원문 해설
  ma?: string; // 다답형 정답 글자 (예: "ACD")
  kj?: [string, string, string]; // 速记口诀 [중국어(【】=노란 강조), 병음, 한국어]
  sm?: [string, string, string]; // 핵심 요약 [중국어, 병음, 한국어]
};
export type DLKind = 'txt' | 'pic' | 'sign' | 'sig';
export type DLChapter = { id: number; title: string };
// 속성 과정(정선 500문제): 문제 id(책 순서), 문제별 요령, 시험 전날 100문제
type DLFast = { ids: number[]; tips: Record<string, string>; exam?: number[] };
export type DLData = { chapters: DLChapter[]; questions: DLQuestion[]; imgSize?: Record<string, [number, number]>; fast?: DLFast };

let dataCache: DLData | null = null;
let dataPromise: Promise<DLData> | null = null;

function loadData(): Promise<DLData> {
  if (dataCache) return Promise.resolve(dataCache);
  if (!dataPromise) {
    dataPromise = import('../data/driverLicenseQuestions.json')
      .then((m) => {
        dataCache = m.default as unknown as DLData;
        return dataCache;
      })
      .catch((err) => {
        dataPromise = null;
        throw err;
      });
  }
  return dataPromise;
}

export function useDriverLicenseData() {
  const [data, setData] = useState<DLData | null>(dataCache);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (data) return;
    loadData().then(setData).catch(() => setFailed(true));
  }, [data]);
  return { data, failed };
}

function readStore<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 공간을 쓸 수 없는 환경(사생활 보호 모드 등)에서는 저장하지 않음
  }
}

const JUDGE_OPTIONS = ['맞음', '틀림'];
const LETTERS = 'ABCD';
const PRIMARY = '#37a7f0';
const SEQUENTIAL_KEY = 'all';

// 오답 노트: 문제 id → 마지막으로 틀리게 고른 답. '지우기'를 눌러야 빠짐 (다시 맞혀도 남아서 반복 복습)
// (기록은 utils/driverLicenseRecords: 이 기기에 저장하고, 로그인한 회원은 서버에도 저장해 휴대폰·PC에서 이어서 풂)
const readWrong = getWrongMap;

export const KIND_LABEL: Record<DLKind, string> = {
  txt: '글 문제',
  pic: '그림 상황 판단',
  sign: '교통 표지·노면 표시',
  sig: '신호등·교통경찰 수신호',
};
const KIND_SHORT: Record<DLKind, string> = { txt: '글', pic: '그림', sign: '표지', sig: '신호·수신호' };
export const kindOf = (q: DLQuestion): DLKind => q.k ?? 'txt';

const JUDGE_ZH = ['正确', '错误'];
const optionsOf = (q: DLQuestion) => (q.t === 'j' ? (q.ko ? JUDGE_ZH : JUDGE_OPTIONS) : q.o ?? []);
/** 이 보기가 정답인지 (다답형은 정답 글자 안에 있으면) */
const isAnswerIdx = (q: DLQuestion, i: number) => (q.t === 'm' ? !!q.ma?.includes(LETTERS[i]) : i === q.a);
const isCorrect = (q: DLQuestion, selected: number[] | undefined) =>
  q.t === 'm' ? !!selected?.length && [...selected].sort().map((i) => LETTERS[i]).join('') === q.ma : selected?.length === 1 && selected[0] === q.a;
const answerText = (q: DLQuestion) =>
  q.t === 'm' ? (q.ma ?? '').split('').map((l) => `${l}. ${optionsOf(q)[LETTERS.indexOf(l)]}`).join(' / ') : `${LETTERS[q.a]}. ${optionsOf(q)[q.a]}`;
export const imageUrl = (name: string) => `${import.meta.env.BASE_URL}driver-license/img/${name}`;

const prefetchedImages = new Set<string>();

function useQuestionImagePrefetch(questions: DLQuestion[], index: number, count = 2) {
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData || connection?.effectiveType === '2g' || connection?.effectiveType === 'slow-2g') return;
    for (const question of questions.slice(index + 1, index + 1 + count)) {
      for (const name of question.img ?? []) {
        const url = imageUrl(name);
        if (prefetchedImages.has(url)) continue;
        prefetchedImages.add(url);
        const image = new Image();
        image.src = url;
      }
    }
  }, [questions, index, count]);
}

let fastIdSet: Set<number> | null = null;
const isFast = (q: DLQuestion) => {
  if (!fastIdSet && dataCache?.fast) fastIdSet = new Set(dataCache.fast.ids);
  return !!fastIdSet?.has(q.id);
};
const fastTip = (q: DLQuestion) => dataCache?.fast?.tips[q.id];

// 원본 그림이 작아서(가로 200~400px) 시험지처럼 크게 보여 줌: 상황 그림은 가로 최대 640px, 표지·계기판은 세로 최대 300px
const extraImgSize: Record<string, [number, number]> = {};
/** 다른 데이터(만점 교육)의 그림 크기를 등록해 같은 규칙으로 크기를 맞춤 */
export function registerImageSizes(sizes: Record<string, [number, number]>) {
  Object.assign(extraImgSize, sizes);
}

function imageStyle(name: string, count: number, compact = false): CSSProperties | undefined {
  const size = dataCache?.imgSize?.[name] ?? extraImgSize[name];
  if (!size) return undefined;
  const [w, h] = size;
  const maxWidth = Math.min(w * 2.2, count > 1 ? 300 : 640);
  const aspectRatio = `${w} / ${h}`;
  // 연습 풀이 화면: 스크롤 없이 한 화면에 들어오도록 화면 높이에 맞춤
  // 그림 1개는 index.css 의 .dl-qimg 가 남은 화면 높이로 크기를 정함, 여러 개(표지판 등)는 각각 화면 높이의 14~18%
  if (compact) {
    if (count === 1) return { '--ar': (w / h).toFixed(3), '--mw': `${Math.round(maxWidth)}px`, aspectRatio } as CSSProperties;
    return { width: `min(${Math.round(maxWidth)}px, calc(${count > 2 ? 14 : 18}vh * ${(w / h).toFixed(3)}))`, aspectRatio };
  }
  return { width: Math.round(Math.min(maxWidth, ((count > 1 ? 200 : 300) * w) / h)), aspectRatio };
}

// ── 보기 단계 (1단계 한국어 / 2단계 중국어) — 만점 교육 연습·카드 공통, 한 번 고르면 저장 ──
export type MjLevel = 1 | 2 | 3;
const MJ_LEVEL_KEY = 'dl-mj-level';
const MJ_LEVEL_EVENT = 'dl-mj-level';
// 고를 수 있는 단계는 둘: 1단계 한국어(+작은 중국어 핵심 단어) / 2단계 중국어(시험처럼 중국어만, 누르면 번역·뜻)
// 값 2(중국어+회색 한국어)는 결과·틀린 문제 화면의 복습용 표시로만 씀
export const MJ_LEVELS: { v: MjLevel; label: string; short: string }[] = [
  { v: 1, label: '1단계 · 한국어', short: '1단계' },
  { v: 3, label: '2단계 · 중국어', short: '2단계' },
];
const levelInfo = (level: MjLevel) => MJ_LEVELS.find((item) => item.v === level) ?? MJ_LEVELS[0];
// 예전에 고른 '2단계(중국어+한국어)'는 새 2단계(중국어)로
const readLevel = (): MjLevel => {
  const saved = readStore<MjLevel>(MJ_LEVEL_KEY, 1);
  return saved === 2 ? 3 : saved;
};
export function useMjLevel(): [MjLevel, (level: MjLevel) => void] {
  const [level, setLevel] = useState<MjLevel>(readLevel);
  useEffect(() => {
    const sync = () => setLevel(readLevel());
    window.addEventListener(MJ_LEVEL_EVENT, sync);
    return () => window.removeEventListener(MJ_LEVEL_EVENT, sync);
  }, []);
  const change = (next: MjLevel) => {
    writeStore(MJ_LEVEL_KEY, next);
    window.dispatchEvent(new Event(MJ_LEVEL_EVENT));
  };
  return [level, change];
}
export function LevelSwitch({ level, onChange, size = 'md' }: { level: MjLevel; onChange: (level: MjLevel) => void; size?: 'sm' | 'md' }) {
  return (
    <div role="radiogroup" aria-label="보기 단계" className="inline-flex rounded-lg border border-gray-300 bg-white overflow-hidden">
      {MJ_LEVELS.map((item) => (
        <button
          key={item.v}
          type="button"
          role="radio"
          aria-checked={level === item.v}
          onClick={() => onChange(item.v)}
          className={`${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 sm:px-4 py-2 text-[13px] sm:text-sm'} border-l first:border-l-0 border-gray-200 transition-colors ${
            level === item.v ? 'bg-[#37a7f0] text-white font-medium' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** 휴대폰 풀이 화면 위의 작은 단계 선택 (접기·펼치기, 펼침 여부도 기억) */
const LEVEL_OPEN_KEY = 'dl-level-open';
/** 만점 교육 풀이 화면의 단계 선택 */
function LevelBar({ level, onChange }: { level: MjLevel; onChange: (level: MjLevel) => void }) {
  const [open, setOpen] = useState(() => readStore<boolean>(LEVEL_OPEN_KEY, true));
  const toggle = (next: boolean) => {
    setOpen(next);
    writeStore(LEVEL_OPEN_KEY, next);
  };
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => toggle(true)}
        aria-label={`보기 단계 펼치기 (지금 ${levelInfo(level).label})`}
        className="ml-auto mr-1 h-8 px-3 rounded-full bg-gray-100 text-[13px] text-gray-600 flex items-center gap-1.5"
      >
        {levelInfo(level).short}
        <i className="fa-solid fa-chevron-down text-[10px]"></i>
      </button>
    );
  }
  return (
    <div className="ml-auto flex items-center">
      <div role="radiogroup" aria-label="보기 단계" className="inline-flex rounded-full bg-gray-100 p-0.5">
        {MJ_LEVELS.map((item) => (
          <button
            key={item.v}
            type="button"
            role="radio"
            aria-checked={level === item.v}
            onClick={() => onChange(item.v)}
            className={`h-7 px-2.5 rounded-full text-[12.5px] transition-colors ${level === item.v ? 'bg-white shadow-sm text-[#2a8bc9] font-medium' : 'text-gray-500'}`}
          >
            {item.short}
            <span className="ml-0.5 text-[11px] opacity-80">{item.v === 1 ? '한국어' : '중국어'}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => toggle(false)} aria-label="보기 단계 접기" className="w-9 h-9 rounded-full text-gray-400 active:bg-gray-100">
        <i className="fa-solid fa-chevron-up text-[11px]"></i>
      </button>
    </div>
  );
}

// 필요할 때만 따로 불러오는 큰 데이터 (한 번 불러오면 계속 씀)
function lazyData<T>(load: () => Promise<{ default: unknown }>) {
  let value: T | null = null;
  let pending: Promise<void> | null = null;
  const get = () => value;
  const useData = (enabled: boolean) => {
    const [, bump] = useState(0);
    useEffect(() => {
      if (!enabled || value) return;
      if (!pending) {
        pending = load()
          .then((m) => {
            value = m.default as T;
          })
          .catch(() => {
            pending = null;
          });
      }
      let alive = true;
      pending?.then(() => {
        if (alive) bump((n) => n + 1);
      });
      return () => {
        alive = false;
      };
    }, [enabled]);
    return value;
  };
  return { get, useData };
}

// 만점 교육 단어장: d 사전 {단어: [병음, 뜻, 종류(2 핵심·1 일반·0 기능어)]}, q 문제별 모든 단어, k 1단계 핵심 단어 [문제, 보기1, …], c 카드별 단어
// t 문제·보기 낱말 [[문제], [보기1], …], kt 速记口诀 낱말(【】 강조 표시 포함), st 핵심 요약 낱말, ct 카드 줄 낱말 [[줄1], …, [암기 한 줄]]
export type MjWords = {
  d: Record<string, [string, string, number]>;
  k: Record<string, string[][]>;
  c: string[][];
  t: Record<string, string[][]>;
  kt: Record<string, string[]>;
  st: Record<string, string[]>;
  ct: string[][][];
};
const mjWordStore = lazyData<MjWords>(() => import('../data/driverLicenseManjeomWords.json'));
export const useMjWords = mjWordStore.useData;
// 학법 감점(学法减分) 단어장 — 학법 문제(id 70000+)·카드의 단어 팝업/단어 공부에 사용
const xfWordStore = lazyData<MjWords>(() => import('../data/driverLicenseXuefaWords.json'));
export const useXfWords = xfWordStore.useData;
/** 학법 감점 문제 여부 (문제 id가 70000 이상이면 학법 감점 문제) */
export function isXuefaQuestion(id: number) {
  return id >= 70000;
}

/** 【】로 감싼 부분을 노란 형광펜처럼 강조 */
export function Marked({ text, mark = 'bg-[#ffe666] text-gray-900 rounded px-0.5' }: { text: string; mark?: string }) {
  return (
    <>
      {text.split(/(【[^】]*】)/).map((part, i) =>
        part.startsWith('【') ? (
          <mark key={i} className={mark}>
            {part.slice(1, -1)}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

// ── 단어 팝업: 중국어 글의 낱말을 노트북은 마우스를 올리면, 휴대폰은 톡 치면(보기는 답하기 전엔 꾹 누르면) 뜻이 뜸 ──
// 평소 글에는 점선·배경 없이 시험지 그대로, 누른 낱말만 잠깐 표시
type WordEntry = [string, string, number];
type PopupState = { word: string; entry: WordEntry; el: HTMLElement } | null;
let popupState: PopupState = null;
const popupListeners = new Set<() => void>();
let popupHoverTimer = 0;
let lastLongPressAt = 0;
function setPopup(next: PopupState) {
  if (popupState && popupState.el !== next?.el) popupState.el.classList.remove('dl-wp-on');
  popupState = next;
  next?.el.classList.add('dl-wp-on');
  popupListeners.forEach((listener) => listener());
}
export function closeWordPopup() {
  window.clearTimeout(popupHoverTimer);
  if (popupState) setPopup(null);
}
const canHover = () => window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;

type ZhMode = 'tap' | 'press'; // tap: 톡 치면 / press: 꾹 눌러야(보기 — 톡은 답 고르기)
function wordHandlers(word: string, entry: WordEntry, mode: ZhMode) {
  let timer = 0;
  let fired = false;
  let start = { x: 0, y: 0 };
  return {
    onMouseEnter: (e: ReactMouseEvent<HTMLElement>) => {
      if (!canHover()) return;
      window.clearTimeout(popupHoverTimer);
      setPopup({ word, entry, el: e.currentTarget });
    },
    onMouseLeave: () => {
      if (!canHover()) return;
      popupHoverTimer = window.setTimeout(() => setPopup(null), 200);
    },
    onClick: (e: ReactMouseEvent<HTMLElement>) => {
      if (Date.now() - lastLongPressAt < 700) {
        // 꾹 눌러 뜻을 본 직후의 클릭은 답 고르기로 넘기지 않음
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (canHover() || mode !== 'tap') return; // 노트북 클릭·답 고르기는 원래대로
      e.stopPropagation();
      const el = e.currentTarget;
      setPopup(popupState?.el === el ? null : { word, entry, el });
    },
    onTouchStart:
      mode === 'press'
        ? (e: ReactTouchEvent<HTMLElement>) => {
            const el = e.currentTarget;
            start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            fired = false;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
              fired = true;
              lastLongPressAt = Date.now();
              navigator.vibrate?.(8);
              setPopup({ word, entry, el });
            }, 400);
          }
        : undefined,
    onTouchMove:
      mode === 'press'
        ? (e: ReactTouchEvent<HTMLElement>) => {
            const t = e.touches[0];
            if (Math.abs(t.clientX - start.x) > 10 || Math.abs(t.clientY - start.y) > 10) window.clearTimeout(timer);
          }
        : undefined,
    onTouchEnd:
      mode === 'press'
        ? (e: ReactTouchEvent<HTMLElement>) => {
            window.clearTimeout(timer);
            if (fired) e.preventDefault(); // 꾹 누른 뒤 손을 떼도 답이 골라지지 않게
          }
        : undefined,
  };
}

/** 낱말로 나눈 중국어 글 (사전에 있는 낱말만 팝업). 낱말 데이터가 아직 없으면 fallback */
export function ZhText({
  tokens,
  dict,
  mode = 'tap',
  hl,
  fallback,
}: {
  tokens?: string[];
  dict?: MjWords['d'];
  mode?: ZhMode;
  hl?: Set<string>;
  fallback: ReactNode;
}) {
  if (!tokens || !dict) return <>{fallback}</>;
  let marked = false;
  return (
    <span className="dl-zh" lang="zh-CN" onContextMenu={(e) => e.preventDefault()}>
      {tokens.map((tok, i) => {
        if (tok === '【' || tok === '】') {
          marked = tok === '【';
          return null;
        }
        const tone = marked ? 'bg-[#ffe666] text-gray-900' : hl?.has(tok) ? 'text-[#b9560e] bg-[#fff4d6]' : '';
        const entry = dict[tok];
        if (!entry)
          return (
            <span key={i} className={tone || undefined}>
              {tok}
            </span>
          );
        return (
          <span key={i} data-w="" className={tone || undefined} {...wordHandlers(tok, entry, mode)}>
            {tok}
          </span>
        );
      })}
    </span>
  );
}

/** 단어 팝업 (만점 교육 화면에 하나) — 위 공간이 모자라면 아래로, 화면 밖으로 나가지 않게 */
export function WordPopupHost() {
  const [, bump] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; arrow: number; below: boolean } | null>(null);
  useEffect(() => {
    const listener = () => bump((n) => n + 1);
    popupListeners.add(listener);
    return () => {
      popupListeners.delete(listener);
      closeWordPopup();
    };
  }, []);
  const st = popupState;
  useLayoutEffect(() => {
    if (!st || !ref.current || !st.el.isConnected) {
      setPos(null);
      return;
    }
    const r = st.el.getBoundingClientRect();
    const b = ref.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 9;
    let below = r.top - b.height - gap < 8;
    if (below && r.bottom + b.height + gap > vh - 8 && r.top > vh - r.bottom) below = false;
    const top = below ? r.bottom + gap : r.top - b.height - gap;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - b.width / 2), vw - b.width - 8);
    const arrow = Math.min(Math.max(14, r.left + r.width / 2 - left), b.width - 14);
    setPos({ left, top, arrow, below });
  }, [st]);
  // 바깥을 누르거나, 스크롤·화면 크기가 바뀌거나, Esc 면 닫기
  useEffect(() => {
    if (!st) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (ref.current?.contains(target) || target?.closest?.('[data-w]')) return;
      closeWordPopup();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWordPopup();
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', closeWordPopup, true);
    window.addEventListener('resize', closeWordPopup);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', closeWordPopup, true);
      window.removeEventListener('resize', closeWordPopup);
      window.removeEventListener('keydown', onKey);
    };
  }, [st]);
  if (!st) return null;
  const arrowSide = pos?.below ? { top: -6, borderLeftWidth: 1, borderTopWidth: 1 } : { bottom: -6, borderRightWidth: 1, borderBottomWidth: 1 };
  return (
    <div
      ref={ref}
      role="tooltip"
      data-noswipe
      onMouseEnter={() => window.clearTimeout(popupHoverTimer)}
      onMouseLeave={() => {
        if (canHover()) popupHoverTimer = window.setTimeout(() => setPopup(null), 200);
      }}
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}
      className="dl-wp-pop fixed z-[1300] w-max max-w-[min(260px,calc(100vw-16px))] rounded-2xl bg-white border border-[#f5d58a] shadow-[0_6px_20px_rgba(0,0,0,0.16)] pl-3 pr-1.5 py-1.5"
    >
      <div className="flex items-center gap-1.5">
        <span lang="zh-CN" className="text-[19px] font-medium text-[#b9560e] leading-tight">
          {st.word}
        </span>
        <span className="text-[13px] text-[#c98b2f]">{st.entry[0]}</span>
        <button type="button" onClick={() => speakZh(st.word)} aria-label={`${st.word} 읽어 주기`} className="ml-auto w-7 h-7 shrink-0 rounded-full text-[#2a8bc9] hover:bg-[#eef7fe]">
          <i className="fa-solid fa-volume-high text-[11px]"></i>
        </button>
      </div>
      <div className="pr-1.5 text-[14px] text-gray-800 leading-snug">{st.entry[1]}</div>
      <span aria-hidden className="absolute w-2.5 h-2.5 rotate-45 bg-white border-[#f5d58a]" style={{ left: (pos?.arrow ?? 0) - 5, ...arrowSide }}></span>
    </div>
  );
}

// ── 단어 공부: 문제·보기(또는 카드)의 모든 단어를 한자·병음·뜻으로 ──
const WORD_KIND = [
  { v: 2, title: '핵심 단어', hint: '시험에 꼭 나오는 말' },
  { v: 1, title: '일반 단어', hint: '' },
  { v: 0, title: '기능어 · 짧은 말', hint: '~의, ~에서 같은 말' },
];
type WordStudyMode = 'words' | 'writing';

function WordStudyModePicker({ mode, onChange }: { mode: WordStudyMode; onChange: (mode: WordStudyMode) => void }) {
  return (
    <div role="group" aria-label="단어 공부 방식" className="flex rounded-xl border border-gray-200 bg-gray-100 p-1">
      {(['words', 'writing'] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          onClick={() => onChange(value)}
          className={`min-h-10 flex-1 rounded-lg px-3 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#37a7f0] ${mode === value ? 'bg-white text-[#237db6] shadow-sm' : 'text-gray-500'}`}
        >
          {value === 'words' ? '단어 보기' : '글쓰기'}
        </button>
      ))}
    </div>
  );
}

export function WordList({ words, dict, mode: selectedMode, onModeChange }: { words: string[]; dict: MjWords['d']; mode?: WordStudyMode; onModeChange?: (mode: WordStudyMode) => void }) {
  const list = words.filter((w) => dict[w]);
  const [localMode, setLocalMode] = useState<WordStudyMode>('words');
  const mode = selectedMode ?? localMode;
  const setMode = onModeChange ?? setLocalMode;
  const [practiceWord, setPracticeWord] = useState<string | null>(null);
  const chooseWord = (word: string) => {
    setPracticeWord(word);
    speakZh(word);
  };
  const practiceWords = list;
  return (
    <div className="flex min-h-full flex-col gap-4">
      {selectedMode === undefined && <WordStudyModePicker mode={mode} onChange={setMode} />}
      {mode === 'writing' && (
        <section aria-label="따라 쓸 단어 선택" className="flex flex-col gap-3">
          {practiceWord && dict[practiceWord] ? (
            <div className="mx-auto w-full max-w-[520px]">
              <HandwritingPractice key={practiceWord} word={practiceWord} entry={dict[practiceWord]} onClose={() => setPracticeWord(null)} />
            </div>
          ) : (
            <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed border-[#d7e6f0] bg-[#f7fbfe] px-5 text-center text-sm text-gray-500">아래에서 단어를 고르면 여기에 따라 쓰기 칸이 나타나요.</div>
          )}
          <div role="group" aria-label="따라 쓸 단어" className="flex max-h-36 flex-wrap justify-center gap-2 overflow-y-auto py-1">
            {practiceWords.map((word) => (
              <button key={word} type="button" onClick={() => chooseWord(word)} aria-pressed={practiceWord === word} className={`rounded-full border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#37a7f0] ${practiceWord === word ? 'border-[#37a7f0] bg-[#eef7fe] text-[#237db6]' : 'border-gray-200 bg-white text-gray-700'}`}>
                <span lang="zh-CN" className="font-medium text-base">{word}</span><span className="ml-1.5 text-sm text-gray-500">{dict[word][0]}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {mode === 'words' && (
        <div className="flex flex-col gap-4">
          {WORD_KIND.map((kind) => {
            const items = list.filter((w) => dict[w][2] === kind.v);
            if (items.length === 0) return null;
            return (
              <section key={kind.v}>
                <h4 className="mb-2 flex items-baseline gap-2 text-sm font-bold text-gray-700">
                  {kind.title}
                  <span className="text-xs font-normal text-gray-400">
                    {items.length}개{kind.hint && ` · ${kind.hint}`}
                  </span>
                </h4>
                {kind.v === 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => chooseWord(w)}
                        aria-pressed={practiceWord === w}
                        aria-label={`${w}, ${dict[w][0]}, ${dict[w][1]} — 단어 선택 및 발음 듣기`}
                        className={`inline-flex items-baseline gap-1 rounded-full px-2 py-1 text-[13px] text-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#37a7f0] ${practiceWord === w ? 'bg-[#eef7fe] ring-2 ring-[#37a7f0]' : 'bg-gray-100 hover:bg-gray-200'}`}
                      >
                        <b lang="zh-CN" className="text-[15px] font-medium text-gray-800">{w}</b>
                        <span className="text-[#c98b2f]">{dict[w][0]}</span>
                        <span>{dict[w][1]}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className={`grid gap-2 ${kind.v === 2 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                    {items.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => chooseWord(w)}
                        aria-pressed={practiceWord === w}
                        aria-label={`${w}, ${dict[w][0]}, ${dict[w][1]} — 단어 선택 및 발음 듣기`}
                        className={`w-full rounded-xl border px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#37a7f0] ${practiceWord === w ? 'border-[#37a7f0] bg-[#eef7fe]' : kind.v === 2 ? 'border-[#f5d58a] bg-[#fff8e6]' : 'border-gray-200 bg-white'}`}
                      >
                        <span lang="zh-CN" className={`block leading-tight ${kind.v === 2 ? 'text-[22px] font-medium text-[#b9560e]' : 'text-[18px] text-gray-900'}`}>{w}</span>
                        <span className="block text-[12.5px] leading-snug text-[#c98b2f]">{dict[w][0]}</span>
                        <span className={`block leading-snug ${kind.v === 2 ? 'text-[14px] text-gray-800' : 'text-[13px] text-gray-600'}`}>{dict[w][1]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

const WORD_STUDY_EVENT = 'dl-word-study';
/** 만점 문제의 단어 공부 창 열기 (해설·AI 창·연습 화면 어디서든) */
export function openWordStudy(q: DLQuestion, label = '') {
  window.dispatchEvent(new CustomEvent(WORD_STUDY_EVENT, { detail: { q, label } }));
}
/** 단어 공부 창 (만점 교육 화면에 하나 두면 openWordStudy 로 열림) */
export function WordStudyHost() {
  const [target, setTarget] = useState<{ q: DLQuestion; label: string } | null>(null);
  const [studyMode, setStudyMode] = useState<WordStudyMode>('words');
  const isXf = !!target && isXuefaQuestion(target.q.id);
  const mjw = useMjWords(!!target && !isXf);
  const xfw = useXfWords(!!target && isXf);
  const words = isXf ? xfw : mjw;
  useEffect(() => {
    const onOpen = (e: Event) => {
      setStudyMode('words');
      setTarget((e as CustomEvent).detail);
    };
    window.addEventListener(WORD_STUDY_EVENT, onOpen);
    return () => window.removeEventListener(WORD_STUDY_EVENT, onOpen);
  }, []);
  if (!target) return null;
  const toks = words?.t[target.q.id];
  const list = toks ? Array.from(new Set(toks.flat().filter((tok) => words?.d[tok]))) : [];
  return (
    <div data-noswipe className="fixed inset-0 z-[1200] bg-black/40 flex items-end sm:items-center justify-center" onClick={() => setTarget(null)} role="dialog" aria-modal="true" aria-label="단어 공부">
      <div
        className="w-full h-[90dvh] sm:h-auto sm:max-w-[760px] max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-none flex items-center gap-2 px-4 pt-3.5 pb-2.5 border-b border-gray-100">
          <span className="text-lg" aria-hidden>
            📖
          </span>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-gray-800 leading-tight">단어 공부해요</h3>
            <p className="text-xs text-gray-500 truncate">
              {target.label ? `${target.label} · ` : ''}문제와 보기의 단어 {list.length}개 · 단어 보기 또는 글쓰기를 선택하세요
            </p>
          </div>
          <button type="button" onClick={() => setTarget(null)} aria-label="닫기" className="w-9 h-9 rounded-full text-gray-500 hover:bg-gray-100">
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>
        <div className="flex-none border-b border-gray-100 px-4 pb-3 pt-2">
          <WordStudyModePicker mode={studyMode} onChange={setStudyMode} />
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
          {studyMode === 'words' && <p lang="zh-CN" className="mb-3 p-3 rounded-lg bg-gray-50 text-[15px] text-gray-800 leading-relaxed">
            <ZhText tokens={toks?.[0]} dict={words?.d} fallback={target.q.q} />
            {target.q.o && (
              <span className="block mt-1 text-[14px] text-gray-600">
                {target.q.o.map((o, i) => (
                  <span key={i} className="mr-3 inline-block">
                    {LETTERS[i]}. <ZhText tokens={toks?.[i + 1]} dict={words?.d} fallback={o} />
                  </span>
                ))}
              </span>
            )}
          </p>}
          {words ? <WordList key={`${target.q.id}:${target.q.q}`} words={list} dict={words.d} mode={studyMode} onModeChange={setStudyMode} /> : <p className="py-8 text-center text-sm text-gray-400">단어를 불러오는 중…</p>}
        </div>
      </div>
    </div>
  );
}


function HandwritingPractice({ word, entry, onClose }: { word: string; entry: WordEntry; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activePointer = useRef<number | null>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const [repeat, setRepeat] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  useEffect(() => {
    setSpeechSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);
  }, []);

  useEffect(() => {
    if (!repeat || !speechSupported) return;
    let alive = true;
    let timer = 0;
    const play = () => {
      if (!alive) return;
      speakZh(word);
      const utteranceDuration = Math.max(1200, Math.min(5000, word.length * 900));
      timer = window.setTimeout(play, utteranceDuration);
    };
    play();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [repeat, speechSupported, word]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#263746';
      ctx.lineWidth = 5;
    };
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    window.addEventListener('resize', resize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [word]);

  const pointFrom = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointer.current !== null) return;
    activePointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPoint.current = pointFrom(e);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointer.current !== e.pointerId || !lastPoint.current) return;
    const canvas = e.currentTarget;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const next = pointFrom(e);
    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    lastPoint.current = next;
  };
  const onPointerEnd = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointer.current !== e.pointerId) return;
    activePointer.current = null;
    lastPoint.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    lastPoint.current = null;
  };

  return (
    <section data-noswipe className="rounded-2xl border border-[#d7e6f0] bg-[#f7fbfe] p-3 sm:p-4" aria-label="한자 따라 쓰기 연습">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-gray-500">따라 쓸 단어</p>
          <p lang="zh-CN" className="mt-0.5 text-[36px] leading-none font-medium text-[#2c3e50]">{word}</p>
          <p className="mt-1 text-sm text-[#b98222]">{entry[0]} <span className="text-gray-400">·</span> <span className="text-gray-600">{entry[1]}</span></p>
        </div>
        <button type="button" onClick={onClose} aria-label="따라 쓰기 닫기" className="h-9 w-9 shrink-0 rounded-full text-gray-500 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#37a7f0]">×</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => speakZh(word)} disabled={!speechSupported} className="min-h-10 rounded-lg bg-[#37a7f0] px-3 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c3e50]">발음 다시 듣기</button>
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700">
          <input type="checkbox" checked={repeat} disabled={!speechSupported} onChange={(e) => setRepeat(e.target.checked)} className="accent-[#37a7f0]" />
          반복 재생
        </label>
        <button type="button" onClick={clear} className="min-h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-600 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#37a7f0]">지우기</button>
        {!speechSupported && <span className="text-xs text-gray-500">이 브라우저에서는 음성을 지원하지 않아요.</span>}
      </div>
      <div className="relative mt-3 h-72 w-full overflow-hidden rounded-xl border border-[#d7e6f0] bg-white sm:h-72">
        <span lang="zh-CN" aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center select-none text-[120px] leading-none text-[#263746]/10">{word}</span>
        <canvas
          ref={canvasRef}
          aria-label={`${word} 따라 쓰기 영역`}
          aria-describedby="handwriting-instructions"
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={() => { activePointer.current = null; lastPoint.current = null; }}
        />
      </div>
      <p id="handwriting-instructions" className="sr-only">옅은 글자를 보며 손가락이나 마우스로 써 보세요. 반복 재생을 켜면 쓰는 동안 발음을 다시 들려줘요.</p>
    </section>
  );
}

// 학법 감점 1단계: 한국어 문장 끝에 작은 중국어 핵심 단어와 병음을 붙임
function withTailWords(text: string, words: string[], dict: MjWords['d']): ReactNode {
  const tags = words.filter((w) => dict[w]);
  if (tags.length === 0) return text;
  return (
    <>
      {text}
      {tags.map((w) => (
        <span key={w} className="ml-1.5 whitespace-nowrap text-[12.5px] sm:text-[13.5px] font-normal">
          <span lang="zh-CN" className="text-[#b9560e]">
            {w}
          </span>
          <span className="ml-0.5 text-[#c98b2f]">{dict[w][0]}</span>
        </span>
      ))}
    </>
  );
}

// 만점 문제의 중국어·한국어 (중국어가 본문 + 한국어 번역). 필기시험은 한국어만이라 null
type Bilingual = { zhQ: string; zhO: string[]; koQ: string; koO: string[]; kw: [string, string, string][] };
function bilingualOf(q: DLQuestion): Bilingual | null {
  if (!q.ko) return null;
  return { zhQ: q.q, zhO: q.t === 'j' ? JUDGE_ZH : q.o ?? [], koQ: q.ko.q, koO: q.t === 'j' ? JUDGE_OPTIONS : q.ko.o ?? [], kw: q.kw ?? [] };
}

/** 중국어 읽어 주기 (브라우저 음성) */
export function speakZh(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'zh-CN';
  utter.rate = 0.9;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('zh'));
  if (voice) utter.voice = voice;
  window.speechSynthesis.speak(utter);
}

// 문장 속 핵심 단어에 색을 칠함
function highlightWords(text: string, words: string[]): ReactNode {
  const list = words.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!list.length) return text;
  const re = new RegExp(`(${list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
  return text.split(re).map((part, i) =>
    list.includes(part) ? (
      <span key={i} className="text-[#b9560e] bg-[#fff4d6] rounded px-0.5">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

// ── 휴대폰 문제 풀이 화면 공통: 좌우로 밀어 이전·다음, 들어올 때 전체 화면(주소창 숨김) ──
/** 좌우로 밀면 이전·다음 (세로 스크롤·짧은 터치·data-noswipe 안쪽은 무시) */
export function useSwipe(onPrev: () => void, onNext: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    onTouchStart: (e: ReactTouchEvent) => {
      const target = e.target as HTMLElement;
      if (e.touches.length !== 1 || target.closest('[data-noswipe]')) {
        start.current = null;
        return;
      }
      const p = e.touches[0];
      start.current = { x: p.clientX, y: p.clientY, t: Date.now() };
    },
    onTouchEnd: (e: ReactTouchEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const p = e.changedTouches[0];
      const dx = p.clientX - s.x;
      const dy = p.clientY - s.y;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - s.t > 700) return;
      if (dx < 0) onNext();
      else onPrev();
    },
  };
}

const isPhone = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 1023px)').matches && !!window.matchMedia?.('(pointer: coarse)').matches;

/** 휴대폰에서 문제 화면에 들어오면 전체 화면으로 (주소창 숨김), 나갈 때 원래대로 */
function usePhoneFullscreen() {
  useEffect(() => {
    const root = document.documentElement;
    if (!isPhone() || !root.requestFullscreen || document.fullscreenElement) return;
    let entered = false;
    root
      .requestFullscreen({ navigationUI: 'hide' })
      .then(() => {
        entered = true;
      })
      .catch(() => {});
    return () => {
      if (entered && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);
}

/** 처음 한 번만: 좌우로 밀어서 넘기는 안내 */
function SwipeHint() {
  const [show, setShow] = useState(() => isPhone() && !readStore('dl-swipe-hint', false));
  useEffect(() => {
    if (!show) return;
    writeStore('dl-swipe-hint', true);
    const timer = window.setTimeout(() => setShow(false), 2800);
    return () => window.clearTimeout(timer);
  }, [show]);
  if (!show) return null;
  return (
    <div className="lg:hidden pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-24 z-30 px-4 py-2 rounded-full bg-black/75 text-white text-sm whitespace-nowrap">
      <i className="fa-solid fa-hand-point-left mr-1.5"></i>좌우로 밀어서 이전·다음 문제<i className="fa-solid fa-hand-point-right ml-1.5"></i>
    </div>
  );
}

let audioContext: AudioContext | null = null;

// 정답: 딩동댕(상승하는 3음), 오답: 짧은 경고음
export function playTone(correct: boolean) {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    audioContext = audioContext ?? new Ctx();
    const ctx = audioContext;
    const notes = correct ? [523.25, 659.25, 783.99] : [800];
    const duration = correct ? 0.3 : 0.4;
    notes.forEach((freq, i) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.frequency.value = freq;
      oscillator.type = 'sine';
      const start = ctx.currentTime + i * 0.15;
      gain.gain.setValueAtTime(correct ? 0.3 : 0.4, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + duration);
      oscillator.start(start);
      oscillator.stop(start + duration);
    });
  } catch {
    // 소리를 낼 수 없는 환경이면 무시
  }
}

function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: T[], seed = Math.floor(Math.random() * 2 ** 32)): T[] {
  const result = items.slice();
  const random = mulberry32(seed);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function formatTime(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function LoadingState({ failed, onBack }: { failed: boolean; onBack: () => void }) {
  return (
    <div className="max-w-[1000px] mx-auto px-5 py-20 text-center text-gray-500">
      {failed ? (
        <>
          <p className="mb-4">문제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
          <button onClick={onBack} className="px-5 py-2 border border-gray-300 rounded hover:border-[#37a7f0] hover:text-[#37a7f0]">
            돌아가기
          </button>
        </>
      ) : (
        <p>
          <i className="fa-solid fa-spinner fa-spin mr-2"></i>문제를 불러오는 중...
        </p>
      )}
    </div>
  );
}

// ───── 과정 첫 화면 공통 틀 (필기시험·만점 교육·학법 감점이 같은 모양): 요약 → 바로가기 → 버튼 4칸 → 꼭 알아 둘 점 → 순서 ─────
/** 맨 위 요약: 얇은 머리글 한 줄 — 왼쪽 제목·설명, 오른쪽 핵심 숫자(구분선), 아래 주의 한 줄 */
export function CourseHero({ eyebrow, title, zh, desc, stats, warn }: { eyebrow: string; title: string; zh?: string; desc: ReactNode; stats: [string, string][]; warn?: ReactNode }) {
  return (
    <section className="mt-4 sm:mt-7 mb-5 pb-4 sm:pb-5 border-b border-[#dcebf7]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <div className="text-[12px] sm:text-[12.5px] font-medium text-[#2a8bc9] tracking-[-0.01em]">{eyebrow}</div>
          <h2 className="mt-0.5 flex items-baseline gap-2 text-[24px] sm:text-[28px] font-bold text-gray-900 tracking-[-0.045em] leading-tight">
            {title}
            {zh && (
              <span lang="zh-CN" className="text-[14px] sm:text-[15px] font-medium text-gray-400 tracking-normal">
                {zh}
              </span>
            )}
          </h2>
          <p className="mt-1 text-[14px] sm:text-[15px] text-gray-600 leading-snug">{desc}</p>
        </div>
        <dl className="flex shrink-0 divide-x divide-gray-200">
          {stats.map(([value, label]) => (
            <div key={label} className="px-4 first:pl-0 last:pr-0 sm:px-5">
              <dt className="text-[11.5px] sm:text-[12px] text-gray-500 whitespace-nowrap">{label}</dt>
              <dd className="mt-0.5 text-[19px] sm:text-[21px] font-bold text-[#1d6fa8] leading-none tabular-nums tracking-[-0.03em] whitespace-nowrap">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {warn && (
        <p className="mt-3 inline-flex items-start gap-1.5 rounded-md bg-[#fdf0ef] px-2.5 py-1.5 text-[12.5px] sm:text-[13px] text-[#b3261e] leading-snug">
          <span className="mt-[6px] shrink-0 w-1 h-1 rounded-full bg-current"></span>
          <span>{warn}</span>
        </p>
      )}
    </section>
  );
}

/** 바로가기 한 줄 (단어 시험·즐겨찾기·틀린 문제 등): 회색 알약, 아이콘은 회색으로 작게 */
export type CourseLink = { label: string; icon: string; color: string; onClick: () => void };
export function CourseLinks({ links, after }: { links: CourseLink[]; after?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 mb-4">
      {links.map((link) => (
        <button
          key={link.label}
          onClick={link.onClick}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-gray-100 text-[13px] sm:text-[13.5px] text-gray-700 hover:bg-gray-200 hover:text-gray-900 transition-colors"
        >
          <i className={`fa-solid ${link.icon} text-[11.5px]`} style={{ color: link.color }}></i>
          {link.label}
        </button>
      ))}
      {after && <div className="ml-auto">{after}</div>}
    </div>
  );
}

/** 메뉴 4칸 (휴대폰 2칸 × 2줄): 번호 · 이름 · 한 줄 설명 · 진행 상황 — 장식 없이 테두리 칸 */
export type CourseCard = { key: string; icon: string; color: string; title: string; desc: string; status?: string; badge?: string; onClick: () => void };
export function CourseCards({ cards }: { cards: CourseCard[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mb-8">
      {cards.map((card, i) => (
        <button
          key={card.key}
          onClick={card.onClick}
          style={{ ['--c' as string]: card.color } as CSSProperties}
          className="group flex flex-col items-start text-left rounded-xl border border-gray-200 bg-white hover:border-[var(--c)] hover:shadow-sm transition px-4 py-3.5 sm:px-5 sm:py-4"
        >
          <span className="w-full flex items-center justify-between text-[12px] text-gray-400 tabular-nums">
            <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${card.color}17`, color: card.color }} aria-label={String(i + 1)}>
              <i className={`fa-solid ${card.icon} text-[12.5px]`}></i>
            </span>
            {card.badge ? <span className="font-semibold text-[#1a73e8]">{card.badge}</span> : <i className="fa-solid fa-arrow-right text-[11px] text-gray-300 group-hover:text-[var(--c)] transition-colors"></i>}
          </span>
          <span className="mt-2.5 text-[16px] sm:text-[17px] font-bold text-gray-900 tracking-[-0.03em]">{card.title}</span>
          <span className="mt-0.5 text-[12.5px] sm:text-[13px] text-gray-500 leading-snug">{card.desc}</span>
          {card.status && <span className="mt-2 text-[12px] text-gray-900 tabular-nums">{card.status}</span>}
        </button>
      ))}
    </div>
  );
}

/** 꼭 알아 둘 점: 소제목 + 번호 줄, 상자 없이 */
export function CourseNotes({ title = '꼭 알아 둘 점', points }: { title?: string; points: ReactNode[] }) {
  return (
    <section className="mb-8">
      <h3 className="pb-2 mb-1 border-b border-gray-300 text-[14px] sm:text-[15px] font-bold text-gray-900">
        <i className="fa-solid fa-lightbulb mr-1.5 text-[13px] text-[#f39c12]"></i>
        {title}
      </h3>
      <ul>
        {points.map((point, i) => (
          <li key={i} className="flex gap-3 py-2.5 border-b border-gray-100 text-[14px] sm:text-[15px] text-gray-700 leading-relaxed">
            <span className="shrink-0 w-5 pt-px text-[12.5px] font-semibold text-[#e8940f] tabular-nums">{String(i + 1).padStart(2, '0')}</span>
            <span className="min-w-0">{point}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 순서 (진행 순서·공부 순서): 위 선 + 단계 번호 + 이름 + 한 줄 */
export function CourseSteps({ title, steps, after }: { title: string; steps: { title: string; desc: string }[]; after?: ReactNode }) {
  return (
    <section className="mb-6">
      <h3 className="mb-3 text-[14px] sm:text-[15px] font-bold text-gray-900">{title}</h3>
      <ol className={`grid gap-x-4 gap-y-3 ${steps.length >= 5 ? 'sm:grid-cols-5' : steps.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {steps.map((step, i) => (
          <li key={step.title} className="flex sm:block gap-3 pt-3 border-t-2 border-[#e3eef7] first:border-[#37a7f0]">
            <span className="shrink-0 w-12 sm:w-auto text-[12px] font-medium text-[#2a8bc9] tabular-nums">{i + 1}단계</span>
            <div className="min-w-0 sm:mt-1">
              <div className="text-[14.5px] sm:text-[15px] font-bold text-gray-900">{step.title}</div>
              <div className="text-[13px] text-gray-500 leading-snug">{step.desc}</div>
            </div>
          </li>
        ))}
      </ol>
      {after && <div className="mt-3 text-[13px] sm:text-sm text-gray-500 leading-relaxed">{after}</div>}
    </section>
  );
}

/** 속성 과정 3단계 (필기시험·만점 교육 공통): 한 장 안에 줄마다 번호 · 이름 · 한 줄 설명 · 진행 막대 · 버튼. 지금 할 단계는 옅게 칠하고, 끝낸 단계는 ✓ */
export type FastStep = {
  title: string;
  when: string;
  desc: ReactNode;
  progress: number;
  status: string;
  done?: boolean;
  actions: { label: string; kind?: 'primary' | 'plain' | 'danger'; onClick: () => void }[];
};
const FAST_BTN = {
  primary: 'px-4 py-2 rounded-lg text-[14px] font-medium text-white bg-[#37a7f0] hover:bg-[#2a8bc9] transition-colors',
  plain: 'px-4 py-2 rounded-lg text-[14px] border border-gray-300 text-gray-700 bg-white hover:border-[#37a7f0] hover:text-[#37a7f0] transition-colors',
  danger: 'px-4 py-2 rounded-lg text-[14px] border border-[#f5b7b1] text-[#e74c3c] bg-white hover:bg-red-50 transition-colors',
};
export function FastSteps({ steps, note }: { steps: FastStep[]; note?: ReactNode }) {
  const isDone = (step: FastStep) => step.done ?? step.progress >= 100;
  const current = steps.findIndex((step) => !isDone(step));
  return (
    <section className="mb-6">
      <h3 className="text-[15.5px] sm:text-lg font-bold text-gray-900 mb-2.5">3단계로 끝내기</h3>
      <ol className="rounded-2xl border border-gray-200/80 bg-white divide-y divide-gray-100 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        {steps.map((step, i) => {
          const done = isDone(step);
          const now = i === current;
          return (
            <li key={step.title} className={`flex gap-3 sm:gap-4 px-4 py-4 sm:px-6 sm:py-5 ${now ? 'bg-[#fffbf3]' : ''}`}>
              <span
                className={`shrink-0 w-8 h-8 rounded-full text-[14px] font-bold flex items-center justify-center ${
                  done ? 'bg-[#e6f6ec] text-[#27ae60]' : now ? 'bg-[#f39c12] text-white' : 'bg-[#fff1dc] text-[#c96a00]'
                }`}
              >
                {done ? <i className="fa-solid fa-check text-[13px]"></i> : i + 1}
              </span>
              <div className="flex-1 min-w-0 sm:flex sm:items-center sm:gap-6">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h4 className="text-[16px] sm:text-[17px] font-bold text-gray-900 tracking-[-0.02em]">{step.title}</h4>
                    <span className="px-2 py-0.5 rounded-full bg-[#fff1dc] text-[#c96a00] text-[11.5px] font-medium">{step.when}</span>
                  </div>
                  <p className="mt-1 text-[13.5px] sm:text-[14.5px] text-gray-600 leading-snug">{step.desc}</p>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div className="w-24 sm:w-32 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className={`h-full rounded-full ${done ? 'bg-[#27ae60]' : 'bg-[#f39c12]'}`} style={{ width: `${step.progress}%` }}></div>
                    </div>
                    <span className="text-[12px] text-gray-500">{step.status}</span>
                  </div>
                </div>
                <div className="mt-3 sm:mt-0 flex flex-wrap gap-2 sm:justify-end sm:shrink-0 sm:max-w-[320px]">
                  {step.actions.map((action) => (
                    <button key={action.label} onClick={action.onClick} className={FAST_BTN[action.kind ?? 'plain']}>
                      {action.label}
                    </button>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {note && <p className="mt-2.5 text-[13px] text-gray-500 leading-relaxed">{note}</p>}
    </section>
  );
}

export function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 px-4 py-2 mb-5 bg-white border border-gray-300 rounded text-sm text-gray-600 hover:border-[#37a7f0] hover:text-[#37a7f0] transition-colors"
    >
      <i className="fa-solid fa-arrow-left"></i>
      {label}
    </button>
  );
}

// 모든 확대 팝업에서 같은 크기의 큰 박스로 표시 (원본 해상도가 작아도 강제로 확대)
const LIGHTBOX_IMG_STYLE: CSSProperties = {
  width: 'min(92vw, 900px)',
  height: 'min(70vh, 600px)',
  objectFit: 'contain',
};

// 작은 그림 클릭 → 화면 가득 확대해 보는 라이트박스 (배경 클릭·닫기 버튼으로 종료)
export function ImageLightbox({ src, caption, onClose }: { src: string; caption?: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex flex-col items-center justify-center p-4 gap-3" onClick={onClose}>
      <div className="flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <img
          src={imageUrl(src)}
          alt={caption || '그림 확대'}
          style={LIGHTBOX_IMG_STYLE}
          className="rounded bg-white"
        />
        {caption && <p className="text-sm text-white text-center leading-snug max-w-[90vw]">{caption}</p>}
      </div>
      <button
        type="button"
        aria-label="닫기"
        onClick={onClose}
        className="px-4 py-1.5 rounded-full bg-white/90 text-gray-800 text-sm hover:bg-white transition-colors"
      >
        닫기 ✕
      </button>
    </div>
  );
}

// 문제 한 개 (연습·오답 노트·결과 화면 공통)
// compact: 연습 풀이 화면용 - 문제·그림·보기가 한 화면에 들어가도록 작게, 넓은 화면에서는 보기(왼쪽)와 그림(오른쪽)을 나란히
export function QuestionCard({
  q,
  label,
  selected,
  reveal,
  onSelect,
  headerRight,
  compact = false,
  level,
}: {
  q: DLQuestion;
  label: string;
  selected: number[];
  reveal: boolean;
  onSelect?: (index: number) => void;
  headerRight?: ReactNode;
  compact?: boolean;
  level?: MjLevel; // 보기 단계 (연습 화면). 결과·오답 화면은 만점 문제는 한·중, 필기시험은 한국어
}) {
  const [zoom, setZoom] = useState(false);
  // 번역을 가린 단계에서 눌러서 잠깐 보기 / 실전 단계에서 누른 핵심 단어
  const [peek, setPeek] = useState(false);
  const [openWords, setOpenWords] = useState<string[]>([]);
  const [showChinese, setShowChinese] = useState(false);
  useEffect(() => {
    setPeek(false);
    setOpenWords([]);
    setShowChinese(false);
    closeWordPopup();
  }, [q.id]);
  // 보기 단계(값): 1 한국어(+핵심 단어) / 3 = 화면의 '2단계 중국어'(중국어만, 누르면 한국어) / 2 중국어+회색 한국어(결과·틀린 문제 복습용)
  // 결과·오답 화면(compact 아님)은 만점 문제는 한·중, 필기시험은 한국어 그대로
  const bi = bilingualOf(q);
  const lv: MjLevel | 0 = !bi ? 0 : compact ? level ?? 1 : level ?? (q.ko ? 2 : 0);
  const mainQ = !bi || lv === 0 ? q.q : lv === 1 ? bi.koQ : bi.zhQ;
  const mainO = !bi || lv === 0 ? optionsOf(q) : lv === 1 ? bi.koO : bi.zhO;
  const subQ = bi && lv >= 2 ? bi.koQ : null;
  const showSub = lv === 2 || peek;
  const subO = bi && (lv === 2 || (lv === 3 && peek)) ? bi.koO : [];
  // 만점 1단계는 한국어만 표시하고, 학법 1단계는 핵심 단어를 작은 중국어+병음으로 표시
  const qIsXf = isXuefaQuestion(q.id);
  const fullScoreKorean = !!bi && lv === 1 && !qIsXf;
  const mjwMj = useMjWords(!!q.ko && !qIsXf);
  const mjwXf = useXfWords(!!q.ko && qIsXf);
  const mjw = qIsXf ? mjwXf : mjwMj;
  const inline = q.ko && lv === 1 && !fullScoreKorean && mjw ? mjw.k[q.id] : null;
  const toks = q.ko && mjw ? mjw.t[q.id] : undefined;
  const optionMode: ZhMode = onSelect ? 'press' : 'tap'; // 답하기 전 보기는 톡 = 답 고르기, 꾹 = 뜻
  const words: [string, string, string][] =
    !bi || !lv
      ? []
      : inline && mjw
        ? (inline[0] ?? []).filter((w) => mjw.d[w]).map((w) => [w, mjw.d[w][0], mjw.d[w][1]] as [string, string, string]) // 1단계: 문장 아래 한 줄로
        : lv === 1
          ? [] // 단어장을 불러오는 동안(처음 한 번)은 비워 둠 — 다른 단어가 보였다 바뀌지 않게
          : bi.kw;
  const zhLang = bi && lv >= 2 ? 'zh-CN' : undefined; // 중국어 글자를 한 글꼴(중국어)로 그리게
  const images = q.img && (
    <div className={compact ? 'flex flex-wrap gap-2 justify-center lg:max-w-[760px] lg:mb-4' : 'flex flex-wrap gap-3 mb-6'}>
      {q.img.map((name) => (
        <img
          key={name}
          src={imageUrl(name)}
          alt="문제 그림"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          style={imageStyle(name, q.img!.length, compact)}
          onClick={compact ? () => setZoom(true) : undefined}
          className={`max-w-full h-auto rounded border border-gray-200 bg-white object-contain ${compact ? `cursor-zoom-in ${q.img!.length === 1 ? 'dl-qimg' : ''}` : ''}`}
        />
      ))}
    </div>
  );

  const options = (
    <div className={`${compact ? 'flex flex-col gap-1 sm:gap-1.5' : 'flex flex-col gap-3'} lg:max-w-[760px]`}>
      {mainO.map((text, i) => {
        const isSelected = selected.includes(i);
        const isAnswer = isAnswerIdx(q, i);
        if (compact) {
          // 보기를 직접 눌러 답 고르기 (모바일 모의고사와 같은 모양). 답한 뒤에는 정답은 초록, 고른 오답은 빨강
          // 네모 칸 없이 동그라미 글자 + 큰 글씨 (답한 뒤: 정답 초록, 고른 오답 빨강)
          let tone = 'text-gray-900';
          let badgeTone = 'bg-white text-gray-600 shadow-[0_1px_4px_rgba(0,0,0,0.18)]';
          let badge: ReactNode = LETTERS[i];
          if (reveal && isAnswer && q.t === 'm' && !isSelected) {
            // 다답형에서 놓친 정답
            tone = 'text-green-600 font-medium';
            badgeTone = 'bg-white text-green-600 border-2 border-green-500 text-[13px]';
            badge = '漏';
          } else if (reveal && isAnswer) {
            tone = 'text-green-600 font-medium';
            badgeTone = 'bg-green-500 text-white';
            badge = <i className="fa-solid fa-check"></i>;
          } else if (reveal && isSelected) {
            tone = 'text-[#e74c3c]';
            badgeTone = 'bg-[#e74c3c] text-white';
            badge = <i className="fa-solid fa-xmark"></i>;
          } else if (reveal) tone = 'text-gray-400';
          else if (isSelected) {
            // 다답형: 고르는 중 (답 확인 전)
            tone = 'text-[#1c66c0] font-medium';
            badgeTone = 'bg-[#37a7f0] text-white';
            badge = <i className="fa-solid fa-check"></i>;
          }
          return (
            <button
              key={i}
              type="button"
              aria-disabled={!onSelect}
              onClick={() => {
                closeWordPopup();
                onSelect?.(i);
              }}
              className={`w-full min-h-[50px] [@media(max-height:700px)]:min-h-[44px] flex items-center gap-4 px-1.5 py-2 [@media(max-height:700px)]:py-1 rounded-lg text-left text-[18px] sm:text-[19px] leading-snug transition-colors ${tone} ${
                onSelect ? 'cursor-pointer active:bg-gray-100 lg:hover:bg-gray-50' : 'cursor-default'
              }`}
            >
              <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-[15px] font-medium ${badgeTone}`}>{badge}</span>
              <span className="flex-1">
                {lv >= 2 ? (
                  <ZhText tokens={toks?.[i + 1]} dict={mjw?.d} mode={optionMode} fallback={<span lang={zhLang}>{text}</span>} />
                ) : (
                  <span lang={zhLang}>
                    {fullScoreKorean ? <ChineseParts text={text} open={showChinese} /> : inline && mjw ? withTailWords(text, inline[i + 1] ?? [], mjw.d) : text}
                  </span>
                )}
                {subO[i] && <span className="ml-1.5 text-[14px] sm:text-[15px] text-gray-500">{subO[i]}</span>}
              </span>
            </button>
          );
        }
        let tone = 'border-gray-200 hover:bg-gray-50';
        let mark: ReactNode = <span className="w-6 h-6 rounded-full border-2 border-gray-300"></span>;
        if (reveal && isAnswer) {
          tone = 'border-green-500 bg-green-50';
          mark = <i className="fa-solid fa-circle-check text-green-500 text-[28px]"></i>;
        } else if (reveal && isSelected) {
          tone = 'border-red-500 bg-red-50';
          mark = <i className="fa-solid fa-circle-xmark text-red-500 text-[28px]"></i>;
        } else if (isSelected) {
          tone = 'border-[#37a7f0] bg-blue-50';
          mark = <i className="fa-solid fa-circle-check text-[#37a7f0] text-[28px]"></i>;
        }
        return (
          <button
            key={i}
            type="button"
            aria-disabled={!onSelect}
            onClick={() => {
              closeWordPopup();
              onSelect?.(i);
            }}
            className={`w-full flex items-center gap-3 text-left px-4 border-2 rounded-lg bg-white transition-colors py-3 sm:py-4 text-base sm:text-lg ${tone} ${
              onSelect ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            <span className="shrink-0 w-7 flex justify-center">{mark}</span>
            <span>
              {LETTERS[i]}.{' '}
              {lv >= 2 ? (
                <ZhText tokens={toks?.[i + 1]} dict={mjw?.d} mode={optionMode} fallback={<span lang={zhLang}>{text}</span>} />
              ) : (
                <span lang={zhLang}>{fullScoreKorean ? <ChineseParts text={text} open={showChinese} /> : text}</span>
              )}
              {subO[i] && <span className="block text-sm text-gray-500">{subO[i]}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div>
      <div className={`flex justify-between items-start gap-4 ${compact ? 'mb-3' : 'mb-5'}`}>
        <h2 className={`${compact ? 'text-[19px] sm:text-[21px] leading-snug sm:leading-relaxed font-medium' : 'text-lg sm:text-[22px] leading-relaxed font-normal'} text-gray-900`}>
          {label}{' '}
          {q.t === 'm' && (
            <span className="inline-block align-middle mr-1.5 px-1.5 py-0.5 rounded bg-[#eef7fe] text-[#1c66c0] text-xs font-medium" title="여러 개를 고르는 문제">
              {fullScoreKorean ? '여러 개' : '多选 · 여러 개'}
            </span>
          )}
          {isFast(q) && !q.ko && (
            <span className="inline-block align-middle mr-1.5 px-1.5 py-0.5 rounded bg-[#fff4e0] text-[#d35400] text-xs font-medium" title="속성 과정 핵심 500문제">
              ⚡속성
            </span>
          )}
          {bi && lv >= 2 ? (
            <ZhText
              tokens={toks?.[0]}
              dict={mjw?.d}
              hl={lv === 2 ? new Set(bi.kw.map((w) => w[0])) : undefined}
              fallback={<span lang="zh-CN">{lv === 2 ? highlightWords(mainQ, bi.kw.map((w) => w[0])) : mainQ}</span>}
            />
          ) : fullScoreKorean ? (
            <ChineseParts text={mainQ} open={showChinese} onOpen={() => setShowChinese(true)} />
          ) : (
            mainQ
          )}
          {subQ &&
            (showSub ? (
              <span className="block mt-1 text-[15px] sm:text-[16px] font-normal text-gray-500 leading-snug">{subQ}</span>
            ) : (
              <button type="button" onClick={() => setPeek(true)} className="relative block w-full mt-1 text-left font-normal" aria-label="번역 보기">
                <span className="block blur-[5px] select-none text-[15px] sm:text-[16px] text-gray-500 leading-snug" aria-hidden>
                  {subQ}
                </span>
                <span className="absolute inset-0 flex items-center text-[13px] text-[#2a8bc9] font-medium">눌러서 번역 보기</span>
              </button>
            ))}
        </h2>
        {headerRight}
      </div>
      {bi && lv > 0 && !fullScoreKorean && (
        <div className={`flex flex-wrap items-center gap-1.5 ${compact ? '-mt-1 mb-3' : 'mb-4'}`}>
          {!fullScoreKorean && (
            <button
              type="button"
              onClick={() => speakZh(bi.zhQ + (q.t === 's' ? '。' + bi.zhO.map((o, i) => `${LETTERS[i]}，${o}`).join('。') : ''))}
              aria-label="중국어로 읽어 주기"
              className="w-7 h-7 rounded-full bg-[#eef7fe] text-[#2a8bc9] text-xs flex items-center justify-center hover:bg-[#d9edfb]"
            >
              <i className="fa-solid fa-volume-high"></i>
            </button>
          )}
          {words.map(([zh, pinyin, meaning]) => {
            // 1단계·2단계(중국어)는 눌러야 병음·뜻 표시, 복습용(lv=2)만 항상 표시
            const open = lv === 2 || openWords.includes(zh);
            return (
              <button
                key={zh}
                type="button"
                onClick={() => setOpenWords((list) => (list.includes(zh) ? list.filter((w) => w !== zh) : [...list, zh]))}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#fff8e6] border border-[#f5d58a] text-[12px] sm:text-[13px] text-gray-700"
              >
                <b lang="zh-CN" className="text-[#b9560e] text-[13px] sm:text-[14px]">{zh}</b>
                {open ? (
                  <>
                    <span className="text-[#c98b2f]">{pinyin}</span>
                    <span className="text-gray-600">{meaning}</span>
                  </>
                ) : (
                  <span className="text-[#c98b2f]">?</span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {/* 학법감점 사진문제는 실제 앱처럼 질문→보기→사진 순, 만점은 기존(사진→보기) 유지 */}
      {qIsXf ? (
        <>
          {options}
          {images}
        </>
      ) : (
        <>
          {images}
          {options}
        </>
      )}
      {zoom && (
        <div data-noswipe className="fixed inset-0 z-[60] bg-black/70 flex flex-col items-center justify-center p-4 gap-3" onClick={() => setZoom(false)}>
          <div className="flex flex-col items-center gap-3 overflow-y-auto max-h-full py-2" onClick={(e) => e.stopPropagation()}>
            {q.img!.map((name) => (
              <img key={name} src={imageUrl(name)} alt="문제 그림 확대" style={LIGHTBOX_IMG_STYLE} className="rounded bg-white" />
            ))}
          </div>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => setZoom(false)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 text-gray-700 text-xl hover:bg-white"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}
    </div>
  );
}

// AI 도우미에게 보낼 해설 요청 (공식 정답을 전제로 정답·오답 이유를 짧게)
function koreanOnlyText(text: string) {
  return text
    .replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

/** AI 창 '요점 포인트': 만점 1단계는 한국어만, 그 외에는 중국어 원문과 한국어를 함께 정리 */
function keyPointsReply(q: DLQuestion, koreanOnly = false) {
  const zhO = optionsOf(q);
  const koO = (i: number) => (q.t === 'j' ? JUDGE_OPTIONS[i] : q.ko?.o?.[i]);
  const one = (i: number) => koreanOnly
    ? `${LETTERS[i]}. ${koreanOnlyText(koO(i) ?? zhO[i])}`
    : `${LETTERS[i]}. ${zhO[i]}${koO(i) && koO(i) !== zhO[i] ? ` (${koO(i)})` : ''}`;
  const answer = q.t === 'm' ? (q.ma ?? '').split('').map((l) => one(LETTERS.indexOf(l))).join(' / ') : one(q.a);
  const bold = (s: string) => s.replace(/【(.+?)】/g, '**$1**');
  const lines = ['### 📖 요점 포인트', `**정답** ${answer}`];
  if (q.sm) {
    lines.push('', '### 핵심', `- ${koreanOnly ? koreanOnlyText(q.sm[2]) : q.sm[2]}`);
    if (!koreanOnly) lines.push(`- ${q.sm[0]} (${q.sm[1]})`);
  }
  if (q.kj) {
    lines.push('', koreanOnly ? '### 외우기' : '### 외우기 (速记口诀)', `- ${bold(koreanOnly ? koreanOnlyText(q.kj[2]) : q.kj[2])}`);
    if (!koreanOnly) lines.push(`- ${bold(q.kj[0])} (${q.kj[1]})`);
  }
  if (q.e) lines.push('', '### 해설', koreanOnly ? koreanOnlyText(q.e) : q.e);
  if (q.kw?.length) {
    lines.push('', '### 핵심 단어', ...q.kw.slice(0, 5).map(([w, p, m]) => koreanOnly ? `- **${m}**` : `- **${w}** ${p} — ${m}`));
  }
  return lines.join('\n');
}

function explainPrompt(q: DLQuestion, selected?: number) {
  const options = optionsOf(q);
  return [
    '[중국 운전면허 과목1(필기) 문제 해설 요청]',
    `문제: ${q.q}`,
    q.ko ? `(한국어 번역: ${q.ko.q})` : '',
    '보기:',
    ...options.map((text, i) => `${LETTERS[i]}. ${text}`),
    `공식 정답: ${answerText(q)}`,
    selected !== undefined && selected !== q.a ? `내가 고른 답: ${LETTERS[selected]}. ${options[selected]}` : '',
    q.img ? '(그림이 있는 문제입니다. 그림은 볼 수 없으니 문제 글과 보기로 설명해 주세요.)' : '',
    '',
    '공식 정답이 맞다는 전제로, 정답인 이유와 다른 보기(특히 내가 고른 답)가 틀린 이유를 중국 도로교통안전법 기준으로 한국어 3~5줄 이내로 간단히 설명해 주세요. 관련 숫자(벌점·속도·거리·기간 등)가 있으면 꼭 넣어 주세요.',
  ]
    .filter((line, i, all) => line !== '' || (i > 0 && all[i - 1] !== ''))
    .join('\n');
}

function fullScoreKoreanExplainPrompt(q: DLQuestion, selected?: number) {
  const bi = bilingualOf(q);
  const options = bi?.koO.length ? bi.koO : optionsOf(q);
  const answer = q.t === 'm'
    ? (q.ma ?? '').split('').map((letter) => `${letter}. ${options[LETTERS.indexOf(letter)]}`).join(' / ')
    : `${LETTERS[q.a]}. ${options[q.a]}`;
  return [
    '[만점교육 1단계 한국어 상세 해설 요청]',
    `문제: ${bi?.koQ ?? q.q}`,
    '보기:',
    ...options.map((text, i) => `${LETTERS[i]}. ${text}`),
    `공식 정답: ${answer}`,
    selected !== undefined && selected !== q.a ? `내가 고른 답: ${LETTERS[selected]}. ${options[selected]}` : '',
    q.e ? `기존 해설(참고): ${q.e}` : '',
    q.sm ? `핵심 요약(참고): ${q.sm[2]}` : '',
    q.kj ? `암기 요령(참고): ${q.kj[2].replace(/[【】]/g, '')}` : '',
    q.img ? '(그림이 있는 문제입니다. 그림은 볼 수 없으니 문제 글과 보기를 근거로 설명해 주세요.)' : '',
    '',
    '반드시 한국어로만 답변해 주세요. 중국어 원문, 한자, 병음은 쓰지 마세요.',
    '공식 정답과 제공된 기존 해설을 최우선 근거로 삼고, 그 내용과 어긋나는 주장은 하지 마세요. 중요한 정답·조건·숫자·핵심 키워드는 반드시 **굵게** 표시해 주세요.',
    '벌점 주기(1년) 내 12점이 되면 면허를 압수하고 만점 교육·시험을 받습니다. 이 규정을 설명할 때는 압수와 만점 교육이라는 표현을 사용하세요.',
    '학법 감점은 12점이 되기 전에 신청해 최대 6점을 줄이는 제도입니다. 만점 교육은 12점이 되었을 때 받는 의무 교육이며, 시험에 합격하고 벌금 납부를 마치면 벌점이 삭제됩니다. 두 제도의 시기와 목적을 구분해 설명하세요.',
    '제공된 문제·해설·핵심 요약에 없는 위반 유형이나 규정을 새로 만들지 마세요. 직접 관련이 없는 벌금·속도·거리·기간 이야기를 덧붙이지 말고, 확실한 추가 지식이 없으면 추가 설명 대신 문제의 구분 기준을 명확히 정리해 주세요.',
    '다음 마크다운 소제목과 목록을 사용해 체계적이고 충분히 자세하게 정리해 주세요.',
    '### 1. 정답과 핵심 이유',
    '- 정답을 먼저 분명히 말하고, 그렇게 판단하는 핵심 근거를 설명해 주세요.',
    '### 2. 보기별 판단',
    '- 모든 보기를 빠짐없이 다루면서 각각 **정답** 또는 **오답**인 이유를 설명해 주세요. 내가 고른 오답이 있으면 왜 틀리기 쉬운지도 짚어 주세요.',
    '### 3. 관련 규정과 헷갈리는 상황',
    '- 이 문제와 직접 관련된 법규, 예외, 유사 규정 비교, 관련 문제에서 자주 나오는 주의점을 폭넓게 설명해 주세요. 벌점·벌금·속도·거리·기간 같은 숫자가 관련되면 빠뜨리지 마세요.',
    '### 4. 시험에서 기억할 점',
    '- 비슷한 문제를 풀 때 적용할 판단 순서와 핵심 요약을 제시해 주세요.',
    '법 조문 번호나 수치가 확실하지 않으면 지어내지 말고, 확실한 내용만 설명해 주세요. 같은 내용을 반복하지 말고 문제와 무관한 설명은 생략해 주세요.',
  ]
    .filter((line, i, all) => line !== '' || (i > 0 && all[i - 1] !== ''))
    .join('\n');
}

export function ExplanationBox({
  q,
  selected,
  picks,
  compact = false,
  level,
}: {
  q: DLQuestion;
  selected?: number;
  picks?: number[]; // 다답형에서 고른 보기들
  compact?: boolean;
  level?: MjLevel;
}) {
  const multi = q.t === 'm';
  const correct = multi ? (picks?.length ? isCorrect(q, picks) : null) : selected === undefined ? null : selected === q.a;
  const bi = bilingualOf(q);
  const lvl = level ?? (q.ko ? 2 : 1);
  const fullScoreKorean = !!bi && lvl === 1 && !isXuefaQuestion(q.id);
  const answerMain = multi ? null : bi ? (lvl === 1 ? bi.koO[q.a] : bi.zhO[q.a]) : optionsOf(q)[q.a];
  const answerSub = multi ? null : bi ? (lvl === 1 ? bi.zhO[q.a] : bi.koO[q.a]) : null;
  const mjw = useMjWords(!!q.kj);
  return (
    <div className={`${compact ? 'mt-3 px-3.5 py-3 sm:p-4' : 'mt-5 p-4 sm:p-5'} border-l-4 rounded ${correct === false ? 'bg-[#fdf0ef] border-[#e74c3c]' : 'bg-[#e3f2fd] border-[#37a7f0]'}`}>
      {q.kj && (
        // 速记口诀: 정답 바로 위에 먼저 (노란 부분이 외울 핵심)
        <div className="mb-2.5 px-3 py-2.5 rounded-lg bg-white/90 border border-[#f5d58a]">
          <div className="flex items-center gap-1.5 mb-1 text-xs font-bold text-[#b9560e]">
            <span aria-hidden>⚡</span>
            {fullScoreKorean ? '암기 요령' : <>速记口诀 <span className="font-normal text-gray-500">암기 요령</span></>}
            {!fullScoreKorean && (
              <button type="button" onClick={() => speakZh(q.kj![0].replace(/[【】]/g, ''))} aria-label="암기 요령 읽어 주기" className="ml-auto w-7 h-7 rounded-full text-[#2a8bc9] hover:bg-[#eef7fe]">
                <i className="fa-solid fa-volume-high text-xs"></i>
              </button>
            )}
          </div>
          <p lang="zh-CN" className="text-[17px] font-medium text-gray-900 leading-snug">
            {fullScoreKorean ? <Marked text={q.kj[0]} /> : <ZhText tokens={mjw?.kt[q.id]} dict={mjw?.d} fallback={<Marked text={q.kj[0]} />} />}
          </p>
          {!fullScoreKorean && <p className="text-[12.5px] text-[#c98b2f] leading-snug">{q.kj[1]}</p>}
          <p className="mt-0.5 text-[14px] text-gray-700 leading-snug">
            <Marked text={q.kj[2]} mark="bg-transparent font-bold text-gray-900" />
          </p>
        </div>
      )}
      <h4 className="text-base font-medium text-gray-800 mb-1.5">
        {correct === true && <span className="mr-2 text-green-600">⭕ 정답이에요!</span>}
        {correct === false && <span className="mr-2 text-[#e74c3c]">❌ 틀렸어요.</span>}
        <span className={correct === null ? '' : 'text-gray-600 font-normal'}>
          {multi ? `정답 ${(q.ma ?? '').split('').join('·')}` : fullScoreKorean ? (
            <>정답 {LETTERS[q.a]}. {koreanOnlyText(answerMain ?? '')}</>
          ) : (
            `정답 ${LETTERS[q.a]}. ${answerMain}`
          )}
          {answerSub && !fullScoreKorean && <span className="text-gray-500 font-normal"> ({answerSub})</span>}
        </span>
      </h4>
      {q.e && (
        <p className="text-[15px] text-gray-700 leading-relaxed">
          <i className="fa-solid fa-lightbulb mr-1.5 text-[#f1b10f]"></i>
          {fullScoreKorean ? <BlurredChineseParts key={`e-${q.id}`} text={q.e} /> : q.e}
        </p>
      )}
      {fastTip(q) && <p className="mt-1.5 text-[15px] text-[#b9560e] leading-relaxed">⚡ {fastTip(q)}</p>}
      {q.sm && !fullScoreKorean && (
        <div className="mt-2 px-3 py-2 rounded-lg bg-white/80 border border-gray-200">
          <div className="mb-0.5 text-xs font-bold text-[#2a8bc9]">📌 핵심 요약</div>
          <p lang="zh-CN" className="text-[15px] text-gray-900 leading-snug">
            <ZhText tokens={mjw?.st[q.id]} dict={mjw?.d} fallback={q.sm[0]} />
          </p>
          <p className="text-[12.5px] text-[#c98b2f] leading-snug">{q.sm[1]}</p>
          <p className="mt-0.5 text-[14px] text-gray-700 leading-snug">{q.sm[2]}</p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {q.ko && !fullScoreKorean && (
          <button
            type="button"
            onClick={() => openWordStudy(q)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#fff4d6] border border-[#f5d58a] text-sm font-medium text-[#b9560e] hover:bg-[#ffecb8]"
          >
            <span aria-hidden>📖</span> 단어 공부해요
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            askAi({
              label: correct === false && !multi ? `${LETTERS[selected!]}번이 왜 틀렸는지 설명해 줘` : '이 문제 정답 이유를 자세히 설명해 줘',
              prompt: fullScoreKorean ? fullScoreKoreanExplainPrompt(q, multi ? undefined : selected) : explainPrompt(q, multi ? undefined : selected),
              fresh: fullScoreKorean,
            })
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#bfe2fa] bg-white text-sm text-[#2a8bc9] hover:bg-[#eef7fe]"
        >
          <span aria-hidden>🤖</span> AI에게 더 자세히 묻기
        </button>
        {!isXuefaQuestion(q.id) && !q.ko && <QuestionVideoButton q={q} />}
      </div>
    </div>
  );
}

export type Progress = { index: number; answers: Record<number, number[]>; total?: number; correct?: number; wrong?: number };

// 연습 문제 풀이 (순서 연습, 주제별 연습, 즐겨찾기 공통)
export function PracticeQuiz({
  questions,
  title,
  breadcrumb,
  storageKey,
  onBack,
  backLabel,
  onReviewWrong,
}: {
  questions: DLQuestion[];
  title: string;
  breadcrumb: string;
  storageKey?: string;
  onBack: () => void;
  backLabel: string;
  onReviewWrong?: () => void;
}) {
  const { version } = useDriverLicenseRecords();
  const [progress, setProgress] = useState<Progress>(() =>
    storageKey ? getProgress<Progress>(storageKey) ?? { index: 0, answers: {} } : { index: 0, answers: {} },
  );
  const [autoNext, setAutoNext] = useState(() => readStore('dl-auto-next', false));
  // 만점 교육(중국어 문제): 한국어 번역 보이기
  // 보기 단계는 만점 교육(중국어 시험)에만 — 필기시험은 한국어만
  const hasKo = useMemo(() => questions.some((item) => item.ko), [questions]);
  const [level, setLevel] = useMjLevel();
  usePhoneFullscreen();
  const [slide, setSlide] = useState<'next' | 'prev' | null>(null);
  const [explanationChoice, setExplanationChoice] = useState<{ questionId: number; open: boolean } | null>(null);
  const [showSheet, setShowSheet] = useState(false);
  const [favorites, setFavorites] = useState<number[]>(getFavorites);
  const timer = useRef<number>();
  const loadedVersion = useRef(version);
  const panelRef = useRef<HTMLDivElement>(null);
  const explanationRef = useRef<HTMLDivElement>(null);
  const currentCellRef = useRef<HTMLButtonElement>(null);

  const index = Math.min(progress.index, questions.length - 1);
  const q = questions[index];
  useQuestionImagePrefetch(questions, index);
  const answered = progress.answers[q.id];
  const isMultiQ = q.t === 'm';
  // 다답형: 고르는 중인 보기들 ('답 확인'을 눌러야 채점)
  const [picks, setPicks] = useState<number[]>([]);
  useEffect(() => {
    setPicks([]);
  }, [q.id]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // AI 도우미 버튼을 누르면 지금 보는 문제를 바로 설명받을 수 있게
  useEffect(() => {
    const selected = q.t === 'm' ? undefined : answered?.[0];
    setAiContext({
      title: `${title} ${index + 1}번 문제`,
      label: selected !== undefined && selected !== q.a ? `${LETTERS[selected]}번이 왜 틀렸는지 설명해 줘` : '이 문제 정답·오답 이유를 설명해 줘',
      prompt: explainPrompt(q, selected),
      // 만점 교육·학법 감점 문제는 AI 질문 대신 '요점 포인트': 정답·핵심 요약·速记口诀·해설·핵심 단어를 바로 정리해 보여 줌
      action: q.ko ? { label: '📖 요점 포인트', ask: `${index + 1}번 문제 요점 포인트 정리해 줘`, reply: keyPointsReply(q, level === 1 && !isXuefaQuestion(q.id)) } : undefined,
    });
  }, [q, index, title, answered, level]);
  useEffect(() => () => setAiContext(null), []);

  // 풀이 화면이 열려 있는 동안 뒤 페이지가 스크롤되지 않게
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  // 문제가 바뀌면 맨 위부터, 해설이 열리면 해설이 보이도록 (아래 버튼 줄은 항상 고정)
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [index]);
  const explanationOpen = explanationChoice?.questionId === q.id ? explanationChoice.open : !!answered;
  // 해설을 수동으로 열거나 닫아도 답 확인 후 기본값은 열린 상태로 돌아간다.
  const toggleExplanation = () => {
    if (!explanationOpen) scrollToExplanation();
    setExplanationChoice({ questionId: q.id, open: !explanationOpen });
  };
  // 답을 고르거나 해설을 열었을 때만 (다시 찾아온 문제는 맨 위부터 보여 줌)
  const scrollToExplanation = () =>
    window.setTimeout(() => explanationRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
  // 답안지를 열면 지금 문제 번호가 보이도록
  useEffect(() => {
    if (showSheet) currentCellRef.current?.scrollIntoView({ block: 'center' });
  }, [showSheet]);

  // 다른 기기에서 푼 기록을 받아오면 진도·즐겨찾기를 다시 읽음
  useEffect(() => {
    if (loadedVersion.current === version) return;
    loadedVersion.current = version;
    if (storageKey) setProgress(getProgress<Progress>(storageKey) ?? { index: 0, answers: {} });
    setFavorites(getFavorites());
  }, [version, storageKey]);

  const stats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    for (const item of questions) {
      const selected = progress.answers[item.id];
      if (!selected) continue;
      if (isCorrect(item, selected)) correct++;
      else wrong++;
    }
    return { correct, wrong };
  }, [questions, progress.answers]);
  useEffect(() => {
    if (storageKey) saveProgress(storageKey, { ...progress, total: questions.length, correct: stats.correct, wrong: stats.wrong });
  }, [storageKey, progress, questions.length, stats]);

  const accuracy = stats.correct + stats.wrong > 0 ? Math.round((stats.correct / (stats.correct + stats.wrong)) * 100) : 0;

  const goTo = (target: number) => {
    window.clearTimeout(timer.current);
    if (target !== index) setSlide(target > index ? 'next' : 'prev');
    setProgress((p) => ({ ...p, index: Math.max(0, Math.min(questions.length - 1, target)) }));
    setExplanationChoice(null);
  };

  const finishAnswer = (chosen: number[]) => {
    const ok = isCorrect(q, chosen);
    playTone(ok);
    setProgress((p) => ({ ...p, answers: { ...p.answers, [q.id]: chosen } }));
    // 틀린 문제만 기록: 다시 맞혀도 목록에서 저절로 빠지지 않고, 목록의 '지우기'로 직접 뺌
    if (!ok) recordAnswers([{ id: q.id, selected: chosen[0], correct: false }]);
    scrollToExplanation();
    setExplanationChoice(null);
    if (ok && autoNext && index < questions.length - 1) timer.current = window.setTimeout(() => goTo(index + 1), 1500);
  };
  const handleSelect = (i: number) => {
    if (answered) return;
    if (isMultiQ) {
      // 다답형은 눌러서 고르기·빼기, '답 확인'으로 채점
      setPicks((list) => (list.includes(i) ? list.filter((x) => x !== i) : [...list, i].sort()));
      return;
    }
    finishAnswer([i]);
  };
  const submitPicks = () => {
    if (answered || !isMultiQ || picks.length === 0) return;
    finishAnswer([...picks].sort());
  };

  const swipe = useSwipe(
    () => goTo(index - 1),
    () => goTo(index + 1),
  );

  const toggleFavorite = () => {
    const next = favorites.includes(q.id) ? favorites.filter((id) => id !== q.id) : [...favorites, q.id];
    setFavorites(next);
    saveFavorites(next);
  };

  const resetProgress = () => {
    if (!window.confirm('풀이 기록을 모두 지우고 처음부터 다시 풀까요?')) return;
    window.clearTimeout(timer.current);
    setProgress({ index: 0, answers: {} });
    setExplanationChoice(null);
  };

  const isFavorite = favorites.includes(q.id);
  const finished = stats.correct + stats.wrong === questions.length;
  const wrongCount = useMemo(() => {
    const wrong = readWrong();
    return questions.filter((item) => item.id in wrong).length;
  }, [questions, progress.answers, version]);

  // 키보드 (데스크톱): ← → 이전·다음 문제, 1~4 또는 A~D 로 답 고르기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || showSheet) return;
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight') goTo(index + 1);
      else if (e.key === 'ArrowLeft') goTo(index - 1);
      else if (e.key === 'Enter' && isMultiQ && !answered) submitPicks();
      else if (!answered) {
        const choice = Math.max('1234'.indexOf(e.key), 'abcd'.indexOf(e.key.toLowerCase()));
        if (choice >= 0 && choice < optionsOf(q).length) handleSelect(choice);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // 한 화면 풀이: 위(뒤로·현재 위치·답안지·즐겨찾기) / 가운데(문제·그림·보기·해설) / 아래 고정(이전·해설·다음)
  return (
    <div className="fixed inset-0 z-[1000] bg-white flex flex-col" style={{ height: '100dvh' }} role="dialog" aria-modal="true" aria-label={title}>
      {/* 휴대폰: 위에는 뒤로 화살표만 */}
      <div className="lg:hidden flex-none h-11 flex items-center px-1">
        <button
          onClick={onBack}
          aria-label={backLabel}
          title={backLabel}
          className="w-11 h-11 rounded-full flex items-center justify-center text-gray-700 active:bg-gray-100"
        >
          <i className="fa-solid fa-chevron-left text-xl"></i>
        </button>
        {hasKo && <LevelBar level={level} onChange={setLevel} />}
      </div>
      <SwipeHint />

      <div
        ref={panelRef}
        {...swipe}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-8 pt-1 pb-3.5 sm:py-5 lg:pt-6 [@media(max-height:700px)]:py-1.5"
      >
        <div key={q.id} className={`max-w-[1100px] mx-auto ${slide === 'next' ? 'dl-swipe-next' : slide === 'prev' ? 'dl-swipe-prev' : ''}`}>
          {/* 노트북: 페이지형 헤더 (뒤로·현재 위치·진행률·답안지) */}
          <div className="hidden lg:block">
            <BackButton onClick={onBack} label={backLabel} />

            <div className="text-sm text-gray-400 mb-6">
              현재위치: {breadcrumb}
              <span className="mx-1">&gt;</span>
              <strong className="text-gray-700">{title}</strong>
            </div>

            <div className="flex items-center gap-3 mb-6">
              <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#37a7f0] transition-all" style={{ width: `${((stats.correct + stats.wrong) / questions.length) * 100}%` }}></div>
              </div>
              <button
                onClick={() => setShowSheet(true)}
                aria-label="답안지 보기"
                className="shrink-0 flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#37a7f0]"
              >
                <i className="fa-solid fa-table-cells"></i>답안지 {index + 1}/{questions.length}
              </button>
            </div>
          </div>

          <QuestionCard
            q={q}
            label={`${index + 1}.`}
            selected={answered ?? (isMultiQ ? picks : [])}
            reveal={!!answered}
            onSelect={answered ? undefined : handleSelect}
            compact
            level={level}
            headerRight={
              <div className="hidden lg:flex shrink-0 items-center gap-2">
                {hasKo && <LevelSwitch level={level} onChange={setLevel} size="sm" />}
                <button
                  onClick={toggleFavorite}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded border text-xs transition-colors ${
                    isFavorite ? 'bg-[#fff3cd] border-[#ffc107] text-[#856404]' : 'bg-gray-50 border-gray-300 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <i className={`fa-${isFavorite ? 'solid' : 'regular'} fa-star`}></i> 즐겨찾기
                </button>
              </div>
            }
          />
          {isMultiQ && !answered && (
            // 다답형: 여러 개 고른 뒤 확인
            <div className="mt-3 flex items-center gap-3 lg:max-w-[760px]">
              <button
                type="button"
                onClick={submitPicks}
                disabled={picks.length === 0}
                className="flex-1 sm:flex-none sm:min-w-[200px] h-12 rounded-xl text-[16px] font-medium text-white bg-[#37a7f0] disabled:bg-gray-300"
              >
                답 확인 {picks.length > 0 ? `(${picks.map((i) => LETTERS[i]).join('·')})` : ''}
              </button>
              <span className="text-[13px] text-gray-500">정답을 모두 골라야 맞아요</span>
            </div>
          )}
          {explanationOpen && (
            <div ref={explanationRef} className="scroll-mb-3">
              <ExplanationBox q={q} selected={answered?.[0]} picks={isMultiQ ? answered : undefined} compact level={hasKo ? level : undefined} />
            </div>
          )}
          {finished && (
            <div className="mt-3 p-3.5 sm:p-4 rounded-lg bg-green-50 border border-green-200 flex flex-wrap items-center gap-3">
              <span className="text-gray-800 text-[15px]">
                <i className="fa-solid fa-flag-checkered mr-2 text-[#2ecc71]"></i>
                {questions.length}문제를 모두 풀었어요. 정답 {stats.correct} · 오답 {stats.wrong}
              </span>
              {onReviewWrong && wrongCount > 0 && (
                <button onClick={onReviewWrong} className="sm:ml-auto px-4 py-2 rounded-lg text-white text-sm bg-[#e74c3c] hover:opacity-90">
                  틀린 문제만 보기 ({wrongCount})
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 휴대폰: 아래에는 맞은·틀린 수, 답안지(번호), 해설, 즐겨찾기만 (이전·다음은 좌우로 밀기, 보기 단계는 위) */}
      <div className="lg:hidden flex-none border-t border-gray-200 bg-white px-1.5">
        <div className="h-12 flex items-center gap-0.5">
          <span className="flex items-center gap-1.5 px-2 text-[15px] text-gray-700 tabular-nums" aria-label={`맞은 문제 ${stats.correct}개`}>
            <i className="fa-solid fa-circle-check text-[#2ecc71] text-[17px]"></i>
            {stats.correct}
          </span>
          <span className="flex items-center gap-1.5 px-2 text-[15px] text-gray-700 tabular-nums" aria-label={`틀린 문제 ${stats.wrong}개`}>
            <i className="fa-solid fa-circle-xmark text-[#e74c3c] text-[17px]"></i>
            {stats.wrong}
          </span>
          <button
            onClick={() => setShowSheet(true)}
            aria-label="답안지 보기"
            className="flex items-center gap-1.5 h-10 px-2 rounded-lg text-[15px] text-gray-700 tabular-nums active:bg-gray-100"
          >
            <i className="fa-solid fa-table-cells text-gray-400"></i>
            {index + 1}/{questions.length}
          </button>
          <div className="flex-1"></div>
          <button
            onClick={toggleExplanation}
            aria-pressed={explanationOpen}
            aria-label="해설 보기"
            className={`w-10 h-10 rounded-full flex items-center justify-center text-[18px] ${explanationOpen ? 'bg-[#e3f2fd]' : 'active:bg-gray-100'}`}
          >
            <i className={`fa-${explanationOpen ? 'solid' : 'regular'} fa-lightbulb text-[#f1b10f]`}></i>
          </button>
          <button
            onClick={toggleFavorite}
            aria-label={isFavorite ? '즐겨찾기 해제' : '즐겨찾기'}
            aria-pressed={isFavorite}
            className={`w-10 h-10 rounded-full flex items-center justify-center text-[18px] active:bg-gray-100 ${isFavorite ? 'text-[#f1b10f]' : 'text-gray-400'}`}
          >
            <i className={`fa-${isFavorite ? 'solid' : 'regular'} fa-star`}></i>
          </button>
        </div>
      </div>

      {/* 노트북: 아래 버튼 줄 (양쪽 끝 이전·다음, 가운데 해설) */}
      <div className="hidden lg:block flex-none border-t border-gray-200 bg-white px-3 sm:px-8 py-2.5">
        <div className="max-w-[1100px] mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
            className="justify-self-start w-full max-w-[150px] h-12 rounded-xl border border-gray-300 bg-white text-[15px] font-medium text-gray-700 hover:border-[#37a7f0] active:bg-gray-100 disabled:text-gray-300 disabled:border-gray-200"
          >
            <i className="fa-solid fa-chevron-left mr-1.5"></i>이전
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleExplanation}
              aria-pressed={explanationOpen}
              className={`h-12 px-4 rounded-xl border text-[14px] transition-colors ${
                explanationOpen ? 'bg-[#e3f2fd] border-[#37a7f0] text-[#2a8bc9]' : 'bg-[#f7f7f7] border-gray-300 text-gray-700 hover:border-[#37a7f0] active:bg-gray-200'
              }`}
            >
              <i className="fa-solid fa-lightbulb mr-1.5 text-[#f1b10f]"></i>해설<span className="hidden sm:inline"> 보기</span>
            </button>
            {onReviewWrong && (
              <button
                onClick={onReviewWrong}
                className="hidden sm:inline-flex items-center h-12 px-4 rounded-xl border border-[#f1b7b1] bg-white text-[14px] text-[#e74c3c] hover:bg-red-50"
              >
                틀린 문제 ({wrongCount})
              </button>
            )}
          </div>
          <button
            onClick={() => goTo(index + 1)}
            disabled={index === questions.length - 1}
            className="justify-self-end w-full max-w-[150px] h-12 rounded-xl bg-[#37a7f0] text-[15px] font-medium text-white hover:bg-[#2a8bc9] active:bg-[#2a8bc9] disabled:bg-gray-300"
          >
            다음<i className="fa-solid fa-chevron-right ml-1.5"></i>
          </button>
        </div>
      </div>

      {/* 답안지: 번호를 눌러 이동, 정답·오답·정답률, 틀린 문제·자동 넘김·처음부터 다시 */}
      {showSheet && (
        <div className="fixed inset-0 z-10 bg-black/30 flex items-end justify-center" onClick={() => setShowSheet(false)}>
          <div className="w-full sm:max-w-2xl bg-white rounded-t-2xl shadow-2xl dl-sheet-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
              <div className="text-base font-medium text-gray-800">답안지 ({questions.length}문제)</div>
              <button
                onClick={() => setShowSheet(false)}
                aria-label="답안지 닫기"
                className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 text-lg hover:bg-gray-100"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="px-5 pt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
              <span>
                정답 <b className="text-[#2ecc71]">{stats.correct}</b>
              </span>
              <span>
                오답 <b className="text-[#e74c3c]">{stats.wrong}</b>
              </span>
              <span>정답률 {accuracy}%</span>
              <label className="ml-auto flex items-center gap-1.5 cursor-pointer text-gray-700">
                <input
                  type="checkbox"
                  checked={autoNext}
                  onChange={(e) => {
                    setAutoNext(e.target.checked);
                    writeStore('dl-auto-next', e.target.checked);
                  }}
                />
                정답 시 자동 넘김
              </label>
            </div>
            {(onReviewWrong || storageKey) && (
              <div className="px-5 pt-3 flex flex-wrap items-center gap-2">
                {onReviewWrong && (
                  <button
                    onClick={onReviewWrong}
                    className="h-10 px-4 rounded-lg border border-[#f1b7b1] bg-white text-sm text-[#e74c3c] hover:bg-red-50"
                  >
                    <i className="fa-solid fa-rotate-left mr-1.5"></i>틀린 문제 ({wrongCount})
                  </button>
                )}
                {storageKey && (
                  <button onClick={resetProgress} className="ml-auto h-10 px-3 text-sm text-gray-500 hover:text-[#e74c3c]">
                    처음부터 다시
                  </button>
                )}
              </div>
            )}
            <div className="max-h-[45vh] overflow-y-auto px-5 py-4">
              <div className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(40px,1fr))]">
                {questions.map((item, i) => {
                  const selected = progress.answers[item.id];
                  let tone = 'bg-white border-gray-300 text-gray-600';
                  if (i === index) tone = 'bg-[#37a7f0] border-[#37a7f0] text-white font-bold';
                  else if (selected)
                    tone = isCorrect(item, selected) ? 'bg-green-50 border-green-500 text-green-700' : 'bg-red-50 border-red-400 text-red-600';
                  return (
                    <button
                      key={item.id}
                      ref={i === index ? currentCellRef : undefined}
                      onClick={() => {
                        goTo(i);
                        setShowSheet(false);
                      }}
                      className={`aspect-square rounded border text-xs sm:text-[13px] flex items-center justify-center hover:border-[#37a7f0] ${tone}`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-500 pb-1">
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm border border-[#37a7f0] bg-[#37a7f0] inline-block"></span>현재 문제
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm border border-green-500 bg-green-50 inline-block"></span>정답
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm border border-red-400 bg-red-50 inline-block"></span>오답
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SequentialPracticePage({ onBack }: { onBack: () => void }) {
  const { data, failed } = useDriverLicenseData();
  const [showWrong, setShowWrong] = useState(false);
  if (!data) return <LoadingState failed={failed} onBack={onBack} />;
  if (showWrong) {
    return (
      <WrongNotes
        pool={data.questions}
        title="순서 연습"
        breadcrumb="홈 > 모의고사 > 소형차 필기(과목1)"
        onBack={() => setShowWrong(false)}
        backLabel="순서 연습으로 돌아가기"
      />
    );
  }
  return (
    <PracticeQuiz
      questions={data.questions}
      title="순서 연습"
      breadcrumb="홈 > 모의고사 > 소형차 필기(과목1)"
      storageKey={SEQUENTIAL_KEY}
      onBack={onBack}
      backLabel="필기시험으로 돌아가기"
      onReviewWrong={() => setShowWrong(true)}
    />
  );
}

// 틀린 문제만 모아 보기 → 다시 풀기 (맞혀도 남음, 문제마다 '지우기'로 뺌)
export function WrongNotes({
  pool,
  title,
  breadcrumb,
  onBack,
  backLabel,
  onVocabTest,
}: {
  pool: DLQuestion[];
  title: string;
  breadcrumb: string;
  onBack: () => void;
  backLabel: string;
  onVocabTest?: (questions: DLQuestion[]) => void; // 만점 교육·학법 감점: 이 틀린 문제들의 단어로 단어 시험
}) {
  const [retry, setRetry] = useState<{ questions: DLQuestion[]; key: number } | null>(null);
  const [version, setVersion] = useState(0);
  const records = useDriverLicenseRecords();
  const wrong = useMemo(() => readWrong(), [retry, version, records.version]);
  const items = useMemo(() => pool.map((q, i) => ({ q, no: i + 1 })).filter(({ q }) => q.id in wrong), [pool, wrong]);

  if (retry) {
    return (
      <PracticeQuiz
        key={retry.key}
        questions={retry.questions}
        title={`${title} · 틀린 문제 다시 풀기`}
        breadcrumb={breadcrumb}
        onBack={() => setRetry(null)}
        backLabel="틀린 문제 목록으로 돌아가기"
      />
    );
  }

  const clear = () => {
    if (!window.confirm('이 목록의 틀린 문제 기록을 모두 지울까요?')) return;
    recordAnswers(items.map(({ q }) => ({ id: q.id, selected: q.a, correct: true })));
    setVersion((v) => v + 1);
  };

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-5 py-8 sm:py-12">
      <BackButton onClick={onBack} label={backLabel} />
      <div className="text-sm text-gray-400 mb-6">
        현재위치: {breadcrumb}
        <span className="mx-1">&gt;</span>
        <strong className="text-gray-700">{title} 틀린 문제</strong>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-2">
        <h1 className="text-2xl font-bold text-[#2c3e50] mr-auto">
          <i className="fa-solid fa-circle-xmark mr-2 text-[#e74c3c]"></i>틀린 문제 {items.length}개
        </h1>
        {items.length > 0 && (
          <>
            <button
              onClick={() => setRetry({ questions: items.map(({ q }) => q), key: Date.now() })}
              className="px-5 py-2.5 rounded text-white bg-[#37a7f0] hover:bg-[#2a8bc9]"
            >
              틀린 문제 다시 풀기
            </button>
            {onVocabTest && (
              <button
                onClick={() => onVocabTest(items.map(({ q }) => q))}
                className="px-5 py-2.5 rounded border border-[#37a7f0] text-[#2a8bc9] bg-white hover:bg-[#eef7fe]"
              >
                📘 이 문제들 단어 시험 보기
              </button>
            )}
            <button onClick={clear} className="text-sm text-gray-500 hover:text-[#e74c3c]">
              기록 지우기
            </button>
          </>
        )}
      </div>
      <p className="text-sm text-gray-500 mb-8">내가 고른 답은 빨간색, 정답은 초록색입니다. 다시 풀어서 맞혀도 목록에 남아요. 다 익힌 문제는 '지우기'로 빼 주세요.</p>

      {items.length === 0 ? (
        <div className="p-8 text-center text-gray-500 bg-gray-50 rounded-lg">틀린 문제가 없어요. 잘하고 있어요!</div>
      ) : (
        <div className="flex flex-col gap-6">
          {items.map(({ q, no }) => (
            <div key={q.id} className="p-5 border border-gray-200 rounded-lg">
              <div className="flex justify-end -mt-1 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    recordAnswers([{ id: q.id, selected: q.a, correct: true }]);
                    setVersion((v) => v + 1);
                  }}
                  className="text-xs px-2.5 py-1 rounded-full border border-gray-200 text-gray-500 hover:border-[#e74c3c] hover:text-[#e74c3c]"
                >
                  <i className="fa-solid fa-xmark mr-1"></i>지우기
                </button>
              </div>
              <QuestionCard q={q} label={`${no}.`} selected={[wrong[q.id]]} reveal />
              <ExplanationBox q={q} selected={wrong[q.id]} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 상단 메뉴 '틀린문제': 필기시험 · 만점 교육 · 학법 감점에서 틀린 문제를 모두 모아 봄 (DriverLicenseReview)
export function WrongNotesPage({ onBack }: { onBack: () => void }) {
  return <ReviewHub kind="wrong" onBack={onBack} backLabel="필기시험으로 돌아가기" />;
}

// 필기시험 홈의 통계용: 순서 연습 진행 상황
export function readSequentialStats() {
  const progress = getProgress<Progress>(SEQUENTIAL_KEY);
  if (!progress?.total) return null;
  return { total: progress.total, correct: progress.correct ?? 0, wrong: progress.wrong ?? 0 };
}

type PracticeGroup = { key: string; title: string; questions: DLQuestion[] };
type StageView =
  | { mode: 'list' }
  | { mode: 'intro'; group: PracticeGroup }
  | { mode: 'quiz'; group: PracticeGroup; random: boolean; questions: DLQuestion[]; key: number }
  | { mode: 'wrong'; group: PracticeGroup };

const STAGE_BREADCRUMB = '홈 > 모의고사 > 소형차 필기(과목1) > 주제별 연습';

// 그림 사전 한 주제: 그림마다 이름(정답) + 해설, 처음엔 6장만 → '모두 보기' (그림 문제는 아래 '이 내용 체크'에 함께 들어감)
const GUIDE_PREVIEW = 6;
export function PictureGuideBlock({
  pictures,
  onZoom,
}: {
  pictures: GuidePicture[];
  onZoom: (pic: { src: string; caption?: string }) => void;
}) {
  const [all, setAll] = useState(false);
  if (pictures.length === 0) return null;
  const shown = all ? pictures : pictures.slice(0, GUIDE_PREVIEW);
  return (
    <div className="mt-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-sm font-medium text-gray-700">
          <i className="fa-regular fa-images mr-1.5 text-[#2a8bc9]"></i>그림으로 보기
        </span>
        <span className="text-xs text-gray-500">기출 그림 {pictures.length}장</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {shown.map((pic) => (
          <figure key={pic.img} className="flex flex-col rounded-lg border border-gray-200 bg-white overflow-hidden">
            <img
              src={imageUrl(pic.img)}
              alt={pic.name ?? pic.desc}
              loading="lazy"
              onClick={() => onZoom({ src: pic.img, caption: [pic.ask && `Q. ${pic.ask}`, pic.name && (pic.ask ? `정답: ${pic.name}` : pic.name), pic.desc].filter(Boolean).join(' — ') })}
              className="w-full h-28 sm:h-36 object-contain bg-white cursor-zoom-in p-1.5"
            />
            <figcaption className="px-2 pb-2 pt-1 border-t border-gray-100 text-left">
              {pic.ask && <div className="text-[11.5px] sm:text-xs text-gray-500 leading-snug mb-0.5">Q. {pic.ask}</div>}
              {pic.name && (
                <div className="text-[13px] sm:text-sm font-medium text-gray-900 leading-snug">
                  {pic.ask && <span className="text-green-700 mr-1">정답</span>}
                  {pic.name}
                </div>
              )}
              {pic.desc && <div className="mt-0.5 text-[11.5px] sm:text-xs text-gray-600 leading-snug">{pic.desc}</div>}
            </figcaption>
          </figure>
        ))}
      </div>
      {pictures.length > GUIDE_PREVIEW && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-2.5 w-full py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:border-[#37a7f0] hover:text-[#2a8bc9]"
        >
          {all ? '그림 접기' : `그림 ${pictures.length}장 모두 보기 (${pictures.length - GUIDE_PREVIEW}장 더)`}
          <i className={`fa-solid fa-chevron-${all ? 'up' : 'down'} ml-1.5 text-xs`}></i>
        </button>
      )}
    </div>
  );
}

// '이 내용 체크' 하나에: 소주제 기출 예시·관련 기출 + 그 소주제의 그림 기출 전체 (같은 문제는 한 번만)
function sectionChecksWithPictures(
  section: StageSection,
  examples: DLQuestion[],
  pool: DLQuestion[],
  itemKey: string,
  pictures?: DLQuestion[],
) {
  const base = sectionCheckQuestions(section, examples, pool, itemKey);
  if (!pictures?.length) return base;
  const seen = new Set(base.map((q) => q.id));
  const extra = bankCheckQuestions(pictures as never, itemKey).filter((q) => !seen.has(q.id) && (seen.add(q.id), true));
  return [...base, ...extra];
}

// 영역 설명: 영역 소개 · 소주제별 핵심 내용(내용 체크) · 함정 · 암기 요령을 보고 풀기 시작
export function StageIntro({
  group,
  info,
  onStart,
  onWrong,
  onBack,
  embedded = false,
}: {
  group: PracticeGroup;
  info?: StageInfo;
  onStart: (random: boolean) => void;
  onWrong: () => void;
  onBack: () => void;
  embedded?: boolean;
}) {
  useDriverLicenseRecords();
  const saved = getProgress<Progress>(group.key);
  const solved = saved ? Object.keys(saved.answers).length : 0;
  const wrong = readWrong();
  const wrongCount = group.questions.filter((q) => q.id in wrong).length;
  const images = group.questions.filter((q) => q.img).length;
  const [closed, setClosed] = useState<Set<number>>(() => new Set());
  const byId = useMemo(() => new Map(group.questions.map((q) => [q.id, q])), [group.questions]);
  // 그림은 영역 안에서 점수가 가장 높은 소주제에만 배정 (중복 표시 방지)
  const galleries = useMemo(
    () => buildSectionGalleries(info?.sections ?? [], group.questions),
    [info, group.questions],
  );
  // 교통 신호·차량 기초·그림 문제 집중 연습: 표지·표시·신호·계기판 그림을 빠짐없이 (이름 + 설명 + 그림 체크)
  const guide = useMemo(() => buildPictureGuide(group.key, info?.sections ?? [], group.questions, dataCache?.imgSize), [group.key, info, group.questions]);
  const guideTotal = guide ? [...guide.pictures.values()].reduce((n, list) => n + list.length, 0) : 0;
  const stageCheckPrefix = `stage:${group.key}:`;
  const checked = info?.sections ? checkedCount(stageCheckPrefix) : 0;
  const [, bumpChecks] = useState(0);
  // 소주제 기출 그림 클릭 확대
  const [zoomPic, setZoomPic] = useState<{ src: string; caption?: string } | null>(null);

  const startButtons = (className: string) => (
    <div className={`flex flex-wrap gap-2 sm:gap-3 ${className}`}>
      <button onClick={() => onStart(false)} className="px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg text-white bg-[#37a7f0] hover:bg-[#2a8bc9]">
        <i className="fa-solid fa-play mr-2"></i>
        {solved > 0 && solved < group.questions.length ? `이어서 풀기 (${solved}/${group.questions.length})` : '순서대로 풀기'}
      </button>
      <button
        onClick={() => onStart(true)}
        className="px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg border border-gray-300 bg-white text-gray-700 hover:border-[#37a7f0] hover:text-[#37a7f0]"
      >
        <i className="fa-solid fa-shuffle mr-2"></i>랜덤으로 풀기
      </button>
      <button
        onClick={onWrong}
        disabled={wrongCount === 0}
        className="px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg border border-[#e74c3c] bg-white text-[#e74c3c] hover:bg-red-50 disabled:border-gray-200 disabled:text-gray-300 disabled:hover:bg-white disabled:cursor-not-allowed"
      >
        <i className="fa-solid fa-circle-xmark mr-2"></i>틀린 문제만 보기 ({wrongCount})
      </button>
    </div>
  );

  return (
    <div className={embedded ? 'mb-8' : 'max-w-[1000px] mx-auto px-4 sm:px-5 py-8 sm:py-12'}>
      {!embedded && <BackButton onClick={onBack} label="주제별 연습으로 돌아가기" />}
      {zoomPic && <ImageLightbox src={zoomPic.src} caption={zoomPic.caption} onClose={() => setZoomPic(null)} />}
      {!embedded && (
        <div className="text-sm text-gray-400 mb-6">
          현재위치: {STAGE_BREADCRUMB}
          <span className="mx-1">&gt;</span>
          <strong className="text-gray-700">{group.title}</strong>
        </div>
      )}

      {!embedded && (
        <header className="mb-6">
          {info?.isNew && <span className="inline-block mb-2 px-2 py-0.5 rounded text-xs text-white bg-[#ff6b6b]">2026 신규 영역</span>}
          <h1 className="text-2xl sm:text-3xl font-bold text-[#2c3e50] mb-2">{group.title}</h1>
          <div className="text-sm text-gray-500">
            {group.questions.length}문제 · 그림 문제 {images}개{solved > 0 && ` · ${solved}문제 풀이`}
            {wrongCount > 0 && <span className="text-[#e74c3c]"> · 틀린 문제 {wrongCount}개</span>}
          </div>
        </header>
      )}

      {!embedded && startButtons('mb-8')}

      {info && (
        <>
          <section className="mb-6">
            <h2 className="text-lg font-medium text-gray-800 mb-2">
              <i className="fa-solid fa-book-open mr-2 text-[#37a7f0]"></i>영역 설명
            </h2>
            <p className="text-[15px] text-gray-700 leading-relaxed">{info.summary}</p>
            {guide && guideTotal > 0 && (
              <p className="mt-3 px-3 py-2 rounded-lg bg-[#eef7fe] text-sm text-gray-700">
                <i className="fa-regular fa-images mr-1.5 text-[#2a8bc9]"></i>
                이 영역의 기출 그림 <b>{guideTotal}장</b>을 아래 주제별로 모두 넣고 하나씩 설명했어요. 그림을 누르면 크게 보이고, 주제마다 <b>이 내용 체크</b>에 그 그림이 나온 기출까지 모두 들어 있어요.
              </p>
            )}
          </section>

          {info.sections && info.sections.length > 0 && (
            <section className="mb-6">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-lg font-medium text-gray-800">
                  <i className="fa-solid fa-list-check mr-2 text-[#37a7f0]"></i>핵심 내용 <span className="text-sm font-normal text-gray-500">(기출 기반 · {info.sections.length}개 주제 · 체크 {checked}/{info.sections.length})</span>
                </h2>
                <button
                  onClick={() => setClosed(closed.size ? new Set() : new Set(info.sections!.map((_, i) => i)))}
                  className="shrink-0 text-sm text-[#2a8bc9] hover:underline"
                >
                  {closed.size ? '모두 펼치기' : '모두 접기'}
                </button>
              </div>
              <div className="flex flex-col gap-3">
                {info.sections.map((section, i) => {
                  const open = !closed.has(i);
                  const examples = (section.examples ?? []).map((id) => byId.get(id)).filter((q): q is DLQuestion => !!q);
                  return (
                    <div key={section.title} id={`stage-sec-${i}`} className="border border-gray-200 rounded-lg bg-white overflow-hidden">
                      <button
                        onClick={() => {
                          const next = new Set(closed);
                          if (open) next.add(i);
                          else next.delete(i);
                          setClosed(next);
                        }}
                        className="w-full flex items-center gap-3 px-4 sm:px-5 py-3.5 text-left bg-gray-50 hover:bg-gray-100"
                        aria-expanded={open}
                      >
                        <span className="shrink-0 w-7 h-7 rounded-full bg-[#37a7f0] text-white text-sm flex items-center justify-center">{i + 1}</span>
                        <span className="flex-1 font-medium text-gray-800 text-[15px] sm:text-base">{section.title}</span>
                        <i className={`fa-solid fa-chevron-${open ? 'up' : 'down'} text-gray-400 text-sm`}></i>
                      </button>
                      {open && (
                        <div className="px-4 sm:px-5 py-4">
                          <ul className="flex flex-col gap-2 text-[15px] text-gray-700 leading-relaxed">
                            {section.points.map((point) => (
                              <li key={point} className="flex gap-2">
                                <i className="fa-solid fa-check text-[#37a7f0] mt-1.5 text-xs"></i>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                          {section.memo && (
                            <div className="mt-3 px-3 py-2 bg-[#fff8e1] rounded text-sm text-gray-800">
                              <b className="mr-1.5">암기</b>
                              {section.memo}
                            </div>
                          )}
                          {guide && (guide.pictures.get(section.title)?.length ?? 0) > 0 ? (
                            <PictureGuideBlock
                              pictures={guide.pictures.get(section.title) ?? []}
                              onZoom={setZoomPic}
                            />
                          ) : (
                          (() => {
                            // 해당 소주제에 배정된 기출 그림 (다른 소주제와 중복 없음)
                            const pics = galleries.get(section.title) ?? [];
                            return pics.length > 0 ? (
                              <div className="mt-3">
                                <div className="text-xs text-gray-500 mb-1.5">그림으로 보기 (기출)</div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                  {pics.map((pic) => (
                                    <figure key={pic.img} className="text-center">
                                      <img
                                        src={imageUrl(pic.img)}
                                        alt={pic.caption}
                                        loading="lazy"
                                        onClick={() => setZoomPic({ src: pic.img, caption: pic.caption })}
                                        className="w-full h-32 sm:h-40 object-contain rounded border border-gray-200 bg-white cursor-zoom-in hover:border-[#37a7f0] transition-colors"
                                      />
                                      <figcaption className="mt-1 text-[11px] sm:text-xs leading-snug text-gray-600">{pic.caption}</figcaption>
                                    </figure>
                                  ))}
                                </div>
                              </div>
                            ) : null;
                          })()
                          )}
                          <ContentCheck
                            itemKey={`${stageCheckPrefix}${section.title}`}
                            questions={sectionChecksWithPictures(section, examples, group.questions, `${stageCheckPrefix}${section.title}`, guide?.questions.get(section.title))}
                            onDone={() => {
                              scrollToId(`stage-sec-${i + 1}`);
                              bumpChecks((n) => n + 1);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {(!info.sections || info.sections.length === 0) && !!info.points?.length && (
            <section className="mb-6 bg-gray-50 border border-gray-200 rounded-lg p-5">
              <h3 className="text-base font-medium text-gray-800 mb-2">핵심 내용</h3>
              <ul className="flex flex-col gap-2 text-[15px] text-gray-700 leading-relaxed">
                {info.points!.map((point) => (
                  <li key={point} className="flex gap-2">
                    <i className="fa-solid fa-check text-[#37a7f0] mt-1.5 text-xs"></i>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {info.traps && info.traps.length > 0 && (
            <section className="mb-6 p-4 sm:p-5 bg-[#fdf0ef] border border-[#f5c6c1] rounded-lg">
              <h2 className="text-base font-medium text-[#c0392b] mb-2">
                <i className="fa-solid fa-triangle-exclamation mr-2"></i>자주 틀리는 함정
              </h2>
              <ul className="flex flex-col gap-1.5 text-[15px] text-gray-700 leading-relaxed list-disc pl-5">
                {info.traps.map((trap) => (
                  <li key={trap}>{trap}</li>
                ))}
              </ul>
            </section>
          )}

          {info.tip && (
            <div className="p-4 bg-[#fff8e1] border-l-4 border-[#ffc107] rounded text-[15px] text-gray-800">
              <b className="mr-2">암기 요령</b>
              {info.tip}
            </div>
          )}
        </>
      )}

      {!embedded && startButtons('mt-8')}
    </div>
  );
}

// 주제별 연습: 영역 목록 → 영역 설명 → 문제 풀기 → 틀린 문제만 보기
export function ChapterPracticePage({ onBack, selectedCity }: { onBack: () => void; selectedCity: string }) {
  const { data, failed } = useDriverLicenseData();
  const [view, setView] = useState<StageView>({ mode: 'list' });
  useDriverLicenseRecords();

  const sections = useMemo(() => {
    if (!data) return [];
    return [
      {
        title: '',
        note: '',
        groups: data.chapters.map((chapter) => ({
          key: `a${chapter.id}`,
          title: `제${chapter.id}장 ${chapter.title}`,
          questions: data.questions.filter((q) => q.c === chapter.id),
        })),
      },
      {
        title: '그림 문제 집중 연습',
        note: '실제 시험 100문제 중 절반 이상이 그림(상황 그림·계기판), 교통 표지, 신호등·교통경찰 수신호 문제입니다.',
        groups: (['pic', 'sign', 'sig'] as DLKind[]).map((kind) => ({
          key: `k-${kind}`,
          title: KIND_LABEL[kind],
          questions: data.questions.filter((q) => kindOf(q) === kind),
        })),
      },
    ];
  }, [data]);

  if (!data) return <LoadingState failed={failed} onBack={onBack} />;

  if (view.mode === 'intro') {
    const { group } = view;
    return (
      <StageIntro
        group={group}
        info={STAGE_INFO[group.key]}
        onBack={() => setView({ mode: 'list' })}
        onWrong={() => setView({ mode: 'wrong', group })}
        onStart={(random) =>
          setView({ mode: 'quiz', group, random, questions: random ? shuffle(group.questions) : group.questions, key: Date.now() })
        }
      />
    );
  }

  if (view.mode === 'quiz') {
    const { group } = view;
    return (
      <PracticeQuiz
        key={view.key}
        questions={view.questions}
        title={`${group.title} (${view.random ? '랜덤' : '순서대로'})`}
        breadcrumb={STAGE_BREADCRUMB}
        storageKey={view.random ? undefined : group.key}
        onBack={() => setView({ mode: 'intro', group })}
        backLabel="영역 설명으로 돌아가기"
        onReviewWrong={() => setView({ mode: 'wrong', group })}
      />
    );
  }

  if (view.mode === 'wrong') {
    const { group } = view;
    return (
      <WrongNotes
        pool={group.questions}
        title={group.title}
        breadcrumb={STAGE_BREADCRUMB}
        onBack={() => setView({ mode: 'intro', group })}
        backLabel="영역 설명으로 돌아가기"
      />
    );
  }

  const wrong = readWrong();

  return (
    <div className="max-w-[1200px] mx-auto px-4 py-8">
      <BackButton onClick={onBack} label="필기시험으로 돌아가기" />

      <header className="text-center mb-12">
        <h1 className="text-2xl font-bold text-[#2c3e50] mb-2">{selectedCity} 소형차 필기시험(과목1) 주제별 연습</h1>
        <p className="text-sm text-gray-500">영역 설명을 읽고 문제를 푼 뒤, 틀린 문제만 모아 다시 확인하세요</p>
      </header>

      {sections.map((section) => (
        <section key={section.title} className="mb-12">
          {section.title && (
            <div className="mb-4">
              <h2 className="text-xl font-bold text-[#2c3e50] mb-1">
                <i className="fa-solid fa-images mr-2 text-[#37a7f0]"></i>
                {section.title}
              </h2>
              <p className="text-sm text-gray-500">{section.note}</p>
            </div>
          )}
          <div className="border-t border-gray-100">
            {section.groups.map((group) => {
              const saved = getProgress<Progress>(group.key);
              const solved = saved ? Object.keys(saved.answers).length : 0;
              const wrongCount = group.questions.filter((q) => q.id in wrong).length;
              const info = STAGE_INFO[group.key];
              return (
                <div key={group.key} className="py-6 border-b border-gray-100">
                  <button
                    onClick={() => setView({ mode: 'intro', group })}
                    className="text-left text-base sm:text-lg font-medium text-gray-800 mb-1 hover:text-[#37a7f0]"
                  >
                    {group.title}{' '}
                    <span className="text-gray-500 font-normal text-sm sm:text-base">({group.questions.length}문제)</span>
                    {info?.isNew && <span className="ml-2 px-1.5 py-0.5 rounded text-[11px] text-white bg-[#ff6b6b] align-middle">2026 신규</span>}
                    {solved > 0 && <span className="ml-2 text-xs text-[#37a7f0] font-normal">{solved}문제 풀이</span>}
                  </button>
                  {info && <p className="text-sm text-gray-500 mb-3 line-clamp-2">{info.summary}</p>}
                  <div className="flex flex-wrap gap-x-10 gap-y-2 pl-2.5 text-sm text-gray-600">
                    <button
                      onClick={() => setView({ mode: 'intro', group })}
                      className="flex items-center gap-2 hover:text-[#37a7f0] before:content-['•'] before:text-gray-300 hover:before:text-[#37a7f0]"
                    >
                      영역 설명 보고 풀기
                    </button>
                    {wrongCount > 0 && (
                      <button
                        onClick={() => setView({ mode: 'wrong', group })}
                        className="flex items-center gap-2 text-[#e74c3c] hover:opacity-80 before:content-['•'] before:text-[#e74c3c]"
                      >
                        틀린 문제만 보기 ({wrongCount})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

// 즐겨찾기한 문제 풀이
// 상단 메뉴 '즐겨찾기': 모든 과정에서 별표한 문제 (DriverLicenseReview)
export function FavoritesPractice() {
  return <ReviewHub kind="fav" />;
}

// ───────────────── ⚡ 속성 과정 ─────────────────
// 시험이 얼마 안 남았을 때: ① 암기 구결·요령 카드 → ② 핵심 500문제 → ③ 시험 전날 실전 100문제
const FAST_PROGRESS = 'fast500';
const FAST_CARDS_PROGRESS = 'fast-cards';
const FAST_EXAM_RESULT = 'fast100';
const FAST_BREADCRUMB = '홈 > 필기시험 > 속성 과정';
type FastView =
  | { mode: 'home' }
  | { mode: 'cards' }
  | { mode: 'quiz'; random: boolean; questions: DLQuestion[]; key: number }
  | { mode: 'wrong' };

function fastExamQuestions(data: DLData, fast: DLQuestion[]) {
  const byId = new Map(data.questions.map((q) => [q.id, q]));
  const fixed = (data.fast?.exam ?? []).map((id) => byId.get(id)).filter((q): q is DLQuestion => !!q);
  if (fixed.length >= 50) return { questions: fixed, fromBook: true };
  // 시험 전날 100문제 자료가 없으면 핵심 500문제에서 실제 시험처럼 판단형 40 + 선택형 60
  const judge = shuffle(fast.filter((q) => q.t === 'j'), 20261103).slice(0, EXAM_JUDGE);
  const single = shuffle(fast.filter((q) => q.t !== 'j'), 20261104).slice(0, EXAM_TOTAL - judge.length);
  return { questions: [...judge, ...single], fromBook: false };
}

function FastCards({ onBack }: { onBack: () => void }) {
  useDriverLicenseRecords();
  const { data } = useDriverLicenseData();
  // 카드에 붙은 기출 문제(그림 포함)를 체크에 함께 쓰기 위한 조회 테이블
  const bankById = useMemo(
    () => (data ? new Map(data.questions.map((q) => [q.id, q])) : new Map<number, DLQuestion>()),
    [data],
  );
  const done = new Set(getProgress<{ done: number[] }>(FAST_CARDS_PROGRESS)?.done ?? []);
  const topics = ['전체', ...Array.from(new Set(FAST_CARDS.map((card) => card.topic)))];
  const [topic, setTopic] = useState('전체');
  const [, rerender] = useState(0);
  // 카드 그림 클릭 확대
  const [zoomPic, setZoomPic] = useState<{ src: string; caption?: string } | null>(null);
  const toggle = (i: number) => {
    const next = new Set(done);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    saveProgress(FAST_CARDS_PROGRESS, { done: Array.from(next).sort((a, b) => a - b) });
    rerender((n) => n + 1);
  };
  const cards = FAST_CARDS.map((card, i) => ({ card, i })).filter(({ card }) => topic === '전체' || card.topic === topic);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-5 py-8 sm:py-12">
      <BackButton onClick={onBack} label="속성 과정으로 돌아가기" />
      {zoomPic && <ImageLightbox src={zoomPic.src} caption={zoomPic.caption} onClose={() => setZoomPic(null)} />}
      <h1 className="text-2xl font-bold text-[#2c3e50] mb-1">① 암기 구결·요령</h1>
      <p className="text-sm text-gray-500 mb-5">
        자주 나오는 숫자·규칙을 먼저 외우세요. 외운 카드는 "외웠어요"를 눌러 표시해 두면 진도가 저장돼요. ({done.size}/{FAST_CARDS.length}장 외움 · 체크 {checkedCount('card:')}/{FAST_CARDS.length}장)
      </p>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {topics.map((t) => (
          <button
            key={t}
            onClick={() => setTopic(t)}
            className={`shrink-0 px-3 py-1.5 rounded-full border text-sm ${topic === t ? 'bg-[#37a7f0] border-[#37a7f0] text-white' : 'bg-white border-gray-300 text-gray-700'}`}
          >
            {t}
          </button>
        ))}
      </div>
      {FAST_CARDS.length === 0 ? (
        <div className="p-8 text-center text-gray-500 bg-gray-50 rounded-lg">암기 카드를 준비하고 있어요.</div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {cards.map(({ card, i }) => (
            <div
              key={i}
              id={`fast-card-${i}`}
              className={`p-4 sm:p-5 rounded-lg border ${done.has(i) ? 'border-green-300 bg-green-50/40' : 'border-gray-200 bg-white'}`}
            >
              <div className="flex items-start gap-2 mb-2">
                <span className="shrink-0 px-2 py-0.5 rounded bg-[#eef7fe] text-[#2a8bc9] text-xs">{card.topic}</span>
                <h3 className="flex-1 font-medium text-gray-800">{card.title}</h3>
              </div>
              <ul className="flex flex-col gap-1.5 text-[15px] text-gray-700 leading-relaxed">
                {card.points.map((point) => (
                  <li key={point} className="flex gap-2">
                    <i className="fa-solid fa-check text-[#37a7f0] mt-1.5 text-xs"></i>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              {card.images && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {card.images.map((pic) => (
                    <figure key={pic.src} className="w-[130px] sm:w-[160px] text-center">
                      <img
                        src={imageUrl(pic.src)}
                        alt={pic.caption || card.title}
                        loading="lazy"
                        onClick={() => setZoomPic({ src: pic.src, caption: pic.caption || card.title })}
                        className="w-full h-auto rounded border border-gray-200 bg-white cursor-zoom-in hover:border-[#37a7f0] transition-colors"
                      />
                      {pic.caption && <figcaption className="mt-1 text-xs text-gray-600 leading-snug">{pic.caption}</figcaption>}
                    </figure>
                  ))}
                </div>
              )}
              {card.memo && <div className="mt-3 px-3 py-2 bg-[#fff8e1] rounded text-sm text-gray-800">⚡ {card.memo}</div>}
              <button
                onClick={() => toggle(i)}
                className={`mt-3 text-sm px-3 py-1.5 rounded-full border ${done.has(i) ? 'border-green-500 text-green-700 bg-white' : 'border-gray-300 text-gray-600 bg-white hover:border-[#37a7f0]'}`}
              >
                {done.has(i) ? '✓ 외웠어요' : '외웠어요'}
              </button>
              <ContentCheck
                itemKey={`card:${i}`}
                questions={[
                  ...bankCheckQuestions(
                    (card.bankIds ?? []).map((id) => bankById.get(id)).filter((q): q is DLQuestion => !!q),
                    `card:${i}`,
                  ),
                  ...cardCheckQuestions(card, i),
                ]}
                onDone={() => {
                  scrollToId(`fast-card-${i + 1}`);
                  rerender((n) => n + 1);
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function FastCoursePage({ onBack }: { onBack: () => void }) {
  const { data, failed } = useDriverLicenseData();
  const [view, setView] = useState<FastView>({ mode: 'home' });
  const [session, setSession] = useState<ExamSession | null>(null);
  const [outcome, setOutcome] = useState<ExamOutcome | null>(null);
  useDriverLicenseRecords();

  const fast = useMemo(() => {
    if (!data?.fast) return [];
    const byId = new Map(data.questions.map((q) => [q.id, q]));
    return data.fast.ids.map((id) => byId.get(id)).filter((q): q is DLQuestion => !!q);
  }, [data]);
  const exam = useMemo(() => (data ? fastExamQuestions(data, fast) : { questions: [], fromBook: false }), [data, fast]);

  if (!data) return <LoadingState failed={failed} onBack={onBack} />;

  const title = '⚡ 시험 전날 실전 100문제';
  const startExam = () => {
    setOutcome(null);
    setSession({ no: null, title, questions: exam.questions, answers: {}, startedAt: Date.now() });
    window.scrollTo({ top: 0 });
  };
  const finishExam = (finished: ExamSession) => {
    const score = finished.questions.filter((q, i) => finished.answers[i] === q.a).length;
    recordAnswers(
      finished.questions
        .map((q, i) => ({ id: q.id, selected: finished.answers[i], correct: finished.answers[i] === q.a }))
        .filter((r) => r.selected !== undefined && !r.correct), // 틀린 것만 기록 (맞혀도 목록에서 저절로 빠지지 않음, 지우기로 직접 뺌)
    );
    const prev = getMockResults<MockResult>()[FAST_EXAM_RESULT];
    setMockResult(FAST_EXAM_RESULT, {
      best: Math.max(prev?.best ?? 0, score),
      last: score,
      attempts: (prev?.attempts ?? 0) + 1,
      date: new Date().toLocaleDateString('ko-KR'),
    });
    setSession(null);
    setOutcome({ ...finished, score, seconds: Math.min(EXAM_SECONDS, Math.round((Date.now() - finished.startedAt) / 1000)) });
    window.scrollTo({ top: 0 });
  };

  if (session) {
    return (
      <ExamRunner
        session={session}
        onChange={setSession}
        onSubmit={finishExam}
        onExit={() => {
          if (window.confirm('시험을 그만두시겠어요? 지금까지 고른 답은 저장되지 않습니다.')) setSession(null);
        }}
      />
    );
  }
  if (outcome) {
    return <ExamResult outcome={outcome} chapters={data.chapters} onRetry={startExam} onList={() => setOutcome(null)} listLabel="속성 과정으로" />;
  }
  if (view.mode === 'cards') return <FastCards onBack={() => setView({ mode: 'home' })} />;
  if (view.mode === 'quiz') {
    return (
      <PracticeQuiz
        key={view.key}
        questions={view.questions}
        title={`⚡ 핵심 500문제 (${view.random ? '랜덤' : '순서대로'})`}
        breadcrumb={FAST_BREADCRUMB}
        storageKey={view.random ? undefined : FAST_PROGRESS}
        onBack={() => setView({ mode: 'home' })}
        backLabel="속성 과정으로 돌아가기"
        onReviewWrong={() => setView({ mode: 'wrong' })}
      />
    );
  }
  if (view.mode === 'wrong') {
    return <WrongNotes pool={fast} title="⚡ 핵심 500문제" breadcrumb={FAST_BREADCRUMB} onBack={() => setView({ mode: 'home' })} backLabel="속성 과정으로 돌아가기" />;
  }

  const cardsDone = getProgress<{ done: number[] }>(FAST_CARDS_PROGRESS)?.done.length ?? 0;
  const cardsChecked = checkedCount('card:');
  const saved = getProgress<Progress>(FAST_PROGRESS);
  const solved = saved ? Object.keys(saved.answers).length : 0;
  const wrong = readWrong();
  const wrongCount = fast.filter((q) => q.id in wrong).length;
  const examResult = getMockResults<MockResult>()[FAST_EXAM_RESULT];
  const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);
  const steps: FastStep[] = [
    {
      title: '암기 구결·요령',
      when: '먼저',
      desc: '벌금·벌점·속도·거리처럼 꼭 나오는 숫자와 규칙을 카드로 외워요.',
      progress: pct(cardsDone, FAST_CARDS.length),
      status: `${cardsDone}/${FAST_CARDS.length}장 외움 · 체크 ${cardsChecked}장`,
      actions: [{ label: '카드 보기', kind: 'primary', onClick: () => setView({ mode: 'cards' }) }],
    },
    {
      title: '핵심 500문제',
      when: '그다음',
      desc: '자주 나오는 문제와 새 규정 문제만 골랐어요. 문제마다 ⚡ 풀이 요령이 있어요.',
      progress: pct(solved, fast.length),
      status: `${solved}/${fast.length}문제 풀이${wrongCount ? ` · 틀림 ${wrongCount}` : ''}`,
      actions: [
        {
          label: solved > 0 && solved < fast.length ? `이어서 풀기 (${solved})` : '순서대로 풀기',
          kind: 'primary',
          onClick: () => setView({ mode: 'quiz', random: false, questions: fast, key: Date.now() }),
        },
        { label: '랜덤', onClick: () => setView({ mode: 'quiz', random: true, questions: shuffle(fast), key: Date.now() }) },
        ...(wrongCount ? [{ label: `틀린 문제 ${wrongCount}`, kind: 'danger' as const, onClick: () => setView({ mode: 'wrong' }) }] : []),
      ],
    },
    {
      title: '시험 전날 실전 100문제',
      when: '시험 1일 전',
      desc: exam.fromBook
        ? '실제 시험처럼 100문제를 45분 동안 풀어요. ①·② 단계를 먼저 끝내세요.'
        : '핵심 문제에서 판단형 40 + 선택형 60문제를 골라 45분 동안 풀어요.',
      progress: examResult ? Math.min(100, examResult.best) : 0,
      done: !!examResult && examResult.best >= PASS_SCORE,
      status: examResult ? `최고 ${examResult.best}점 · 최근 ${examResult.last}점 (${examResult.attempts}회)` : '아직 안 봤어요',
      actions: [{ label: '실전 시험 보기', kind: 'primary', onClick: startExam }],
    },
  ];

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-5 pt-6 sm:pt-8 pb-12">
      <BackButton onClick={onBack} label="필기시험으로 돌아가기" />
      <CourseHero
        eyebrow="필기시험 · 시험이 얼마 안 남았을 때"
        title="속성 과정"
        zh="考前速成"
        desc="꼭 나오는 것만 골라 3단계로 빠르게 끝내요."
        stats={[[`${FAST_CARDS.length}장`, '암기 카드'], [`${fast.length}`, '핵심 문제'], ['100', '실전 문제']]}
      />
      <FastSteps steps={steps} note={`전체 ${data.questions.length}문제 중 속성 문제는 다른 연습에서도 ⚡속성 표시로 보여요.`} />
    </div>
  );
}

// ───────────────── 모의고사 ─────────────────

const EXAM_TOTAL = 100;
const EXAM_JUDGE = 40; // 판단형 40 + 단일 선택형 60
export const EXAM_SECONDS = 45 * 60;
export const PASS_SCORE = 90;
// 실전 시험 화면의 큰 회색 버튼 (Pause·Previous·Next·Hand in 모두 같은 색)
// 평평한 회색 버튼: 누르는 효과 없이 마우스를 올렸을 때만 진해짐. 고른 답은 그보다 더 진한 회색으로 남음
const KEY_HOVER = 'transition-colors enabled:hover:bg-[#dcdcdc] enabled:hover:border-[#7a7a7a] enabled:hover:text-black';
const KEY_UP = `border-[#bfbfbf] bg-[#f0f0f0] ${KEY_HOVER}`;
const KEY_DOWN = 'border-[#555] bg-[#b4b4b4] text-black';
const EXAM_BUTTON = `h-[56px] min-w-0 border text-[18px] xl:text-[20px] text-[#333] ${KEY_UP} disabled:text-[#aaa] disabled:cursor-not-allowed`;
// 문제 형태별 구성: 글 45 · 그림 상황 35 · 교통 표지 10 · 신호등·교통경찰 수신호 10
const EXAM_MIX: Record<DLKind, number> = { txt: 45, pic: 35, sign: 10, sig: 10 };
const KINDS: DLKind[] = ['txt', 'pic', 'sign', 'sig'];

// 실전 시험의 판단형 답 표시: 약간 비스듬한 ✓(맞음) · ✗(틀림)
function JudgeMark({ choice, size = 24, weight = 2.8 }: { choice: number; size?: number; weight?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      className="inline-block align-[-0.2em]"
      role="img"
      aria-label={choice === 0 ? '맞음' : '틀림'}
    >
      <path d={choice === 0 ? 'M3 13.5 L9 20 L21.5 4' : 'M6.5 4 L17 20.5 M21 5 L3 19.5'} />
    </svg>
  );
}

export type MockResult = { best: number; last: number; attempts: number; date: string };

// 같은 문제(문구·보기·그림이 모두 같은 중복 문항)는 한 번만 사용
function uniquePool(questions: DLQuestion[]) {
  const seen = new Set<string>();
  return questions.filter((q) => {
    const key = `${q.t}|${q.q}|${(q.o ?? []).join('|')}|${(q.img ?? []).join(',')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// 장별 출제 수: 장의 문제 수에 비례하되, 문제가 있는 장은 최소 1문제씩 (합계 = total)
function allocate(sizes: number[], total: number) {
  const sum = sizes.reduce((a, b) => a + b, 0);
  const raw = sizes.map((n) => (n * total) / sum);
  const quota = raw.map((r, i) => (sizes[i] > 0 ? Math.min(sizes[i], Math.max(1, Math.floor(r))) : 0));
  const byRemainder = raw.map((_, i) => i).sort((a, b) => (raw[b] % 1) - (raw[a] % 1));
  let diff = total - quota.reduce((a, b) => a + b, 0);
  for (let k = 0; diff > 0 && k < byRemainder.length * total; k++) {
    const i = byRemainder[k % byRemainder.length];
    if (quota[i] < sizes[i]) {
      quota[i]++;
      diff--;
    }
  }
  while (diff < 0) {
    const i = quota.indexOf(Math.max(...quota));
    quota[i]--;
    diff++;
  }
  return quota;
}

// 문제 묶음을 장별로 나누고, 회차마다 장별로 정해진 수만큼 돌아가며 뽑음
function examPlan(pool: DLQuestion[], total: number, seed: number) {
  if (pool.length === 0 || total <= 0) return () => [] as DLQuestion[];
  const chapters = [...new Set(pool.map((q) => q.c))].sort((a, b) => a - b);
  const groups = chapters.map((c) => shuffle(pool.filter((q) => q.c === c), seed + c));
  const quotas = allocate(groups.map((g) => g.length), total);
  return (round: number) =>
    groups.flatMap((group, i) => Array.from({ length: quotas[i] }, (_, j) => group[(round * quotas[i] + j) % group.length]));
}

// 형태(글·그림·표지·신호)마다 판단형/선택형 수를 정함: 그림·표지·신호는 각 묶음의 판단형 비율대로,
// 나머지 판단형은 글 문제로 채워 전체 판단형 40 · 선택형 60을 맞춤
function examDraws(questions: DLQuestion[], seed: number) {
  const pool = uniquePool(questions);
  const judges: Record<DLKind, number> = { txt: 0, pic: 0, sign: 0, sig: 0 };
  for (const kind of KINDS.slice(1)) {
    const items = pool.filter((q) => kindOf(q) === kind);
    judges[kind] = Math.round((EXAM_MIX[kind] * items.filter((q) => q.t === 'j').length) / items.length);
  }
  judges.txt = EXAM_JUDGE - judges.pic - judges.sign - judges.sig;
  return KINDS.flatMap((kind, i) =>
    (['j', 's'] as const).map((type, j) => ({
      type,
      draw: examPlan(
        pool.filter((q) => kindOf(q) === kind && q.t === type),
        type === 'j' ? judges[kind] : EXAM_MIX[kind] - judges[kind],
        seed + (i * 2 + j) * 101,
      ),
    })),
  );
}

// 판단형 40문제 → 단일 선택형 60문제 순서, 각 안에서는 섞음
function assembleExam(draws: ReturnType<typeof examDraws>, round: number, seed: number) {
  const pick = (type: DLQuestion['t'], s: number) => shuffle(draws.filter((d) => d.type === type).flatMap((d) => d.draw(round)), s);
  return [...pick('j', seed), ...pick('s', seed + 1)];
}

// 회차별 고정 문제 (전체 문제 수 ÷ 100 회분): 형태·단계별로 골고루, 큰 묶음은 회차끼리 겹치지 않음
export function buildExamSets(questions: DLQuestion[]) {
  const draws = examDraws(questions, 2026);
  const count = Math.floor(uniquePool(questions).length / EXAM_TOTAL);
  return Array.from({ length: count }, (_, k) => assembleExam(draws, k, 100 + k * 2));
}

function buildRandomExam(questions: DLQuestion[]) {
  const seed = Math.floor(Math.random() * 2 ** 31);
  return assembleExam(examDraws(questions, seed), 0, seed);
}

export type ExamSession = { no: number | null; title?: string; questions: DLQuestion[]; answers: Record<number, number>; startedAt: number };
export type ExamOutcome = ExamSession & { score: number; seconds: number };

export function MockExamPage({ onBack }: { onBack: () => void }) {
  const { data, failed } = useDriverLicenseData();
  const sets = useMemo(() => (data ? buildExamSets(data.questions) : []), [data]);
  const [results, setResults] = useState<Record<string, MockResult>>(() => getMockResults<MockResult>());
  const { version } = useDriverLicenseRecords();
  useEffect(() => {
    setResults(getMockResults<MockResult>());
  }, [version]);
  const [session, setSession] = useState<ExamSession | null>(null);
  const [outcome, setOutcome] = useState<ExamOutcome | null>(null);

  if (!data) return <LoadingState failed={failed} onBack={onBack} />;

  const start = (no: number | null) => {
    const questions = no === null ? buildRandomExam(data.questions) : sets[no - 1];
    setOutcome(null);
    setSession({ no, questions, answers: {}, startedAt: Date.now() });
    window.scrollTo({ top: 0 });
  };

  const finish = (finished: ExamSession) => {
    const score = finished.questions.filter((q, i) => finished.answers[i] === q.a).length;
    recordAnswers(
      finished.questions
        .map((q, i) => ({ id: q.id, selected: finished.answers[i], correct: finished.answers[i] === q.a }))
        .filter((r) => r.selected !== undefined && !r.correct), // 틀린 것만 기록 (맞혀도 목록에서 저절로 빠지지 않음, 지우기로 직접 뺌)
    );
    const seconds = Math.min(EXAM_SECONDS, Math.round((Date.now() - finished.startedAt) / 1000));
    if (finished.no !== null) {
      const key = String(finished.no);
      const prev = getMockResults<MockResult>()[key];
      setMockResult(key, {
        best: Math.max(prev?.best ?? 0, score),
        last: score,
        attempts: (prev?.attempts ?? 0) + 1,
        date: new Date().toLocaleDateString('ko-KR'),
      });
      setResults(getMockResults<MockResult>());
    }
    setSession(null);
    setOutcome({ ...finished, score, seconds });
    window.scrollTo({ top: 0 });
  };

  if (session) {
    return (
      <ExamRunner
        session={session}
        onChange={setSession}
        onSubmit={finish}
        onExit={() => {
          if (window.confirm('시험을 그만두시겠어요? 지금까지 고른 답은 저장되지 않습니다.')) setSession(null);
        }}
      />
    );
  }

  if (outcome) {
    return (
      <ExamResult
        outcome={outcome}
        chapters={data.chapters}
        onRetry={() => start(outcome.no)}
        onList={() => setOutcome(null)}
      />
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 py-8">
      <BackButton onClick={onBack} label="필기시험으로 돌아가기" />

      <header className="text-center mb-4">
        <h1 className="text-2xl font-bold text-[#2c3e50] mb-2">소형차 필기시험(과목1) 모의고사</h1>
        <p className="text-sm text-gray-500">
          실제 시험과 같은 방식으로 100문제를 풀어 보세요. 회차마다 주제별 연습의 모든 단계에서 골고루 출제됩니다.
        </p>
      </header>

      <div className="text-center mb-6">
        <button
          onClick={() => start(null)}
          className="w-full sm:w-auto px-6 py-3 rounded-lg text-white bg-[#37a7f0] hover:bg-[#2a8bc9]"
        >
          <i className="fa-solid fa-shuffle mr-2"></i>랜덤 모의고사 시작
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[
          { icon: 'fa-list-check', label: '문제 수', value: '100문제', sub: `판단형 ${EXAM_JUDGE} · 단일 선택형 ${EXAM_TOTAL - EXAM_JUDGE}` },
          { icon: 'fa-images', label: '문제 형태', value: `그림 포함 ${EXAM_TOTAL - EXAM_MIX.txt}문제`, sub: KINDS.map((k) => `${KIND_SHORT[k]} ${EXAM_MIX[k]}`).join(' · ') },
          { icon: 'fa-clock', label: '시험 시간', value: '45분', sub: '시간이 끝나면 자동 제출' },
          { icon: 'fa-award', label: '합격 기준', value: `${PASS_SCORE}점 이상`, sub: '100점 만점, 오답 10문제까지' },
        ].map((item) => (
          <div key={item.label} className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
            <i className={`fa-solid ${item.icon} text-xl mb-2`} style={{ color: PRIMARY }}></i>
            <div className="text-xs text-gray-500">{item.label}</div>
            <div className="text-sm sm:text-base font-medium text-gray-800">{item.value}</div>
            <div className="text-[11px] sm:text-xs text-gray-500 mt-1">{item.sub}</div>
          </div>
        ))}
      </div>
      <p className="hidden sm:block text-xs text-gray-400 mb-10 leading-relaxed">
        과목1은 판단형과 단일 선택형 두 가지 유형만 출제됩니다. 2026년 개편 내용에 맞춰 그림(상황 그림·계기판), 교통 표지·노면
        표시, 신호등·교통경찰 수신호 문제를 합쳐 회차마다 55문제를 넣었고, 신에너지차·스마트 보조 주행 문제도 회차마다 포함됩니다.
      </p>

      <h2 className="text-lg font-medium text-gray-800 mb-4">회차별 모의고사 ({sets.length}회분)</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {sets.map((_, i) => {
          const no = i + 1;
          const result = results[String(no)];
          return (
            <button
              key={no}
              onClick={() => start(no)}
              className="text-left p-4 bg-white border-2 border-gray-100 rounded-lg hover:border-[#37a7f0] hover:shadow-md transition-all"
            >
              <div className="font-medium text-gray-800 mb-1">제{no}회 모의고사</div>
              {result ? (
                <div className="text-xs text-gray-500">
                  최고 <b className={result.best >= PASS_SCORE ? 'text-[#2ecc71]' : 'text-[#e74c3c]'}>{result.best}점</b> ·{' '}
                  {result.attempts}회 응시
                </div>
              ) : (
                <div className="text-xs text-gray-400">아직 응시하지 않음</div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ExamRunner({
  session,
  onChange,
  onSubmit,
  onExit,
  seconds = EXAM_SECONDS,
  requireAnswer = false,
  allowLanguageSwitch = false,
}: {
  session: ExamSession;
  onChange: (session: ExamSession) => void;
  onSubmit: (session: ExamSession) => void;
  onExit: () => void;
  seconds?: number; // 시험 시간(초). 기본 45분
  requireAnswer?: boolean; // 답을 골라야 다음 문제로 넘어감 (학법 감점 시험)
  allowLanguageSwitch?: boolean; // 만점 교육만 1단계 한국어 / 2단계 중국어
}) {
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const latest = useRef(session);
  latest.current = session;
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  usePhoneFullscreen();
  const [slide, setSlide] = useState<'next' | 'prev' | null>(null);
  const [level, setLevel] = useMjLevel();

  // 일시정지 중에는 멈춘 시각 기준으로 남은 시간을 계산해 타이머가 얼어붙게 함
  const remaining = seconds - Math.floor(((pausedAt ?? now) - session.startedAt) / 1000);
  const answeredCount = Object.keys(session.answers).length;
  const q = session.questions[index];
  const total = session.questions.length;
  const koreanMode = allowLanguageSwitch && level === 1 && !!q.ko;
  const mainQ = koreanMode ? q.ko!.q : q.q;
  const mainO = koreanMode ? (q.t === 'j' ? JUDGE_OPTIONS : q.ko!.o ?? []) : optionsOf(q);
  const questionLang = koreanMode ? 'ko-KR' : q.ko ? 'zh-CN' : undefined;
  useQuestionImagePrefetch(session.questions, index);

  // 실전처럼 답하고 다른 문제로 넘어가면 그 문제는 채점이 끝남: 틀리면 답안지 번호가 빨간색이 되고, 답은 더 바꿀 수 없음
  const [graded, setGraded] = useState<ReadonlySet<number>>(() => new Set());
  const shownIndex = useRef(index);
  useEffect(() => {
    const left = shownIndex.current;
    shownIndex.current = index;
    if (left !== index && latest.current.answers[left] !== undefined) setGraded((prev) => new Set(prev).add(left));
  }, [index]);
  const locked = graded.has(index);
  const isWrong = (i: number) => graded.has(i) && session.answers[i] !== session.questions[i].a;
  // 답안지 칸: 칸은 채우지 않고, 풀면 번호 대신 고른 답(✓·✗·A~D)이 검은색으로, 틀리면 빨간색으로
  const sheetColor = (i: number) => {
    const text = isWrong(i)
      ? 'text-[#e60012] text-[15px]'
      : session.answers[i] !== undefined
        ? 'text-black text-[15px]'
        : 'text-gray-600 text-[12px] lg:text-[13px]';
    return `${text} border-[#d0d0d0]`;
  };
  const sheetText = (i: number) => {
    const choice = session.answers[i];
    if (choice === undefined) return i + 1;
    return session.questions[i].t === 'j' ? <JudgeMark choice={choice} size={15} weight={2.3} /> : LETTERS[choice];
  };
  // 판단형은 ✓·✗, 선택형은 A~D
  const answerMark = (i: number, size?: number) => (q.t === 'j' ? <JudgeMark choice={i} size={size} /> : LETTERS[i]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (remaining <= 0) {
      window.alert('시험 시간이 끝났습니다. 답안을 자동으로 제출합니다.');
      onSubmit(latest.current);
    }
  }, [remaining <= 0]);

  // 시험 화면이 열려 있는 동안 뒤 페이지가 스크롤되지 않게, 끝나면 전체 화면도 해제
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onFullscreen = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('fullscreenchange', onFullscreen);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
    setZoom(false);
  }, [index]);

  // 실전 시험처럼 보기를 고른 뒤에는 그 문제에 머무름 (다음 문제는 '다음'으로 이동)
  const select = (i: number) => {
    if (pausedAt !== null || locked) return;
    onChange({ ...latest.current, answers: { ...latest.current.answers, [index]: i } });
  };

  // 일시정지: 시간을 멈추고, 다시 시작할 때 멈춰 있던 만큼 시작 시각을 밀어 시간을 보정
  const togglePause = () => {
    if (pausedAt === null) setPausedAt(Date.now());
    else {
      onChange({ ...latest.current, startedAt: latest.current.startedAt + (Date.now() - pausedAt) });
      setPausedAt(null);
    }
  };

  // 키보드: ← → 이전·다음 문제, 1~4 또는 A~D 로 답 고르기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || pausedAt !== null) return;
      if (e.key === 'ArrowRight') moveTo(Math.min(total - 1, index + 1));
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
      else {
        const choice = Math.max('1234'.indexOf(e.key), 'abcd'.indexOf(e.key.toLowerCase()));
        if (choice >= 0 && choice < optionsOf(q).length) select(choice);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // 휴대폰: 좌우로 밀어 이전·다음 문제
  // requireAnswer 모드: 답을 고르지 않고 앞으로 넘기면 중앙에 안내 글자만 보여 줌 (학법 감점 시험)
  const [swipeWarn, setSwipeWarn] = useState(false);
  const warnTimer = useRef<number>();
  const moveTo = (target: number) => {
    const next = Math.max(0, Math.min(total - 1, target));
    if (next === index) return;
    if (requireAnswer && next > index && session.answers[index] === undefined) {
      setSwipeWarn(true);
      window.clearTimeout(warnTimer.current);
      warnTimer.current = window.setTimeout(() => setSwipeWarn(false), 1300);
      return;
    }
    setSlide(next > index ? 'next' : 'prev');
    setIndex(next);
  };
  const swipe = useSwipe(
    () => moveTo(index - 1),
    () => moveTo(index + 1),
  );
  useEffect(() => () => window.clearTimeout(warnTimer.current), []);

  // 실전처럼 제출 전에 확인 창을 띄움
  const submit = () => setConfirmOpen(true);
  const unanswered = total - answeredCount;
  const seat = (session.startedAt % 90) + 10;
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else rootRef.current?.requestFullscreen().catch(() => {});
  };

  // 실전 시험 화면과 같은 틀: 왼쪽 수험자 정보, 가운데 문제, 오른쪽 답안지 (화면이 넓어지면 세 열이 같이 넓어짐)
  return (
    <div ref={rootRef} className="fixed inset-0 z-[1000] bg-white overflow-auto" role="dialog" aria-modal="true" aria-label="모의고사 시험 화면">
      <div className="md:min-w-[880px] h-screen flex flex-col" style={{ height: '100dvh' }}>
        {/* 상단 바 (이전 스타일): 시험 이름·남은 시간·전체 화면·제출·그만두기 */}
        {/* 한 줄 고정: 좁은 화면에서는 시험 이름이 말줄임으로 줄어들고, ← 버튼은 항상 남은 시간 오른쪽에 */}
        {/* 휴대폰: 위에는 뒤로 화살표, 일시정지, 남은 시간만 */}
        <div className="md:hidden flex-none h-12 flex items-center gap-1 px-1 border-b border-gray-100">
          <button onClick={onExit} aria-label="시험 그만두기" className="w-11 h-11 rounded-full flex items-center justify-center text-gray-700 active:bg-gray-100">
            <i className="fa-solid fa-chevron-left text-xl"></i>
          </button>
          {allowLanguageSwitch && <LevelSwitch level={level} onChange={setLevel} size="sm" />}
          <div className="flex-1"></div>
          <button
            onClick={togglePause}
            aria-label={pausedAt === null ? '일시정지' : '다시 시작'}
            className="w-10 h-10 rounded-full flex items-center justify-center text-gray-600 active:bg-gray-100"
          >
            <i className={`fa-solid ${pausedAt === null ? 'fa-pause' : 'fa-play'}`}></i>
          </button>
          <span className={`font-mono text-[17px] pr-2 tabular-nums ${remaining <= 300 ? 'text-[#e74c3c]' : 'text-gray-800'}`}>
            <i className="fa-regular fa-clock mr-1.5"></i>
            {formatTime(remaining)}
          </span>
        </div>
        <SwipeHint />
        {/* 답을 고르지 않고 넘기려 하면 중앙에 안내 (학법 감점 시험) */}
        {swipeWarn && (
          <div className="pointer-events-none fixed left-1/2 top-1/2 z-40 -translate-x-1/2 -translate-y-1/2 px-4 py-2 rounded-full bg-black/75 text-white text-sm whitespace-nowrap">
            <i className="fa-solid fa-circle-exclamation mr-1.5"></i>먼저 답을 골라 주세요
          </div>
        )}
        <div className="flex-none hidden md:flex flex-nowrap items-center gap-x-2 sm:gap-x-3 px-3 sm:px-6 py-2.5 border-b border-gray-200 bg-[#f7fbfe]">
          <span className="min-w-0 truncate font-medium text-gray-800">{session.title ?? (session.no === null ? '랜덤 모의고사' : `제${session.no}회 모의고사`)}</span>
          <span className="shrink-0 whitespace-nowrap text-sm text-gray-500">
            {answeredCount}/{total}
            <span className="hidden sm:inline"> 답함</span>
          </span>
          {allowLanguageSwitch && <LevelSwitch level={level} onChange={setLevel} size="sm" />}
          <span className={`shrink-0 whitespace-nowrap font-mono text-base sm:text-lg px-2 sm:px-3 py-1 rounded ${remaining <= 300 ? 'bg-red-50 text-[#e74c3c]' : 'bg-white text-gray-800'}`}>
            <i className="fa-regular fa-clock mr-1.5"></i>
            {formatTime(remaining)}
          </span>
          <button onClick={onExit} className="md:hidden shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-[#2a8bc9]" aria-label="되돌아가기">
            <i className="fa-solid fa-arrow-left text-lg"></i>
          </button>
          <div className="shrink-0 flex items-center gap-2 ml-auto">
            {typeof document !== 'undefined' && !!document.fullscreenEnabled && (
              <button
                onClick={toggleFullscreen}
                className="hidden md:inline-flex items-center px-3 py-1.5 rounded border border-gray-300 text-sm text-gray-600 bg-white hover:border-[#37a7f0] hover:text-[#2a8bc9]"
              >
                <i className={`fa-solid ${fullscreen ? 'fa-compress' : 'fa-expand'} mr-1`}></i>
                {fullscreen ? '전체 화면 끝' : '전체 화면'}
              </button>
            )}
            <button
              onClick={onExit}
              className="hidden md:inline-flex items-center px-3 py-1.5 rounded border border-gray-300 text-sm text-gray-600 bg-white hover:border-[#e74c3c] hover:text-[#e74c3c]"
            >
              그만두기
            </button>
          </div>
        </div>

        {/* 실전처럼 전체를 감싸는 외곽선 안에 왼쪽·가운데·오른쪽 네모칸 배치 (데스크톱 전용) */}
        <div className="hidden md:block flex-1 min-h-0 p-2.5">
          <div className="h-full border border-[#c9c9c9] p-2 grid grid-cols-[minmax(135px,1.2fr)_minmax(0,6fr)_minmax(270px,2.2fr)] grid-rows-[minmax(0,auto)_minmax(26vh,1fr)] gap-2.5">
            {/* 왼쪽: 수험자 정보 (구역별로 네모칸) */}
            <aside className="flex flex-col gap-2 min-h-0 text-[13px] text-gray-700">
              <div className="border border-[#c9c9c9] p-2 text-center">
                <div className="font-bold text-[14px] text-gray-800">모의 시험장</div>
                <div className="mt-0.5">제 {seat} 고사대</div>
              </div>
              <div className="border border-[#c9c9c9] p-2 flex-1">
                <div className="font-bold text-gray-800 mb-1.5">수험자 정보</div>
                <div className="w-[62px] h-[78px] mx-auto bg-[#e8e8e8] border border-[#d0d0d0] flex items-center justify-center text-gray-400 text-3xl mb-2">
                  <i className="fa-solid fa-user"></i>
                </div>
                <div className="space-y-0.5 leading-relaxed">
                  <div>수험자 성명: 게스트</div>
                  <div>성별: 미정</div>
                  <div>시험 과목: 과목1</div>
                  <div>시험 차종: C1</div>
                  <div>신청 유형: 초회 신청</div>
                </div>
              </div>
              <div className="border border-[#c9c9c9] p-2">
                <div className="font-bold text-gray-800">남은 시간</div>
                <div className="text-[#e60012] text-xl font-bold mt-0.5">{formatTime(remaining)}</div>
              </div>
            </aside>

            {/* 가운데: 문제 (회색 네모칸) */}
            <div className="border border-[#c9c9c9] flex flex-col min-h-0">
              <div className="flex-none px-4 py-2 border-b border-[#d5d5d5] font-bold text-[14px] text-gray-800">시험 문제</div>
              <div ref={panelRef} className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
                <h2 className="text-[21px] font-bold text-gray-900 leading-relaxed">
                  {index + 1}. <span lang={questionLang}>{mainQ}</span>
                </h2>
                {/* 실전처럼 보기 글자는 읽기 전용 */}
                <div className="mt-5 space-y-4 text-[17px] text-gray-800">
                  {mainO.map((text, i) => (
                    <div key={i}>
                      {q.t === 'j' ? <span className="mr-2.5">{answerMark(i, 20)}</span> : `${LETTERS[i]}、`}
                      <span lang={questionLang}>{text}</span>
                    </div>
                  ))}
                </div>
                {/* 실전처럼 '선택한 답'과 같은 줄에 답 고르기 버튼 (오른쪽에서 약간 왼쪽), 아래 여백을 둠 */}
                <div className="mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <div className="mb-1.5 text-[16px] text-gray-800">
                      선택한 답: <b className={isWrong(index) ? 'text-[#e60012]' : 'text-black'}>{session.answers[index] !== undefined ? answerMark(session.answers[index], 20) : ''}</b>
                    </div>
                    <div className="border border-[#c9c9c9] bg-[#fcfcfc] min-h-[28px] px-2 inline-flex items-center text-[12px] text-gray-600">
                      {locked
                        ? '안내 정보: 이미 채점한 문제라 답을 바꿀 수 없습니다.'
                        : q.t === 'j'
                          ? '안내 정보: 맞으면 ✓, 틀리면 ✗를 고르세요!'
                          : '안내 정보: 올바른 답을 고르세요!'}
                    </div>
                  </div>
                  <div className="shrink-0 ml-auto flex items-center gap-2 xl:mr-8">
                    <span className="text-[20px] xl:text-[24px] text-gray-700 mr-1.5">Answer:</span>
                    {mainO.map((text, i) => (
                      <button
                        key={i}
                        onClick={() => select(i)}
                        disabled={locked}
                        aria-pressed={session.answers[index] === i}
                        title={q.t === 'j' ? text : `${LETTERS[i]}. ${text}`}
                        className={`w-[56px] h-[56px] xl:w-[64px] xl:h-[64px] flex items-center justify-center border text-[22px] xl:text-[24px] disabled:cursor-not-allowed ${
                          session.answers[index] === i
                            ? KEY_DOWN
                            : `${KEY_UP} ${locked ? 'text-gray-400' : 'text-gray-700'}`
                        }`}
                      >
                        {answerMark(i, 34)}
                      </button>
                    ))}
                  </div>
                </div>
                {/* 오른쪽 끝에 실전처럼 크고 영어로 된 버튼 */}
                <div className="mt-4 flex justify-end">
                  <div className="w-full max-w-[446px] xl:max-w-[630px] grid grid-cols-4 gap-2.5">
                    <button onClick={togglePause} className={EXAM_BUTTON}>
                      Pause
                    </button>
                    <button onClick={() => setIndex(index - 1)} disabled={index === 0} className={EXAM_BUTTON}>
                      Previous
                    </button>
                    <button onClick={() => moveTo(index + 1)} disabled={index === total - 1} className={EXAM_BUTTON}>
                      Next
                    </button>
                    <button onClick={submit} className={EXAM_BUTTON}>
                      Hand in
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 오른쪽: 답안지 (번호 표까지만 네모칸, 아래로 길게 내려오지 않음) */}
            <aside className="border border-[#c9c9c9] self-start">
              <div className="px-2 py-2 border-b border-[#d5d5d5] font-bold text-[15px] text-gray-800 text-center">답안지 정보</div>
              <div className="p-3 grid grid-cols-10 gap-[5px]">
                {session.questions.map((item, i) => (
                  <button
                    key={item.id}
                    onClick={() => setIndex(i)}
                    title={`${i + 1}번 문제`}
                    className={`aspect-square flex items-center justify-center bg-white leading-none border ${sheetColor(i)}`}
                  >
                    {sheetText(i)}
                  </button>
                ))}
              </div>
            </aside>

            {/* 시험 그림 정보: 오른쪽 끝(답안지 아래)까지 이어지는 테두리, 그림이 없어도 빈 칸은 항상 보임. 그림은 맨 위에서 시작하고 테두리 안에 맞춤 */}
            <div className="col-span-3 min-h-0">
              <div className="relative border border-[#c9c9c9] p-2 h-full">
                <div className="absolute left-2 top-2 text-[13px] text-gray-500">시험 그림 정보</div>
                {/* 그림 크기 통일: 1개면 36vh, 여러 개(표지판·계기판 등)면 각각 24vh, 칸이 낮으면 칸 높이까지만 */}
                <div className="h-full flex justify-center items-start gap-2">
                  {q.img?.map((name) => (
                    <img
                      key={name}
                      src={imageUrl(name)}
                      alt="문제 그림"
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      style={{ height: q.img!.length > 1 ? '24vh' : '36vh', maxHeight: '100%', width: 'auto' }}
                      onClick={() => setZoom(true)}
                      className="min-w-0 max-w-full border border-[#d5d5d5] bg-white object-contain cursor-zoom-in"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 모바일: 단일 열 (문제 → 그림 → 보기 → 답 고르기), 하단 탭으로 답안지 팝업 */}
        <div className="md:hidden flex-1 min-h-0 flex flex-col">
          <div className="flex-none px-3 py-2 border-b border-[#d5d5d5] bg-[#f7fbfe] flex items-center justify-between gap-2 text-[12px] text-gray-600">
            <span>제 {index + 1}문제 / 전체 {total}문제</span>
            <span>남은 문제 <b className="text-[#e60012]">{unanswered}</b>개</span>
          </div>
          <div {...swipe} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3">
            <div key={index} className={slide === 'next' ? 'dl-swipe-next' : slide === 'prev' ? 'dl-swipe-prev' : ''}>
            <h2 className="text-[19px] font-medium text-gray-900 leading-snug">
              {index + 1}. <span lang={questionLang}>{mainQ}</span>
            </h2>
            {q.img && (
              <div className="my-3 flex flex-wrap justify-center gap-2">
                {q.img.map((name) => (
                  <img
                    key={name}
                    src={imageUrl(name)}
                    alt="문제 그림"
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    style={{ height: q.img!.length > 1 ? '150px' : '200px', width: 'auto' }}
                    onClick={() => setZoom(true)}
                    className="max-w-full border border-[#d5d5d5] bg-white object-contain"
                  />
                ))}
              </div>
            )}
            {/* 보기를 직접 눌러 답 고르기 (네모 칸 없이, 고른 보기는 초록 동그라미) */}
            <div className="mt-4 flex flex-col gap-1" role="radiogroup" aria-label="답 고르기">
              {mainO.map((text, i) => {
                const chosen = session.answers[index] === i;
                return (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    disabled={locked}
                    onClick={() => select(i)}
                    className={`w-full min-h-[52px] flex items-center gap-4 px-1.5 py-2 rounded-lg text-left text-[18px] leading-snug transition-colors active:bg-gray-100 ${
                      chosen ? (isWrong(index) ? 'text-[#e60012] font-medium' : 'text-[#13917e] font-medium') : 'text-gray-900'
                    }`}
                  >
                    <span
                      className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-[15px] font-medium ${
                        chosen ? (isWrong(index) ? 'bg-[#e60012] text-white' : 'bg-[#19b39b] text-white') : 'bg-white text-gray-600 shadow-[0_1px_4px_rgba(0,0,0,0.18)]'
                      }`}
                    >
                      {answerMark(i, 18)}
                    </span>
                    <span className="flex-1" lang={questionLang}>{text}</span>
                  </button>
                );
              })}
            </div>
            </div>
          </div>
          {/* 아래에는 답안지 정보만 (이전·다음은 좌우로 밀기, 제출은 답안지 안에서) */}
          <div className="flex-none border-t border-[#e0e0e0] bg-white">
            <button onClick={() => setSheetOpen(true)} className="w-full h-12 px-3 text-[15px] font-medium text-gray-700 bg-[#f7fbfe] active:bg-[#eaf4fb]">
              <i className="fa-solid fa-table-cells mr-1.5"></i>답안지 정보 · 제출 (답함 {answeredCount}/{total})
            </button>
          </div>
        </div>

        {/* 하단 바 */}
        <div className="hidden md:block flex-none border-t border-[#e0e0e0] py-1.5 text-center text-[11px] text-gray-400">
          운전면허 모의고사 시뮬레이션 · 과목1 C1 · 실전 시험 화면 재현
        </div>
      </div>

      {/* 제출 확인 창 (실전 '考试确认窗口' 재현) */}
      {confirmOpen && (
        <div className="fixed inset-0 z-30 bg-black/35 flex items-center justify-center p-4">
          <div className="w-[400px] shadow-xl">
            <div className="bg-[#0f5f6e] py-2 text-center text-[#ff3b30] font-bold text-[15px] tracking-widest">시험 확인 창</div>
            <div className="bg-[#a5e6b2] px-5 py-4 text-[13px] leading-relaxed text-gray-900">
              <div className="font-bold mb-1.5">조작 안내:</div>
              <div>1: [Hand in]을 누르면 성적이 제출되고 시험이 끝납니다!</div>
              <div>2: [Continue]를 누르면 창이 닫히고 계속 시험을 봅니다!</div>
              <div>
                3: 아직 답하지 않은 문제가 <b className="text-[#e60012] text-base">{unanswered}</b>개 있습니다.
              </div>
              <div className="pl-4">자세한 것은 오른쪽 답안지 정보를 확인하세요.</div>
            </div>
            <div className="bg-[#b4b4e6] px-5 py-3 flex justify-center gap-8">
              <button onClick={() => onSubmit(session)} className="w-[120px] py-2 bg-white border border-[#8a8a8a] text-[15px] text-gray-800 transition-colors hover:bg-[#d4d4d4] hover:border-[#555] hover:text-black">
                Hand in
              </button>
              <button onClick={() => setConfirmOpen(false)} className="w-[120px] py-2 bg-white border border-[#8a8a8a] text-[15px] text-gray-800 transition-colors hover:bg-[#d4d4d4] hover:border-[#555] hover:text-black">
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 모바일 답안지 팝업 */}
      {sheetOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/35 flex items-end justify-center" onClick={() => setSheetOpen(false)}>
          <div className="w-full bg-white rounded-t-2xl shadow-2xl p-4 dl-sheet-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div className="font-bold text-gray-800">답안지 정보</div>
              <button onClick={() => setSheetOpen(false)} aria-label="닫기" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600"><i className="fa-solid fa-xmark"></i></button>
            </div>
            <div className="grid grid-cols-10 gap-[5px]">
              {session.questions.map((item, i) => (
                <button
                  key={item.id}
                  onClick={() => { setIndex(i); setSheetOpen(false); }}
                  title={`${i + 1}번 문제`}
                    className={`aspect-square flex items-center justify-center bg-white leading-none border ${sheetColor(i)}`}
                >
                  {sheetText(i)}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setSheetOpen(false);
                submit();
              }}
              className="w-full mt-4 h-12 rounded-xl bg-[#19b39b] text-white text-[15px] font-medium active:bg-[#14917e]"
            >
              답안 제출 ({answeredCount}/{total})
            </button>
          </div>
        </div>
      )}

      {/* 그림 확대 */}
      {zoom && q.img && (
        <div className="fixed inset-0 z-40 bg-black/70 flex flex-col items-center justify-center p-4 gap-3" onClick={() => setZoom(false)}>
          <div className="flex flex-col items-center gap-3 overflow-y-auto max-h-full py-2" onClick={(e) => e.stopPropagation()}>
            {q.img.map((name) => (
              <img key={name} src={imageUrl(name)} alt="문제 그림 확대" style={LIGHTBOX_IMG_STYLE} className="bg-white" />
            ))}
          </div>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => setZoom(false)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 text-gray-700 text-xl hover:bg-white"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}

      {/* 일시정지: 실전처럼 문제를 가리고 시간을 멈춤 */}
      {pausedAt !== null && (
        <div className="absolute inset-0 z-20 bg-white flex flex-col items-center justify-center gap-4 p-6 text-center">
          <i className="fa-solid fa-pause text-4xl text-[#2b5cb4]"></i>
          <div className="text-lg text-gray-800">일시정지 중입니다</div>
          <div className="text-sm text-gray-500">
            남은 시간 <span className="font-mono text-[#e60012]">{formatTime(remaining)}</span>
          </div>
          <button onClick={togglePause} className="px-6 py-2.5 text-white bg-[#2b5cb4] hover:bg-[#234c96]">
            시험 계속하기
          </button>
        </div>
      )}
    </div>
  );
}

export function ExamResult({
  outcome,
  chapters,
  onRetry,
  onList,
  listLabel = '모의고사 목록',
  groups,
  allowLanguageSwitch = false,
}: {
  outcome: ExamOutcome;
  chapters: DLChapter[];
  onRetry: () => void;
  onList: () => void;
  listLabel?: string;
  groups?: { title: string; rows: { key: string; label: string; ids: Set<number> }[] }; // 단계별 대신 보여 줄 묶음 (만점 교육: 주제별)
  allowLanguageSwitch?: boolean; // 만점 교육: 틀린 문제를 1단계(한국어) / 2단계(중국어+한국어)로
}) {
  const [mjLevel, setMjLevel] = useMjLevel();
  // 결과 화면의 2단계는 복습용 표시(중국어 원문 + 회색 한국어)
  const reviewLevel: MjLevel | undefined = allowLanguageSwitch ? (mjLevel === 1 ? 1 : 2) : undefined;
  const passed = outcome.score >= PASS_SCORE;
  const tally = (key: string, label: string, match: (q: DLQuestion) => boolean) => {
    const items = outcome.questions.map((q, i) => ({ q, i })).filter(({ q }) => match(q));
    return { key, label, total: items.length, correct: items.filter(({ q, i }) => outcome.answers[i] === q.a).length };
  };
  const byKind = KINDS.map((kind) => tally(kind, KIND_LABEL[kind], (q) => kindOf(q) === kind)).filter((row) => row.total > 0);
  const byChapter = groups
    ? groups.rows.map((row) => tally(row.key, row.label, (q) => row.ids.has(q.id))).filter((row) => row.total > 0)
    : chapters
        .map((chapter) => tally(String(chapter.id), `제${chapter.id}장 ${chapter.title}`, (q) => q.c === chapter.id))
        .filter((row) => row.total > 0);
  const wrong = outcome.questions
    .map((q, i) => ({ q, i, selected: outcome.answers[i] }))
    .filter(({ q, selected }) => selected !== q.a);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-5 py-8 sm:py-12">
      <div className={`rounded-xl p-6 sm:p-8 text-center mb-8 ${passed ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
        <div className="text-sm text-gray-500 mb-1">{outcome.title ?? (outcome.no === null ? '랜덤 모의고사' : `제${outcome.no}회 모의고사`)} 결과</div>
        <div className={`text-5xl font-bold mb-2 ${passed ? 'text-[#2ecc71]' : 'text-[#e74c3c]'}`}>{outcome.score}점</div>
        <div className={`inline-block px-4 py-1 rounded-full text-white text-sm mb-4 ${passed ? 'bg-[#2ecc71]' : 'bg-[#e74c3c]'}`}>
          {passed ? '합격' : '불합격'} (합격 기준 {PASS_SCORE}점)
        </div>
        <div className="text-sm text-gray-600">
          정답 {outcome.score}문제 · 오답 {wrong.length}문제 · 소요 시간 {formatTime(outcome.seconds)}
        </div>
        <div className="flex flex-wrap justify-center gap-3 mt-6">
          <button onClick={onRetry} className="px-5 py-2.5 rounded text-white bg-[#37a7f0] hover:bg-[#2a8bc9]">
            {outcome.title ? '다시 풀기' : outcome.no === null ? '새 랜덤 모의고사' : '이 회차 다시 풀기'}
          </button>
          <button onClick={onList} className="px-5 py-2.5 rounded border border-gray-300 bg-white text-gray-700 hover:border-[#37a7f0] hover:text-[#37a7f0]">
            {listLabel}
          </button>
        </div>
      </div>

      {[
        { title: '문제 형태별 결과', rows: byKind },
        { title: groups?.title ?? '단계별 결과', rows: byChapter },
      ].map((section) => (
        <div key={section.title}>
          <h3 className="text-lg font-medium text-gray-800 mb-3">{section.title}</h3>
          <div className="mb-8 border border-gray-200 rounded-lg divide-y divide-gray-100">
            {section.rows.map(({ key, label, total, correct }) => (
              <div key={key} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="flex-1 text-gray-700">{label}</span>
                <div className="hidden sm:block w-40 h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${correct === total ? 'bg-[#2ecc71]' : 'bg-[#37a7f0]'}`}
                    style={{ width: `${(correct / total) * 100}%` }}
                  ></div>
                </div>
                <span className="w-16 text-right text-gray-600">
                  {correct}/{total}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}

      {wrong.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <h3 className="text-lg font-medium text-gray-800 mr-auto">틀린 문제 ({wrong.length}개)</h3>
            {allowLanguageSwitch && <LevelSwitch level={mjLevel} onChange={setMjLevel} size="sm" />}
          </div>
          <div className="flex flex-col gap-6">
            {wrong.map(({ q, i, selected }) => (
              <div key={q.id} className="p-5 border border-gray-200 rounded-lg">
                <QuestionCard q={q} label={`${i + 1}.`} selected={selected === undefined ? [] : [selected]} reveal level={reviewLevel} />
                {selected === undefined && <div className="mt-3 text-sm text-[#e74c3c]">풀지 않은 문제</div>}
                <ExplanationBox q={q} selected={selected} level={reviewLevel} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
