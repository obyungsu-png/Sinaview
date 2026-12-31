import { useState, lazy, Suspense, useEffect } from 'react';
import { Header } from './Header';
import { LoginSection } from './LoginSection';
import { CenterAdBanner } from './CenterAdBanner';
import { AiAssistantWidget } from './AiAssistantWidget';
import { PopularPosts } from './PopularPosts';
import { DriverLicenseBanner } from './DriverLicenseBanner';
import { MorningBriefingCard } from './MorningBriefingCard';
import { MobileBottomNav, MobileNavTab } from './MobileBottomNav';
import { CommunityNavContext } from './MemberStories';
import { syncCurrentUser, signOut } from '../utils/auth';

// Lazy load LoginModal (only shown on user click)
const LoginModal = lazy(() => import('./LoginModal').then(m => ({ default: m.LoginModal })));

// Lazy load ALL section components
const VisaDocumentSection = lazy(() => import('./VisaDocumentSection').then(m => ({ default: m.VisaDocumentSection })));
const EducationSection = lazy(() => import('./EducationSection').then(m => ({ default: m.EducationSection })));
const SmallAdBanner = lazy(() => import('./SmallAdBanner').then(m => ({ default: m.SmallAdBanner })));
const YellowPagesSection = lazy(() => import('./YellowPagesSection').then(m => ({ default: m.YellowPagesSection })));
const AutoSection = lazy(() => import('./AutoSection').then(m => ({ default: m.AutoSection })));
const NewsSection = lazy(() => import('./NewsSection').then(m => ({ default: m.NewsSection })));
const UsedMarketSection = lazy(() => import('./UsedMarketSection').then(m => ({ default: m.UsedMarketSection })));
const SecuritiesSection = lazy(() => import('./SecuritiesSection').then(m => ({ default: m.SecuritiesSection })));
const RealEstateSection = lazy(() => import('./RealEstateSection').then(m => ({ default: m.RealEstateSection })));
const WeatherAdWidget = lazy(() => import('./WeatherAdWidget').then(m => ({ default: m.WeatherAdWidget })));
const RegionalNewsWidget = lazy(() => import('./RegionalNewsWidget').then(m => ({ default: m.RegionalNewsWidget })));
const WeatherWidget = lazy(() => import('./WeatherWidget').then(m => ({ default: m.WeatherWidget })));
const StockWidget = lazy(() => import('./StockWidget').then(m => ({ default: m.StockWidget })));
const HospitalWidget = lazy(() => import('./HospitalWidget').then(m => ({ default: m.HospitalWidget })));
const CalendarWidget = lazy(() => import('./CalendarWidget').then(m => ({ default: m.CalendarWidget })));
const ChinaAutoAdWidget = lazy(() => import('./ChinaAutoAdWidget').then(m => ({ default: m.ChinaAutoAdWidget })));
const ChinaSecuritiesAdWidget = lazy(() => import('./ChinaSecuritiesAdWidget').then(m => ({ default: m.ChinaSecuritiesAdWidget })));
const BlogSection = lazy(() => import('./BlogSection').then(m => ({ default: m.BlogSection })));
const MobileHome = lazy(() => import('./MobileHome').then(m => ({ default: m.MobileHome })));

// Lazy load page components
const YellowPagesPage = lazy(() => import('../pages/YellowPagesPage').then(m => ({ default: m.YellowPagesPage })));
// 비자/서류 · 교육 · 자동차 · 중국소식: 홈 목록과 같은 글을 쓰는 게시판 화면 (목록 ↔ 상세)
const BoardPage = lazy(() => import('./board/Board').then(m => ({ default: m.BoardPage })));
type BoardKey = 'visa' | 'education' | 'auto' | 'news';
const BOARD_PAGE: Record<BoardKey, string> = { visa: 'visadocument', education: 'education', auto: 'auto', news: 'news' };
const BlogPage = lazy(() => import('../pages/BlogPage').then(m => ({ default: m.BlogPage })));
const UsedMarketPage = lazy(() => import('../pages/UsedMarketPage').then(m => ({ default: m.UsedMarketPage })));
const SecuritiesPage = lazy(() => import('../pages/SecuritiesPage').then(m => ({ default: m.SecuritiesPage })));
const LSMPage = lazy(() => import('../pages/LSMPage').then(m => ({ default: m.LSMPage })));
const CSMPage = lazy(() => import('../pages/CSMPage').then(m => ({ default: m.CSMPage })));
const DriverLicensePage = lazy(() => import('../pages/DriverLicensePage').then(m => ({ default: m.DriverLicensePage })));
const ChinaLifeCommunity = lazy(() => import('./ChinaLifeCommunity').then(m => ({ default: m.ChinaLifeCommunity })));
const HomePage = lazy(() => import('../pages/HomePage').then(m => ({ default: m.HomePage })));
const LoginPage = lazy(() => import('../pages/LoginPage').then(m => ({ default: m.LoginPage })));
const WeChatLoginPage = lazy(() => import('../pages/WeChatLoginPage').then(m => ({ default: m.WeChatLoginPage })));
const RealEstatePage = lazy(() => import('../pages/RealEstatePage').then(m => ({ default: m.RealEstatePage })));
const EvPage = lazy(() => import('../pages/EvPage').then(m => ({ default: m.EvPage })));
const AutoBrandStrip = lazy(() => import('./AutoAds').then(m => ({ default: m.AutoBrandStrip })));
const AutoNativeAd = lazy(() => import('./AutoAds').then(m => ({ default: m.AutoNativeAd })));
const HSKPage = lazy(() => import('../pages/HSKPage').then(m => ({ default: m.HSKPage })));
const EmbedSitePage = lazy(() => import('../pages/EmbedSitePage').then(m => ({ default: m.EmbedSitePage })));

// 휴대폰 글자 크게(sv-read)에서 빼는 화면: 운전면허(시험지 크기로 따로 맞춤)·학습 도구
// sinaview 안에서 화면 전체로 보여 주는 다른 사이트 (주소창에는 sinaview 주소만 보임)
// 각 사이트의 sinaview 하위 주소를 씀 — 원래 주소(hsk.allmyexam.com 등)와 같은 사이트지만,
// 같은 sinaview 주소라 브라우저가 로그인 쿠키·저장을 막지 않음 (아이폰·위챗 포함)
// deep: 하위 화면 주소 (예: #/schools/stay → 학교 사이트의 #/stay 체류기간 계산기)
// fallback: 새 주소(예: csca.sinaview.com)가 아직 연결 안 됐을 때 대신 여는 주소 — 연결되면 저절로 새 주소로 열림
const EMBED_SITES: Record<string, { url: string; title: string; fallback?: string; deep?: (sub: string) => string }> = {
  schools: { url: 'https://school.sinaview.com/#/universities', title: '특례/해외고/조기귀국', deep: (sub) => `https://school.sinaview.com/#/${sub}` },
  hskstudy: { url: 'https://hsk.sinaview.com/', title: 'HSK' },
  csca: { url: 'https://csca.sinaview.com/', fallback: 'https://chinaallmyexam2.vercel.app/', title: 'CSCA' },
  sat: { url: 'https://sat.sinaview.com/', title: 'SAT' },
  toefl: { url: 'https://toefl.sinaview.com/', title: 'TOEFL' },
  schoolgrades: { url: 'https://exam.sinaview.com/', title: '한국학교/국제학교 내신' },
};
const NO_READ_SCALE = new Set(['driverlicense', 'csm', 'lsm', 'hsk', ...Object.keys(EMBED_SITES)]);
// 화면 전체를 쓰는 곳: 아래 탭을 숨김 (운전면허, 위의 다른 사이트)
const FULL_SCREEN = new Set(['driverlicense', ...Object.keys(EMBED_SITES)]);

// 페이지별 하위 URL 매핑 (해시 라우팅: 예) https://사이트/#/driver-license)
// 정적 호스팅에서도 서버 재작성 없이 동작하도록 해시(#) 기반으로 유지합니다.
const PAGE_PATH: Record<string, string> = {
  main: '/',
  news: '/news',
  yellowpages: '/yellow-pages',
  visadocument: '/visa-documents',
  education: '/education',
  auto: '/auto',
  ev: '/ev',
  blog: '/blog',
  usedmarket: '/used-market',
  securities: '/securities',
  lsm: '/lsm',
  csm: '/csm',
  driverlicense: '/driver-license',
  login: '/login',
  wechatlogin: '/wechat-login',
  realestate: '/real-estate',
  hsk: '/hsk',
  chinalife: '/community',
  schools: '/schools',
  hskstudy: '/hsk-study',
  csca: '/csca',
  sat: '/sat',
  toefl: '/toefl',
  schoolgrades: '/school-grades',
};
const PATH_PAGE: Record<string, string> = Object.fromEntries(
  Object.entries(PAGE_PATH).map(([page, path]) => [path, page])
);
const readHashPage = (): string => {
  if (typeof window === 'undefined') return 'main';
  const path = window.location.hash.replace(/^#/, '') || '/';
  if (PATH_PAGE[path]) return PATH_PAGE[path];
  // 게시판 글 주소: /visa-documents/글id → 비자/서류 페이지 (글은 게시판 화면이 주소에서 읽음)
  const sub = Object.keys(PATH_PAGE).find(p => p !== '/' && path.startsWith(p + '/'));
  return sub ? PATH_PAGE[sub] : 'main';
};
// 다른 사이트 화면의 주소: 지금 sinaview 주소가 #/schools/stay 처럼 하위 화면이면 그 화면으로
const embedUrl = (page: string) => {
  const site = EMBED_SITES[page];
  const base = PAGE_PATH[page] + '/';
  const path = typeof window === 'undefined' ? '' : window.location.hash.replace(/^#/, '');
  const sub = path.startsWith(base) ? path.slice(base.length) : '';
  return sub && site.deep ? site.deep(sub) : site.url;
};
const writeHash = (page: string) => {
  if (typeof window === 'undefined') return;
  const path = PAGE_PATH[page] ?? '/';
  const hash = window.location.hash;
  if (hash !== '#' + path && !(path !== '/' && hash.startsWith('#' + path + '/'))) window.location.hash = path;
};

// Progressive rendering hook
function useDeferredSections(totalSections: number) {
  const [visibleCount, setVisibleCount] = useState(2);
  
  useEffect(() => {
    if (visibleCount >= totalSections) return;
    const timer = setTimeout(() => {
      setVisibleCount(prev => Math.min(prev + 2, totalSections));
    }, 400);
    return () => clearTimeout(timer);
  }, [visibleCount, totalSections]);
  
  return visibleCount;
}

const LoadingSpinner = () => (
  <div className="flex items-center justify-center min-h-[200px]">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
  </div>
);

export function Portal() {
  const visibleSections = useDeferredSections(8);

  const [activeNewsCategory, setActiveNewsCategory] = useState('중국소식');
  const [activeYellowPagesCategory, setActiveYellowPagesCategory] = useState('엘로우페이지');
  
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; username?: string; region?: string; city?: string } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showCalendar, setShowCalendar] = useState(true);
  const [currentPage, setCurrentPage] = useState<string>(() => readHashPage());
  const [, setHashTick] = useState(0); // 같은 화면 안에서 하위 주소만 바뀔 때도 다시 그림 (#/schools/stay → #/schools/return)
  const [isNStudyHubOpen, setIsNStudyHubOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isSignupModalOpen, setIsSignupModalOpen] = useState(false);
  // 헤더 메뉴(모바일)에서 누른 탭 - nonce 로 같은 탭을 다시 눌러도 반응
  const [mobileNav, setMobileNav] = useState<{ tab: string; nonce: number } | null>(null);
  const [communityPostId, setCommunityPostId] = useState<number | null>(null);
  const [communityCategory, setCommunityCategory] = useState<string | null>(null);
  // 모바일 하단 바: 홈 화면 안에서 지금 보이는 탭(home/service/my)
  const [mobileHomeTab, setMobileHomeTab] = useState('home');

  // URL 해시 ↔ 현재 페이지 동기화 (페이지별 하위 URL 유지 + 뒤로/앞으로 가기 지원)
  useEffect(() => {
    writeHash(currentPage);
  }, [currentPage]);

  useEffect(() => {
    const onHashChange = () => { setCurrentPage(readHashPage()); setHashTick((t) => t + 1); };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    // Set page title
    document.title = 'Sina View';
    
    // Set favicon - purple rounded square with white lightning bolt
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Purple rounded rectangle background
      const radius = 14;
      ctx.beginPath();
      ctx.moveTo(radius, 0);
      ctx.lineTo(64 - radius, 0);
      ctx.quadraticCurveTo(64, 0, 64, radius);
      ctx.lineTo(64, 64 - radius);
      ctx.quadraticCurveTo(64, 64, 64 - radius, 64);
      ctx.lineTo(radius, 64);
      ctx.quadraticCurveTo(0, 64, 0, 64 - radius);
      ctx.lineTo(0, radius);
      ctx.quadraticCurveTo(0, 0, radius, 0);
      ctx.closePath();
      ctx.fillStyle = '#7c3aed';
      ctx.fill();
      
      // White lightning bolt
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(36, 8);
      ctx.lineTo(20, 34);
      ctx.lineTo(30, 34);
      ctx.lineTo(28, 56);
      ctx.lineTo(44, 30);
      ctx.lineTo(34, 30);
      ctx.lineTo(36, 8);
      ctx.closePath();
      ctx.fill();
      
      const link = document.querySelector("link[rel*='icon']") as HTMLLinkElement || document.createElement('link');
      link.type = 'image/png';
      link.rel = 'icon';
      link.href = canvas.toDataURL('image/png');
      document.head.appendChild(link);
    }

    const timer = setTimeout(() => {
      // 서버 health check 제거 (CORS 에러 방지)
    }, 5000);
    // Supabase 로그인 세션 기준으로 회원 정보 확인 (예전 방식 로그인 표시는 지워짐)
    syncCurrentUser().then(setCurrentUser);
    return () => clearTimeout(timer);
  }, []);

  // 지역을 바꾸면(이사) 회원 정보가 바뀜 → 지역을 쓰는 화면 전체가 새 지역으로
  useEffect(() => {
    const on = () => {
      try {
        const u = JSON.parse(localStorage.getItem('currentUser') || 'null');
        setCurrentUser((prev) => (u && prev && u.id === prev.id && u.region !== prev.region ? { ...prev, region: u.region } : prev));
      } catch { /* 저장소를 못 읽으면 그대로 */ }
    };
    window.addEventListener('sv-user-change', on);
    return () => window.removeEventListener('sv-user-change', on);
  }, []);

  // Navigation handlers
  const handleGoToYellowPagesPage = () => setCurrentPage('yellowpages');
  const handleGoToBlogPage = () => setCurrentPage('blog');
  const handleGoToUsedMarketPage = () => setCurrentPage('usedmarket');
  const handleGoToSecuritiesPage = () => setCurrentPage('securities');
  const handleGoToLSMPage = () => setCurrentPage('lsm');
  const handleGoToCSMPage = () => setCurrentPage('csm');
  const handleGoToDriverLicensePage = () => setCurrentPage('driverlicense');
  const handleGoToRealEstatePage = () => setCurrentPage('realestate');
  // 다른 화면으로 갈 때는 지난 모바일 메뉴 요청을 지워서, 홈에 돌아왔을 때 다시 실행되지 않게 함
  const handleBackToHome = () => { setMobileNav(null); setCurrentPage('main'); };
  const handleNavigate = (page: string) => { setMobileNav(null); setCommunityPostId(null); setCommunityCategory(null); setCurrentPage(page); };

  // 모바일 하단 바: 홈 · 게시판 · 서비스 · 내정보
  const handleBottomNav = (tab: MobileNavTab) => {
    window.scrollTo({ top: 0 });
    if (tab === 'board') { handleNavigate('chinalife'); return; }
    setCommunityPostId(null);
    setCommunityCategory(null);
    setCurrentPage('main');
    setMobileNav({ tab, nonce: Date.now() });
  };
  const bottomNavActive: MobileNavTab | null =
    currentPage === 'chinalife' ? 'board'
    : currentPage === 'main' ? (mobileHomeTab === 'my' || mobileHomeTab === 'service' ? mobileHomeTab : 'home')
    : null;
  const bottomNav = <MobileBottomNav active={bottomNavActive} onSelect={handleBottomNav} loggedIn={!!currentUser} />;
  const handleOpenCommunityPost = (postId: number) => { setCommunityPostId(postId); setCommunityCategory(null); setCurrentPage('chinalife'); };
  const communityNav = {
    openPost: handleOpenCommunityPost,
    openBoard: (category: string) => { setCommunityPostId(null); setCommunityCategory(category); setCurrentPage('chinalife'); },
  };
  const handleNStudyHubToggle = () => {
    if (!isNStudyHubOpen) {
      const pw = window.prompt('비밀번호를 입력하세요');
      if (pw === null) return; // 취소
      if (pw !== 'sw21qa00') {
        alert('비밀번호가 올바르지 않습니다.');
        return;
      }
    }
    setIsNStudyHubOpen(prev => !prev);
  };
  
  // 게시판 열기: 홈 목록에서 누른 글(id) 또는 하위 분류(sub)로 바로
  const [boardTarget, setBoardTarget] = useState<{ board: BoardKey; id?: string; sub?: string; nonce: number } | null>(null);
  const openBoard = (board: BoardKey, id?: string, sub?: string) => {
    setMobileNav(null);
    setBoardTarget({ board, sub, nonce: Date.now() });
    // 글은 주소(#/비자서류/글id)로 열어서 휴대폰 뒤로 가기·공유가 되게
    if (id) window.location.hash = PAGE_PATH[BOARD_PAGE[board]] + '/' + encodeURIComponent(id);
    else setCurrentPage(BOARD_PAGE[board]);
    window.scrollTo({ top: 0 });
  };
  // 다른 화면으로 가면 지난 게시판 요청은 지움 (메뉴로 다시 들어오면 목록부터)
  useEffect(() => {
    if (boardTarget && BOARD_PAGE[boardTarget.board] !== currentPage) setBoardTarget(null);
  }, [currentPage]); // eslint-disable-line react-hooks/exhaustive-deps
  // 글 안의 링크: 'visa:글id' → 그 게시판 글, 'driverlicense' 같은 이름 → 그 화면
  const handleBoardLink = (to: string) => {
    const [b, id] = to.split(':');
    const embed = to.split('/')[0];
    if (id && b in BOARD_PAGE) openBoard(b as BoardKey, id);
    else if (to.includes('/') && EMBED_SITES[embed]) {
      // 글 속 링크 'schools/stay' → sinaview 안의 학교 자료 화면, 그중 체류기간 계산기
      window.location.hash = PAGE_PATH[embed] + to.slice(embed.length);
      handleNavigate(embed);
    } else handleNavigate(to);
  };
  const handleVisaArticleClick = (article: { id: string }) => openBoard('visa', article.id);
  const handleEducationArticleClick = (article: { id: string }) => openBoard('education', article.id);
  const handleAutoArticleClick = (article: { id: string }) => openBoard('auto', article.id);
  const handleNewsArticleClick = (article: { id: string }) => openBoard('news', article.id);
  const boardPage = (board: BoardKey) => (
    <BoardPage
      key={board}
      board={board}
      target={boardTarget?.board === board ? boardTarget : null}
      onBack={handleBackToHome}
      onLink={handleBoardLink}
      currentUser={currentUser}
      isAdmin={isAdmin}
      top={
        board === 'auto' ? (
          <>
            <div className="mt-3"><DriverLicenseBanner onClick={handleGoToDriverLicensePage} /></div>
            <Suspense fallback={null}><AutoBrandStrip /></Suspense>
          </>
        ) : undefined
      }
      adRow={board === 'auto' ? <Suspense fallback={null}><AutoNativeAd /></Suspense> : undefined}
    />
  );

  // 로그인·회원가입 창 (홈과 다른 화면 모두에서 사용)
  const authModals = (
    <>
      {isLoginModalOpen && (
        <Suspense fallback={null}>
          <LoginModal 
            isOpen={isLoginModalOpen} 
            onClose={() => setIsLoginModalOpen(false)}
            onLoginSuccess={() => {
              setIsLoginModalOpen(false);
              const user = localStorage.getItem('currentUser');
              if (user) setCurrentUser(JSON.parse(user));
            }}
          />
        </Suspense>
      )}

      {isSignupModalOpen && (
        <Suspense fallback={null}>
          <LoginModal 
            isOpen={isSignupModalOpen} 
            onClose={() => setIsSignupModalOpen(false)}
            initialTab="signup"
            onLoginSuccess={() => {
              setIsSignupModalOpen(false);
              const user = localStorage.getItem('currentUser');
              if (user) setCurrentUser(JSON.parse(user));
            }}
          />
        </Suspense>
      )}
    </>
  );

  // Render sub-pages
  if (isNStudyHubOpen) {
    return (
      <div className="h-screen flex flex-col">
        <Suspense fallback={<LoadingSpinner />}>
          <CSMPage onBack={() => setIsNStudyHubOpen(false)} />
          <AiAssistantWidget page="csm" />
        </Suspense>
      </div>
    );
  }

  const pageMap: Record<string, JSX.Element> = {
    homepage: <HomePage />,
    news: boardPage('news'),
    yellowpages: <YellowPagesPage onBack={handleBackToHome} />,
    visadocument: boardPage('visa'),
    education: boardPage('education'),
    auto: boardPage('auto'),
    ev: <EvPage onBack={handleBackToHome} />,
    blog: <BlogPage onBack={handleBackToHome} />,
    usedmarket: <UsedMarketPage onBack={handleBackToHome} />,
    securities: <SecuritiesPage onBack={handleBackToHome} />,
    lsm: <LSMPage onBack={handleBackToHome} />,
    csm: <CSMPage onBack={handleBackToHome} />,
    driverlicense: <DriverLicensePage onBack={handleBackToHome} onLoginClick={() => setIsLoginModalOpen(true)} />,
    login: <LoginPage onBack={handleBackToHome} />,
    wechatlogin: <WeChatLoginPage onBack={handleBackToHome} />,
    realestate: <RealEstatePage onBack={handleBackToHome} />,
    hsk: <HSKPage onBack={handleBackToHome} />,
    ...Object.fromEntries(Object.entries(EMBED_SITES).map(([page, site]) => [
      page, <EmbedSitePage key={page + embedUrl(page)} url={embedUrl(page)} fallback={site.fallback} title={site.title} onBack={handleBackToHome} />,
    ])),
    chinalife: <ChinaLifeCommunity currentUser={currentUser} isAdmin={isAdmin} onBack={handleBackToHome} initialPostId={communityPostId} initialCategory={communityCategory} onNavigate={handleNavigate} />,
  };

  if (currentPage !== 'main' && pageMap[currentPage]) {
    // 휴대폰 글자 조금 크게(sv-read) — 운전면허·학습 도구는 화면별로 글자 크기를 따로 맞춰 둬서 제외
    const readable = !NO_READ_SCALE.has(currentPage);
    return (
      <Suspense fallback={<LoadingSpinner />}>
        <div className={readable ? 'sv-read contents' : 'contents'}>{pageMap[currentPage]}</div>
        {!EMBED_SITES[currentPage] && <AiAssistantWidget hideFab={currentPage === 'driverlicense'} page={currentPage} />}
        {/* 운전면허·학교 자료는 화면 전체를 씀: 사이트 아래 탭을 숨기고, 위의 'sinaview' 버튼으로만 사이트로 나감 */}
        {!FULL_SCREEN.has(currentPage) && <div className="sv-read contents">{bottomNav}</div>}
        {authModals}
      </Suspense>
    );
  }

  return (
    <CommunityNavContext.Provider value={communityNav}>
    <div className="sv-read min-h-screen bg-gray-50 max-sm:bg-[#f3f5f8]">
      <Header 
        key={currentUser?.region || 'no-user'}
        onCategorySelect={setActiveNewsCategory} 
        onYellowPagesSelect={setActiveYellowPagesCategory}
        onNavigate={handleNavigate}
        currentPage={currentPage}
        onNStudyHubToggle={handleNStudyHubToggle}
        isNStudyHubOpen={isNStudyHubOpen}
        userRegion={currentUser?.region}
        onLoginClick={() => setIsLoginModalOpen(true)}
        currentUser={currentUser}
        onMobileTabSelect={tab => setMobileNav({ tab, nonce: Date.now() })}
        onOpenBoard={openBoard}
      />
      
      <div className="hidden lg:block">
        <CenterAdBanner onNavigate={handleNavigate} />
      </div>
      
      {/* 휴대폰: 양옆 여백은 카드(mx-3)만 — 화면을 넓게 씀 */}
      <main className="max-w-7xl mx-auto px-0.5 py-3 max-sm:pt-0 lg:px-4 lg:py-6">
        {/* Desktop Layout */}
        <div className="hidden lg:block space-y-6">
          <div className="grid grid-cols-10 gap-6">
            <div className="col-span-7 space-y-6">
              <MorningBriefingCard />
              <PopularPosts onPostClick={handleOpenCommunityPost} onMoreClick={() => handleNavigate('chinalife')} />
              {visibleSections >= 1 && (
                <Suspense fallback={<LoadingSpinner />}>
                  <div className="grid grid-cols-2 gap-6">
                    <div id="visa-documents">
                      <VisaDocumentSection 
                        category="비자/서류" 
                        onMoreClick={(sub?: string) => openBoard('visa', undefined, sub)}
                        onArticleClick={handleVisaArticleClick}
                      />
                    </div>
                    <div id="education">
                      <EducationSection 
                        category="교육" 
                        onMoreClick={(sub?: string) => openBoard('education', undefined, sub)}
                        onArticleClick={handleEducationArticleClick}
                        userRegion={currentUser?.region}
                      />
                    </div>
                  </div>
                </Suspense>
              )}
              
              {visibleSections >= 2 && (
                <>
                  <Suspense fallback={<LoadingSpinner />}>
                    <SmallAdBanner />
                  </Suspense>
                  <Suspense fallback={<LoadingSpinner />}>
                    <div id="yellowpages">
                      <YellowPagesSection 
                        category={activeYellowPagesCategory} 
                        onMoreClick={handleGoToYellowPagesPage}
                      />
                    </div>
                  </Suspense>
                </>
              )}
              
              {visibleSections >= 4 && (
                <Suspense fallback={<LoadingSpinner />}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div id="auto">
                      <AutoSection 
                        category="자동차" 
                        onMoreClick={(sub?: string) => openBoard('auto', undefined, sub)}
                        onArticleClick={handleAutoArticleClick}
                        onDriverLicenseClick={handleGoToDriverLicensePage}
                      />
                    </div>
                    <div id="news">
                      <NewsSection 
                        category={activeNewsCategory} 
                        onMoreClick={(sub?: string) => openBoard('news', undefined, sub)}
                        onArticleClick={handleNewsArticleClick}
                        userRegion={currentUser?.region}
                      />
                    </div>
                  </div>
                </Suspense>
              )}
              
              {visibleSections >= 5 && (
                <Suspense fallback={<LoadingSpinner />}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div id="used-market">
                      <UsedMarketSection 
                        category="화개장터" 
                        onMoreClick={handleGoToUsedMarketPage} 
                        userRegion={currentUser?.region}
                        currentUser={currentUser}
                        isAdmin={isAdmin}
                      />
                    </div>
                    <div id="securities">
                      <SecuritiesSection category="증권" onMoreClick={handleGoToSecuritiesPage} />
                    </div>
                  </div>
                  <div id="realestate-section" className="mt-6">
                    <RealEstateSection
                      category="부동산"
                      onMoreClick={handleGoToRealEstatePage}
                      userCity={currentUser?.region}
                    />
                  </div>
                </Suspense>
              )}
            </div>
            <div className="col-span-3 space-y-6">
              {visibleSections >= 1 && (
                <LoginSection 
                  onLoginClick={() => setIsLoginModalOpen(true)} 
                  onSignupClick={() => setIsSignupModalOpen(true)}
                  currentUser={currentUser}
                  onLogout={() => { signOut().then(() => window.location.reload()); }}
                  onNavigate={handleNavigate}
                />
              )}
              {visibleSections >= 2 && (
                <Suspense fallback={<LoadingSpinner />}>
                  <WeatherAdWidget />
                </Suspense>
              )}
              {visibleSections >= 3 && (
                <>
                  <Suspense fallback={<LoadingSpinner />}>
                    <RegionalNewsWidget onMoreClick={() => openBoard('news')} onOpenNews={(id) => openBoard('news', id)} />
                  </Suspense>
                  <Suspense fallback={<LoadingSpinner />}>
                    <WeatherWidget />
                  </Suspense>
                </>
              )}
              {visibleSections >= 4 && (
                <Suspense fallback={<LoadingSpinner />}>
                  <StockWidget />
                </Suspense>
              )}
              {visibleSections >= 5 && (
                <Suspense fallback={<LoadingSpinner />}>
                  <HospitalWidget userCity={currentUser?.region} />
                </Suspense>
              )}
              {visibleSections >= 6 && showCalendar && (
                <Suspense fallback={<LoadingSpinner />}>
                  <CalendarWidget />
                </Suspense>
              )}
              {visibleSections >= 7 && (
                <>
                  <Suspense fallback={<LoadingSpinner />}>
                    <ChinaAutoAdWidget />
                  </Suspense>
                  <Suspense fallback={<LoadingSpinner />}>
                    <ChinaSecuritiesAdWidget />
                  </Suspense>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Layout */}
        <div className="lg:hidden">
          <Suspense fallback={<LoadingSpinner />}>
            <MobileHome
              currentUser={currentUser}
              isAdmin={isAdmin}
              navRequest={mobileNav}
              onOpenCommunityPost={handleOpenCommunityPost}
              onLoginClick={() => setIsLoginModalOpen(true)}
              onSignupClick={() => setIsSignupModalOpen(true)}
              onLogout={() => { signOut().then(() => window.location.reload()); }}
              onNavigate={handleNavigate}
              onVisaArticleClick={handleVisaArticleClick}
              onEducationArticleClick={handleEducationArticleClick}
              onBoardOpen={openBoard}
              onDriverLicenseClick={handleGoToDriverLicensePage}
              onTabChange={setMobileHomeTab}
            />
          </Suspense>
        </div>

        {visibleSections >= 8 && (
          <div className="mt-8 hidden lg:block">
            <Suspense fallback={<LoadingSpinner />}>
              <BlogSection onViewHomeClick={handleGoToBlogPage} />
            </Suspense>
          </div>
        )}
      </main>

      {authModals}
      {/* 홈: 로봇 버튼은 안 보이고, 휴대폰 검색창의 AI 버튼으로 AI 창을 엶 */}
      <AiAssistantWidget hideFab page="main" />

      <footer className="bg-white border-t border-gray-200 mt-6 lg:mt-12">
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* 데스크탑 푸터 */}
          <div className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-8 text-sm text-gray-600">
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">회사소개</h4>
              <ul className="space-y-2">
                <li><a href="#" className="hover:text-green-600">Sina View 소개</a></li>
                <li><a href="#" className="hover:text-green-600">인재채용</a></li>
                <li><a href="#" className="hover:text-green-600">제휴제안</a></li>
                <li><a href="#" className="hover:text-green-600">이용약관</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">고객센터</h4>
              <ul className="space-y-2">
                <li><a href="#" className="hover:text-green-600">공지사항</a></li>
                <li><a href="#" className="hover:text-green-600">문의하기</a></li>
                <li><a href="#" className="hover:text-green-600">개인정보처리방침</a></li>
                <li><a href="#" className="hover:text-green-600">청소년보호정책</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Sina View 서비스</h4>
              <ul className="space-y-2">
                <li><a href="#" className="hover:text-green-600">Sina View 메일</a></li>
                <li><a href="#" className="hover:text-green-600">Sina View 클라우드</a></li>
                <li><a href="#" className="hover:text-green-600">Sina View 웍스</a></li>
                <li><a href="#" className="hover:text-green-600">Sina View 페이</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">정책 및 약관</h4>
              <ul className="space-y-2">
                <li><a href="#" className="hover:text-green-600">운영정책</a></li>
                <li><a href="#" className="hover:text-green-600">권리침해신고</a></li>
                <li><a href="#" className="hover:text-green-600">Sina View 정책</a></li>
                <li><button onClick={handleGoToLSMPage} className="hover:text-green-600 text-left">법적고지</button></li>
              </ul>
            </div>
          </div>

          <div className="sm:border-t border-gray-200 sm:mt-8 sm:pt-6 text-center text-[11px] sm:text-sm text-gray-400 sm:text-gray-500">
            <p>&copy; Sina View Corp. All Rights Reserved.</p>
          </div>
        </div>
      </footer>
      {bottomNav}
    </div>
    </CommunityNavContext.Provider>
  );
}