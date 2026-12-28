import React, { useState, useEffect } from 'react';
import { Card } from './ui/card';
import { cityInText, cityOf, pickCityName, useUserRegion } from '../utils/region';
import { useAiArticles } from '../utils/aiContent';
import { fetchBoardStats, useCommunityPosts } from '../utils/community';
import { LOCAL_TAG } from '../utils/localNews';

// 기사 조회·추천 점수 (추천 뉴스 순서), 화면을 바꿔도 다시 안 가져오게 기억
const STAT_CACHE: Record<string, number> = {};

interface RegionalNewsWidgetProps {
  onMoreClick?: () => void;
  /** 중국소식 기사 열기 (id: 'ai-…') */
  onOpenNews?: (id: string) => void;
  /** 게시판 글 열기 */
  onOpenPost?: (id: number) => void;
  /** 휴대폰 홈: 지역은 가로로 넘기는 한 줄 탭, 소식은 게시판 목록과 같은 줄 모양 */
  variant?: 'mobile';
}

export function RegionalNewsWidget({ onMoreClick, onOpenNews, onOpenPost, variant }: RegionalNewsWidgetProps) {
  const [activeRegion, setActiveRegion] = useState('대련');
  const [userRegion, setUserRegion] = useState('');


  const regions = [
    { id: 'dalian', name: '대련' },
    { id: 'beijing', name: '북경' },
    { id: 'shanghai', name: '상해' },
    { id: 'suzhou', name: '소주' },
    { id: 'wuxi', name: '무석' },
    { id: 'nanjing', name: '난징' },
    { id: 'hangzhou', name: '항저우' },
    { id: 'tianjin', name: '천진' },
    { id: 'shenzhen', name: '심천' },
    { id: 'shenyang', name: '심양' },
    { id: 'yanji', name: '연길' },
    { id: 'xian', name: '시안' },
    { id: 'wuhan', name: '우한' },
    { id: 'chengdu', name: '청두' },
    { id: 'guangzhou', name: '광저우' },
    { id: 'yantai', name: '연태' },
    { id: 'weihai', name: '위해' },
    { id: 'qingdao', name: '청도' }
  ];

  // 회원 지역(가입 이름 '옌타이')을 이 화면의 이름('연태')으로 맞춰 처음 고르고 맨 앞에 둠 — 로그인·로그아웃하면 바로 바뀜
  const myRegion = useUserRegion();
  useEffect(() => {
    const name = pickCityName(regions.map((r) => r.name), myRegion) || '';
    setUserRegion(name);
    if (name) setActiveRegion(name);
  }, [myRegion]);

  // 사용자 지역을 맨 앞으로 정렬
  const sortedRegions = React.useMemo(() => {
    if (!userRegion) return regions;
    
    const userRegionObj = regions.find(r => r.name === userRegion);
    if (!userRegionObj) return regions;
    
    const otherRegions = regions.filter(r => r.name !== userRegion);
    return [userRegionObj, ...otherRegions];
  }, [userRegion]);

  // 소식 모으기
  // 1) 직접 쓴 지역 소식: 게시판 글 중 '지역'을 고르고 제목 앞에 [행사]·[소식] 같은 말머리를 단 글
  // 2) 서버 AI 기사 중 이 도시 소식(지역 언론)
  // 3) 그래도 5개가 안 되면 최신 중국소식(실제 기사)으로 채움 — 지어낸 예시 소식은 쓰지 않음
  // 탭: 최신 뉴스 = 새로 올라온 순서 / 추천 뉴스 = 직접 쓴 지역 소식 먼저, 그다음 조회·추천이 많은 기사
  const [tab, setTab] = useState<'latest' | 'pick'>('latest');
  const aiNews = useAiArticles('/news/china');
  const posts = useCommunityPosts();
  const city = cityOf(activeRegion)?.key;
  const ownPosts = posts
    .filter((p) => city && cityOf(p.city)?.key === city && LOCAL_TAG.test(p.title))
    .map((p) => {
      const [, tag, rest] = p.title.match(LOCAL_TAG)!;
      const d = String(p.date).replace(/\./g, '-');
      // 회원 글 id 는 올린 시각(밀리초)이라 기사와 시각까지 비교해서 줄 세움
      const key = p.id > 1e12 ? new Date(p.id).toISOString() : d;
      return { id: 'post-' + p.id, postId: p.id, title: rest, category: tag, place: activeRegion, key, date: d.slice(5, 10), views: p.views as number | undefined, score: (p.likes || 0) * 3 + (p.views || 0) };
    });
  const realNews = aiNews.filter((a) => !a.isSample);
  const isLocal = (a: (typeof realNews)[number]) => !!city && (cityOf(a.city)?.key ?? cityInText(`${a.originalTitle} ${a.title}`)?.key) === city;
  const toItem = (a: (typeof realNews)[number], category: string, place?: string) => ({
    id: 'ai-' + (a.id || a.url), newsId: 'ai-' + (a.id || a.url), title: a.title, category, place, key: a.publishedAt, date: a.publishedAt.slice(5, 10), views: undefined as number | undefined,
  });
  const byNew = (a: { key: string }, b: { key: string }) => (b.key > a.key ? 1 : b.key < a.key ? -1 : 0);
  const localAi = realNews.filter(isLocal).map((a) => toItem(a, '현지뉴스', activeRegion)).sort(byNew);
  const chinaAi = realNews.filter((a) => !isLocal(a)).map((a) => toItem(a, '중국소식')).sort(byNew);

  // 추천 뉴스: 기사 조회·추천 수는 '추천 뉴스' 탭을 열 때만 서버에서 가져옴 (한 번 가져온 건 기억)
  const candidates = [...localAi, ...chinaAi].slice(0, 12);
  const [scores, setScores] = useState<Record<string, number>>(() => ({ ...STAT_CACHE }));
  const candKey = candidates.map((c) => c.newsId).join(',');
  useEffect(() => {
    if (tab !== 'pick') return;
    const need = candidates.filter((c) => STAT_CACHE[c.newsId] == null);
    if (!need.length) return;
    let live = true;
    Promise.all(need.map((c) => fetchBoardStats('news', c.newsId).then((st) => (STAT_CACHE[c.newsId] = st ? st.likes * 3 + st.views : 0)))).then(() => {
      if (live) setScores({ ...STAT_CACHE });
    });
    return () => { live = false; };
  }, [tab, candKey]);
  const scoreOf = (it: { newsId: string }) => scores[it.newsId] ?? 0;

  const latest: any[] = [...[...ownPosts, ...localAi].sort(byNew), ...chinaAi].slice(0, 5);
  const pick: any[] = [
    ...[...ownPosts].sort((a, b) => b.score - a.score),
    ...[...candidates].sort((a, b) => scoreOf(b) - scoreOf(a) || Number(b.place != null) - Number(a.place != null) || byNew(a, b)),
  ].slice(0, 5);
  const currentNews = tab === 'latest' ? latest : pick;
  // 누르면: 직접 쓴 글 → 그 글, 기사 → 그 기사
  const openItem = (news: any) =>
    news.postId != null && onOpenPost ? onOpenPost(news.postId) : news.newsId && onOpenNews ? onOpenNews(news.newsId) : onMoreClick?.();
  const empty = <p className="py-6 text-center text-[13.5px] text-gray-400">{activeRegion} 소식을 불러오는 중이에요</p>;
  const TABS = [['latest', '최신 뉴스'], ['pick', '추천 뉴스']] as const;

  if (variant === 'mobile') {
    return (
      <div className="bg-white rounded-2xl border border-gray-200">
        <div className="px-4 pt-4 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-gray-900">지역 소식</h2>
          <button onClick={onMoreClick} className="flex items-center text-[14px] text-gray-500">
            더보기 <span className="ml-0.5">›</span>
          </button>
        </div>
        {/* 지역: 가로로 넘기는 밑줄 탭 (게시판 목록과 같은 모양) */}
        <div className="mt-1 flex gap-5 overflow-x-auto scrollbar-hide px-4 border-b border-gray-100" style={{ scrollbarWidth: 'none' }}>
          {sortedRegions.map((region) => (
            <button
              key={region.id}
              onClick={() => setActiveRegion(region.name)}
              className={`shrink-0 py-2.5 text-[15.5px] whitespace-nowrap border-b-2 -mb-px ${
                activeRegion === region.name ? 'border-gray-900 text-gray-900 font-bold' : 'border-transparent text-gray-500'
              }`}
            >
              {region.name}
            </button>
          ))}
        </div>
        <div className="flex gap-2 px-4 pt-3">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3 py-1 rounded-full text-[13.5px] ${tab === k ? 'bg-gray-900 text-white font-semibold' : 'bg-gray-100 text-gray-600'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="px-4">
          {!currentNews.length && empty}
          {currentNews.slice(0, 3).map((news) => (
            <button key={news.id} onClick={() => openItem(news)} className="block w-full text-left py-3.5 border-b border-gray-100 last:border-b-0">
              <h3 className="text-[16px] text-gray-900 leading-snug line-clamp-2 break-keep">{news.title}</h3>
              <div className="mt-1.5 flex items-center gap-1.5 text-[13.5px] text-gray-500">
                <span className="text-[#03a94d] font-medium">{news.category}</span>
                {news.place && <span className="text-gray-300">·</span>}
                {news.place && <span>{news.place}</span>}
                <span className="text-gray-300">·</span>
                <span>{news.date}</span>
                {news.views != null && <span className="text-gray-300">·</span>}
                {news.views != null && <span>조회 {news.views.toLocaleString()}</span>}
              </div>
            </button>
          ))}
        </div>
        <button onClick={onMoreClick} className="w-full py-3.5 border-t border-gray-100 text-[15px] text-gray-600">
          지역 소식 더보기 ›
        </button>
      </div>
    );
  }

  return (
    <Card className="p-4 gap-2 lg:gap-3">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <h2 className="text-[15px] lg:text-lg font-semibold text-gray-900">📰 지역 소식</h2>
            <span className="px-2 py-0.5 bg-red-100 text-red-700 text-[10px] lg:text-xs rounded-full font-medium">HOT</span>
          </div>
        </div>
        
        {/* 지역 선택 탭 */}
        <div>
          <div className="text-[11px] lg:text-xs text-gray-500 mb-2">지역 선택</div>
          <div className="flex flex-wrap gap-1.5">
            {sortedRegions.map((region) => (
              <button
                key={region.id}
                onClick={() => setActiveRegion(region.name)}
                className={`px-2.5 py-1 text-[11px] lg:text-xs rounded-full transition-colors ${
                  activeRegion === region.name
                    ? 'bg-blue-600 text-white font-medium'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {region.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 최신 뉴스 · 추천 뉴스 */}
      <div className="flex gap-5 border-b border-gray-100">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`-mb-px border-b-2 pb-2 pt-1 text-[14.5px] ${tab === k ? 'border-gray-900 font-bold text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 지역 소식 목록: 번호 + 제목 한 줄씩 촘촘하게 */}
      {!currentNews.length && empty}
      <ol className="-mt-2 divide-y divide-gray-100">
        {currentNews.map((news, n) => (
          <li key={news.id}>
            <button onClick={() => openItem(news)} className="group w-full flex items-start gap-3 py-3 text-left">
              <span className={`w-4 shrink-0 text-center text-[16px] font-bold leading-snug ${n < 3 ? 'text-teal-600' : 'text-gray-400'}`}>{n + 1}</span>
              <span className="min-w-0 text-[14.5px] text-gray-800 leading-snug line-clamp-2 break-keep group-hover:text-teal-600 transition-colors">{news.title}</span>
            </button>
          </li>
        ))}
      </ol>

      {/* Footer */}
      <div className="pt-3 border-t border-gray-200">
        <button 
          onClick={onMoreClick}
          className="w-full text-[13px] lg:text-sm text-gray-500 hover:text-gray-700 text-center transition-colors"
        >
          더 많은 소식 보기 &gt;
        </button>
      </div>
    </Card>
  );
}