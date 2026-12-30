// 비자/서류 · 교육 · 자동차 · 중국소식 게시판 데이터 (홈 목록 · 메뉴 목록 · 상세가 모두 이 한 곳을 씀)
// - 안내 글: data/portalGuides.ts
// - 최신 소식: 서버 AI 기사 (/news/china: 중국소식 전체·교육·교통, /notices/visa: 비자 공지,
//   /news/weekly-issue: 7일마다 Claude 가 고른 재중 한국인·외국인 주간 이슈 → 비자/서류 '주간 이슈' 탭)
import { useAiArticles } from './aiContent';
import type { MarketNewsItem } from './market';
import { cityInText, cityOf } from './region';
import { newsPhoto } from './newsPhoto';
import { AUTO_GUIDES, EDUCATION_GUIDES, NEWS_GUIDES, VISA_GUIDES, type Guide, type GuideBlock } from '../data/portalGuides';

export type BoardKey = 'visa' | 'education' | 'auto' | 'news';

export interface BoardItem {
  id: string;
  board: BoardKey;
  sub: string;
  title: string;
  summary: string;
  source: string;
  date: string; // ISO 또는 YYYY-MM-DD
  thumb?: string;
  story?: Guide['story']; // 안내 글 맨 위 사진 설명
  music?: string; // 슬라이드 배경 음악
  musicAuto?: boolean; // 글을 열자마자 음악을 켬
  tags?: string[];
  body?: GuideBlock[]; // 안내 글
  content?: string; // AI 기사 본문
  ai?: boolean;
  isSample?: boolean;
  city?: string;
  // AI 기사 출처·핵심 요약
  url?: string;
  originalTitle?: string;
  sourceOriginal?: string;
  keyPoints?: { label: string; text: string }[];
}

export interface BoardMeta {
  title: string;
  page: string; // Portal 페이지 이름
  subs: string[]; // '전체' 다음 하위 분류 (중국소식은 기사 분류에서 만듦)
  aiSub?: string; // AI 기사를 넣는 하위 분류
  hot?: string[]; // 빨간 글씨로 강조하는 하위 분류 (첫 번째에는 빨간 점도)
  desc: string;
}

export const BOARD_META: Record<BoardKey, BoardMeta> = {
  visa: { title: '비자/서류', page: 'visadocument', subs: ['주간 이슈', '비자', '거류증', '공증서류', '은행계좌', '기타', '최신 공지'], aiSub: '최신 공지', hot: ['주간 이슈'], desc: '비자·거류증·공증 절차 안내, 출입국 최신 공지와 주간 이슈' },
  education: { title: '교육', page: 'education', subs: ['대치동 소식', '유학', 'HSK·어학', '국제학교', '한국학교', '입시', '중국 교육'], aiSub: '중국 교육', hot: ['대치동 소식', '국제학교', '한국학교'], desc: '중국 유학·자녀 교육 안내와 대치동·중국 교육 소식' },
  auto: { title: '자동차', page: 'auto', subs: ['운전면허', '주유', '차량 구입', '보험·검사', '교통 위반', '전기차', '교통 소식'], aiSub: '교통 소식', desc: '운전면허·차량·교통 규칙 안내와 교통 소식' },
  news: { title: '중국소식', page: 'news', subs: [], desc: '공식 자료를 바탕으로 한 중국 생활·정책 소식' },
};

export const BOARD_OF_PAGE: Record<string, BoardKey> = { visadocument: 'visa', education: 'education', auto: 'auto', news: 'news' };

const GUIDES: Record<Exclude<BoardKey, 'news'>, Guide[]> = { visa: VISA_GUIDES, education: EDUCATION_GUIDES, auto: AUTO_GUIDES };

const fromGuide = (board: BoardKey) => (g: Guide): BoardItem => ({ ...g, board });

// 기사 도시: 서버가 붙인 도시(지역 언론) → 없으면 원문 제목·한국어 제목에서 찾음
function articleCity(article: MarketNewsItem) {
  return cityOf(article.city)?.key ?? cityInText([article.originalTitle, article.title].join(' '))?.key;
}

const fromAi = (board: BoardKey, sub?: string) => (a: MarketNewsItem): BoardItem => {
  const city = articleCity(a);
  const text = [a.title, a.summary, a.content, ...(a.keyPoints ?? []).map((k) => `${k.label} ${k.text}`)].filter(Boolean).join(' ');
  return {
    id: 'ai-' + (a.id || a.url),
    board,
    sub: sub ?? (a.category || '기타'),
    title: a.title,
    summary: a.summary,
    source: a.source,
    date: a.publishedAt,
    content: a.content,
    url: a.url,
    originalTitle: a.originalTitle,
    sourceOriginal: a.sourceOriginal,
    keyPoints: a.keyPoints,
    ai: true,
    isSample: a.isSample,
    city,
    // 연태·청도·웨이하이 기사에는 그 도시 명소 사진, 그 외에는 기사 주제(키워드)에 맞는 사진
    thumb: newsPhoto(city, text),
  };
};

const byDate = (a: BoardItem, b: BoardItem) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0);

/** 게시판 글 목록 (안내 글 + AI 소식). 중국소식은 회원 도시 기사 최대 2건을 먼저, 도시 이름 탭(예: 옌타이)도 맨 앞에 */
export function useBoardItems(board: BoardKey, region?: string): { items: BoardItem[]; subs: string[] } {
  const news = useAiArticles('/news/china');
  const notices = useAiArticles('/notices/visa');
  const weekly = useAiArticles('/news/weekly-issue');
  if (board === 'news') {
    const guides = NEWS_GUIDES.map(fromGuide('news'));
    const items = [...guides, ...news.map(fromAi('news'))].sort(byDate);
    const subs = [...new Set(items.map((i) => i.sub))];
    const city = cityOf(region)?.key;
    if (!city) return { items, subs };
    // 내 도시 기사는 분류 대신 도시 이름으로 (탭에서 모아 보기)
    const mine = items.map((item) => (item.city === city ? { ...item, sub: city } : item));
    const local = mine.filter((item) => item.city === city).slice(0, 2);
    if (!local.length) return { items, subs };
    const localIds = new Set(local.map((item) => item.id));
    return { items: [...local, ...mine.filter((item) => !localIds.has(item.id))], subs: [city, ...new Set(mine.map((i) => i.sub).filter((s) => s !== city))] };
  }
  const guides = GUIDES[board].map(fromGuide(board));
  const ai =
    board === 'visa'
      ? notices.map(fromAi('visa', BOARD_META.visa.aiSub))
      : news.filter((a) => a.category === (board === 'education' ? '교육' : '교통')).map(fromAi(board, BOARD_META[board].aiSub));
  // 비자/서류: 주간 이슈(최근 2주 안 것)를 맨 위에, 제목 앞에 [중요]·[필수]·[화제]
  const issues = board === 'visa'
    ? weekly.map((a) => ({ ...fromAi('visa', '주간 이슈')(a), title: a.pickKind ? `[${a.pickKind}] ${a.title}` : a.title })).sort(byDate)
    : [];
  const recent = issues.filter((i) => Date.now() - new Date(i.date).getTime() < 14 * 864e5);
  const older = issues.filter((i) => !recent.includes(i));
  // 안내 글을 먼저(분류 순서대로), 그다음 최신 소식
  return { items: [...recent, ...guides, ...ai.sort(byDate), ...older], subs: BOARD_META[board].subs };
}

/** 목록 날짜 표시: 소식은 7일 안이면 "n시간 전", 그 밖(안내 글 확인일 포함)은 "2026.11.07." */
export function boardDate(iso: string, relative = true) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return iso;
  const diff = Date.now() - t;
  if (relative && diff >= 0 && diff < 7 * 864e5) {
    const min = Math.max(1, Math.round(diff / 6e4));
    if (min < 60) return `${min}분 전`;
    const h = Math.round(min / 60);
    return h < 24 ? `${h}시간 전` : `${Math.round(h / 24)}일 전`;
  }
  const d = new Date(t);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}.`;
}
