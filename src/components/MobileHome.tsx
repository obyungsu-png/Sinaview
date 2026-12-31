import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {
  NotebookPen,
  FileText, GraduationCap, Building2, Car, BookOpen, ShoppingBag,
  TrendingUp, MessageCircle, Stethoscope, Plane, X, Check,
  ChevronRight, Newspaper, Home, Grid3X3, User,
  Eye, EyeOff, ArrowLeft, ExternalLink, Play, Briefcase, PenLine, CloudSun
} from 'lucide-react';

const VisaDocumentSection   = lazy(() => import('./VisaDocumentSection').then(m=>({default:m.VisaDocumentSection})));
const EducationSection      = lazy(() => import('./EducationSection').then(m=>({default:m.EducationSection})));
const YellowPagesSection    = lazy(() => import('./YellowPagesSection').then(m=>({default:m.YellowPagesSection})));
const AutoSection           = lazy(() => import('./AutoSection').then(m=>({default:m.AutoSection})));
const NewsSection           = lazy(() => import('./NewsSection').then(m=>({default:m.NewsSection})));
const UsedMarketSection     = lazy(() => import('./UsedMarketSection').then(m=>({default:m.UsedMarketSection})));
const SecuritiesSection     = lazy(() => import('./SecuritiesSection').then(m=>({default:m.SecuritiesSection})));
const RealEstateSection     = lazy(() => import('./RealEstateSection').then(m=>({default:m.RealEstateSection})));
const KoreanBizSection      = lazy(() => import('./KoreanBizSection').then(m=>({default:m.KoreanBizSection})));
const WeatherWidget         = lazy(() => import('./WeatherWidget').then(m=>({default:m.WeatherWidget})));
const HospitalWidget        = lazy(() => import('./HospitalWidget').then(m=>({default:m.HospitalWidget})));
const BlogSection           = lazy(() => import('./BlogSection').then(m=>({default:m.BlogSection})));
import { PopularPosts } from './PopularPosts';
import { MorningBriefingCard } from './MorningBriefingCard';
import { fetchMorningBriefing, MorningBriefing } from '../utils/aiContent';
import { useBoardItems } from '../utils/portalBoards';
import { useCommunityPosts } from '../utils/community';
import { signIn } from '../utils/auth';
import { loadDashboardTabs } from '../utils/dashboardTabs';
import { MobileStudyAd } from './CenterAdBanner';
const RegionalNewsWidget    = lazy(() => import('./RegionalNewsWidget').then(m=>({default:m.RegionalNewsWidget})));

const Spinner = () => (
  <div className="flex items-center justify-center py-12">
    <div className="w-7 h-7 border-2 border-teal-600 border-t-transparent rounded-full animate-spin"/>
  </div>
);

/* ── 데이터 ─────────────────── */
/* 광고는 일단 숨김 - 다시 보이려면 true 로 변경 */
const SHOW_ADS = false;

/* 서비스 아이콘 8개 - PC와 같은 단색 라인 아이콘 */
const SERVICE_ICONS = [
  {id:'visa',       label:'비자/서류',     Icon:FileText,      tab:'visa',       tone:'bg-sky-50 text-sky-600'},
  {id:'education',  label:'교육',          Icon:GraduationCap, tab:'education',  tone:'bg-indigo-50 text-indigo-600'},
  {id:'yellow',     label:'엘로우 페이지', Icon:BookOpen,      tab:'yellow',     tone:'bg-amber-50 text-amber-600'},
  {id:'auto',       label:'자동차',        Icon:Car,           tab:'auto',       tone:'bg-teal-50 text-teal-600'},
  {id:'market',     label:'중고장터',      Icon:ShoppingBag,   tab:'market',     tone:'bg-orange-50 text-orange-500'},
  {id:'securities', label:'증권',          Icon:TrendingUp,    tab:'securities', tone:'bg-rose-50 text-rose-500'},
  {id:'realestate', label:'부동산',        Icon:Building2,     tab:'realestate', tone:'bg-emerald-50 text-emerald-600'},
  {id:'community',  label:'게시판',        Icon:MessageCircle, tab:'community', page:'chinalife', tone:'bg-violet-50 text-violet-600'},
];

/* 맨 위 탭 줄 (네이버처럼): 홈 + 서비스. 옆으로 밀면 다음·이전 탭으로 화면이 바뀜 (게시판은 눌러서만 이동) */
const SWIPE_TABS = ['', ...SERVICE_ICONS.filter(s => !s.page).map(s => s.tab)];

/* 주요 서비스 - PC 우측/하단 영역과 같은 구성 */
const MAIN_SERVICES = [
  {tab:'news',      title:'중국소식',      sub:'현지 뉴스·정책',   Icon:Newspaper},
  {tab:'koreanbiz', title:'재중 한인 기업', sub:'5,000+ 기업 정보', Icon:Briefcase},
  {tab:'blog',      title:'뷰 (View)',     sub:'한인 스토리·일상',  Icon:PenLine},
  {tab:'daechi',    title:'대치동 학원',    sub:'유학·입시 컨설팅',  Icon:GraduationCap},
  {tab:'hospital',  title:'병원 정보',      sub:'한국어 진료 가능',  Icon:Stethoscope},
  {tab:'weather',   title:'중국 날씨',      sub:'도시별 날씨',       Icon:CloudSun},
];

/* 광고 기본 데이터 (CMS 미설정 시 폴백) */
const DEFAULT_ADS = [
  {tag:'AD', sub:'전국농부들', title:'프리미엄 한우 꽃등심 특가 이벤트', desc:'투벌 한우 꽃등심 1kg + 양념 세트 55% 할인 🥩 무료배송', img:'https://images.unsplash.com/photo-1551836022-deb4988cc6c0?w=400&h=400&fit=crop', link:''},
  {tag:'AD', sub:'한성자동차', title:'BYD 한 EV 신차 출시 혜택', desc:'BYD·NIO·샤오펑 공식딜러 · 최대 600만원 할인 🚗', img:'https://images.unsplash.com/photo-1705747401901-28363172fe7e?w=400&h=400&fit=crop', link:''},
  {tag:'AD', sub:'베이커 부동산', title:'베이징 한인 아파트 풀옵션', desc:'명문학군·교통편리 · 즉시 입주 가능 🏠', img:'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=400&h=400&fit=crop', link:''},
];

const getMobileAds = () => {
  try {
    const saved = localStorage.getItem('cms_mobile_ads');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_ADS;
};

/* 바로가기 */
const SHORTCUT_ITEMS = [
  {id:'study',      label:'학습센터', Icon:NotebookPen,    page:''}, // 누르면 아래 학습센터 칸으로
  {id:'doc',        label:'서류',     Icon:FileText,       page:'chinalife'},
  {id:'edu',        label:'교육',     Icon:GraduationCap,  page:'chinalife'},
  {id:'realestate', label:'부동산',   Icon:Building2,      page:'realestate'},
  {id:'travel',     label:'여행',     Icon:Plane,          page:'chinalife'},
  {id:'stock',      label:'증권',     Icon:TrendingUp,     page:'chinalife'},
  {id:'market',     label:'장터',     Icon:ShoppingBag,    page:'usedmarket'},
  {id:'car',        label:'자동차',   Icon:Car,            page:'auto'},
  {id:'yellow',     label:'엘로우 페이지',   Icon:BookOpen,       page:'yellowpages'},
  {id:'medical',    label:'병원',     Icon:Stethoscope,    page:'chinalife'},
  {id:'community',  label:'커뮤니티', Icon:MessageCircle,  page:'chinalife'},
];

/* 학습센터 */
const STUDY_LINKS = [
  // 누르면 펼쳐서 HSK · CSCA 중 하나를 고름 (둘 다 sinaview 화면 안에서 그대로 보여 줌)
  {label:'HSK/CSCA',        sub:'중국어 · 중국 대학 입학 시험', emoji:'🇨🇳', children:[
    {label:'HSK',  sub:'중국어 능력 시험',    page:'hskstudy'},
    {label:'CSCA', sub:'중국 대학 입학 시험', page:'csca'},
  ]},
  // 누르면 펼쳐서 SAT · TOEFL 중 하나를 고름 (둘 다 sinaview 화면 안에서 그대로 보여 줌)
  {label:'SAT/TOEFL',       sub:'SAT · TOEFL 시험 준비', emoji:'📝', children:[
    {label:'SAT',   sub:'실전 문제 · 한국어 해설', page:'sat'},
    {label:'TOEFL', sub:'TPO · 스피킹 자료',     page:'toefl'},
  ]},
  {label:'AP/IB/A-Level',   sub:'국제 교육 과정',        soon:true, emoji:'🎓'},  // 작업중: 눌러도 이동 안 함
  // 사이트 안: 학교 자료 사이트(gounive)를 sinaview 화면 안에서 그대로 보여 줌
  {label:'특례/해외고/조기귀국', sub:'입시상담', page:'schools', emoji:'🏫'},
  {label:'한국학교/국제학교 내신', sub:'내신 · AP · IB 준비', page:'schoolgrades', emoji:'📚'},
];

/* 학습센터 목록 (휴대폰 내정보 화면) — 하위 항목(children)이 있으면 눌러서 펼침 */
function StudyLinkList({ onNavigate, onBoardOpen }) {
  const [open, setOpen] = useState(null);
  const go = (link) => link.soon ? undefined
    : link.children ? setOpen(o => (o === link.label ? null : link.label))
    : link.page ? onNavigate?.(link.page)
    : link.board ? onBoardOpen?.(link.board, undefined, link.boardSub)
    : window.open(link.url(), '_blank');
  return STUDY_LINKS.map((link, i) => (
    <div key={i} className="border-b border-gray-50 last:border-0">
      <button onClick={() => go(link)} className="w-full flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-lg">{link.emoji}</span>
          <div className="text-left">
            <p className="text-[13px] text-gray-800 font-medium">{link.label}</p>
            <p className="text-[10px] text-gray-400">{link.sub}</p>
          </div>
        </div>
        {link.soon ? <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">작업중</span>
          : link.children ? <ChevronRight className={`w-4 h-4 text-gray-300 transition-transform ${open === link.label ? 'rotate-90' : ''}`}/>
          : link.board || link.page ? <ChevronRight className="w-4 h-4 text-gray-300"/>
          : <ExternalLink className="w-3.5 h-3.5 text-gray-300"/>}
      </button>
      {link.children && open === link.label && (
        <div className="flex gap-2 pl-12 pr-4 pb-3">
          {link.children.map(c => (
            <button key={c.page} onClick={() => onNavigate?.(c.page)} className="flex-1 rounded-xl bg-gray-50 active:bg-gray-100 px-3 py-2.5 text-left">
              <p className="text-[13px] font-semibold text-gray-800">{c.label}</p>
              <p className="text-[10px] text-gray-400">{c.sub}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  ));
}

const CONTENT_LABELS = {
  news:'중국소식', visa:'비자/서류', education:'교육', yellow:'엘로우 페이지',
  auto:'자동차', market:'중고장터', securities:'증권', realestate:'부동산',
  koreanbiz:'재중 한인 기업', blog:'뷰 (View)', weather:'날씨', hospital:'병원정보',
  daechi:'대치동 학원',
};

/* ══════════════════════════════════════════════ */
export function MobileHome({
  currentUser, isAdmin, navRequest, onOpenCommunityPost,
  onLoginClick, onSignupClick, onLogout, onNavigate,
  onVisaArticleClick, onEducationArticleClick, onDriverLicenseClick, onTabChange, onBoardOpen,
}) {
  const [bottomTab, setBottomTab] = useState('home');
  const [contentTab, setContentTab] = useState('');
  const goContent = (tab, page) => {
    if (page) { onNavigate?.(page); return; }
    if (tab==='daechi') { onNavigate?.('education'); return; }
    setContentTab(tab); setBottomTab('service');
    window.scrollTo({top:0});
  };
  const goHome = () => { setContentTab(''); setBottomTab('home'); window.scrollTo({top:0}); };

  /* 옆으로 밀어 탭 바꾸기 */
  const [slideDir, setSlideDir] = useState(0); // 1: 오른쪽에서 들어옴, -1: 왼쪽에서
  const touch = useRef(null);
  const swipeIdx = SWIPE_TABS.indexOf(contentTab);
  const onSwipeTab = bottomTab==='home' || (contentTab && swipeIdx >= 0);
  const goTab = (tab) => {
    const to = SWIPE_TABS.indexOf(tab), from = SWIPE_TABS.indexOf(contentTab);
    setSlideDir(to > from ? 1 : -1);
    if (tab) goContent(tab, null); else goHome();
  };
  const onTouchStart = (e) => {
    // 가로로 넘기는 칸(아이콘 줄·사진 넘기기 등) 안에서는 탭을 바꾸지 않음
    if (e.target.closest?.('.sv-noswipe, .overflow-x-auto, .overflow-x-scroll, input, textarea')) { touch.current = null; return; }
    const p = e.touches[0]; touch.current = { x: p.clientX, y: p.clientY };
  };
  const onTouchEnd = (e) => {
    const s = touch.current; touch.current = null;
    if (!s || !onSwipeTab) return;
    const p = e.changedTouches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const i = Math.max(0, swipeIdx), next = i + (dx < 0 ? 1 : -1);
    if (next < 0 || next >= SWIPE_TABS.length) return;
    goTab(SWIPE_TABS[next]);
  };
  const swipe = { onTouchStart, onTouchEnd };
  const slideStyle = slideDir ? { animation: `${slideDir > 0 ? 'sv-in-r' : 'sv-in-l'} 260ms ease-out` } : undefined;
  const tabStrip = <TabStrip active={contentTab} onSelect={(tab, page) => page ? onNavigate?.(page) : goTab(tab)} />;

  /* 상단 메뉴(헤더)에서 누른 탭으로 이동 */
  /* 하단 바(홈·서비스·내정보)도 같은 요청으로 들어온다 */
  useEffect(() => {
    if (!navRequest) return;
    if (navRequest.tab === 'home') goHome();
    else if (navRequest.tab === 'my' || navRequest.tab === 'service') { setContentTab(''); setBottomTab(navRequest.tab); window.scrollTo({top:0}); }
    else goContent(navRequest.tab, null);
  }, [navRequest]);

  /* 하단 바의 선택 표시를 맞추기 위해 지금 화면을 알려 줌 */
  useEffect(() => { onTabChange?.(bottomTab); }, [bottomTab]);

  /* 광고 슬라이드 - CMS에서 로드 */
  const [adBanners, setAdBanners] = useState(() => getMobileAds());
  const [adIdx, setAdIdx] = useState(0);
  useEffect(() => {
    if (!SHOW_ADS) return;
    const t = setInterval(() => setAdIdx(i=>(i+1)%adBanners.length), 3500);
    return () => clearInterval(t);
  }, [adBanners.length]);

  const [showLoginForm, setShowLoginForm] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const handleLogin = e => {
    e.preventDefault(); setIsSubmitting(true);
    signIn(username, password)
      .then(() => window.location.reload())
      .catch(err => { setIsSubmitting(false); alert(err.message || '아이디 또는 비밀번호가 올바르지 않습니다.'); });
  };

  const [showAdModal, setShowAdModal] = useState(false);
  const [modalAdIdx, setModalAdIdx] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedShortcuts, setSelectedShortcuts] = useState<string[]>(loadDashboardTabs);
  const [tempSelected, setTempSelected] = useState(selectedShortcuts);
  const saveShortcuts = () => {
    if (!tempSelected.length) return;
    setSelectedShortcuts(tempSelected);
    localStorage.setItem('dashboard_tabs', JSON.stringify(tempSelected));
    setShowSettings(false);
  };
  const visibleShortcuts = SHORTCUT_ITEMS.filter(s => selectedShortcuts.includes(s.id));

  const ad = adBanners[adIdx] || DEFAULT_ADS[0];

  /* ── 콘텐츠 화면 ── */
  if (contentTab) return (
    <div className="pb-4" {...swipe}>
      {swipeIdx >= 0 ? tabStrip : (
      <div className="sticky top-0 z-30 bg-white border-b border-gray-100 flex items-center px-3 py-3 gap-3 shadow-sm">
        <button onClick={goHome} className="p-1.5 rounded-lg hover:bg-gray-100">
          <ArrowLeft className="w-5 h-5 text-gray-600"/>
        </button>
        <span className="font-semibold text-gray-900 text-[15px]">{CONTENT_LABELS[contentTab]}</span>
      </div>
      )}
      <div key={contentTab} className="mobile-compact" style={slideStyle}>
      <Suspense fallback={<Spinner/>}>
        {contentTab==='news'       && <NewsSection category="중국소식" onMoreClick={(sub)=>onBoardOpen?.('news',undefined,sub)} onArticleClick={(it)=>onBoardOpen?.('news',it.id)} userRegion={currentUser?.region}/>}
        {contentTab==='visa'       && <VisaDocumentSection category="비자/서류" onMoreClick={(sub)=>onBoardOpen?.('visa',undefined,sub)} onArticleClick={onVisaArticleClick}/>}
        {contentTab==='education'  && <EducationSection category="교육" onMoreClick={(sub)=>onBoardOpen?.('education',undefined,sub)} onArticleClick={onEducationArticleClick} userRegion={currentUser?.region}/>}
        {contentTab==='yellow'     && <YellowPagesSection category="엘로우 페이지" onMoreClick={()=>onNavigate?.('yellowpages')}/>}
        {contentTab==='auto'       && <AutoSection category="자동차" onMoreClick={(sub)=>onBoardOpen?.('auto',undefined,sub)} onArticleClick={(it)=>onBoardOpen?.('auto',it.id)} onDriverLicenseClick={onDriverLicenseClick}/>}
        {contentTab==='market'     && <UsedMarketSection category="중고장터" onMoreClick={()=>onNavigate?.('usedmarket')} userRegion={currentUser?.region} currentUser={currentUser} isAdmin={isAdmin}/>}
        {contentTab==='securities' && <SecuritiesSection category="증권" onMoreClick={()=>onNavigate?.('securities')}/>}
        {contentTab==='realestate' && <RealEstateSection category="부동산" onMoreClick={()=>onNavigate?.('realestate')} userCity={currentUser?.region}/>}
        {contentTab==='koreanbiz'  && <KoreanBizSection/>}
        {contentTab==='blog'       && <BlogSection onViewHomeClick={()=>onNavigate?.('blog')}/>}
        {contentTab==='weather'    && <WeatherWidget/>}
        {contentTab==='hospital'   && <HospitalWidget userCity={currentUser?.region}/>}
      </Suspense>
      </div>
    </div>
  );

  return (
    <div className="pb-4 bg-[#f3f5f8]" {...(bottomTab==='home' ? swipe : {})}>

      {/* ══ 홈 (네이버 모바일처럼: 검색창 → 광고 → 메뉴 한 줄 → 날씨·환율 → 아침 브리핑 → 사진 카드) ══ */}
      {bottomTab==='home' && (
        <div>
          <div key="home" style={slideStyle}>

          {/* ─ 학습센터 광고 (SAT·TOEFL·HSK·입시상담, 누르면 sinaview 안에서 열림) ─ */}
          <div className="pt-1"><MobileStudyAd onNavigate={onNavigate}/></div>

          {/* ─ 메뉴 한 줄: 색 아이콘 몇 개 | 글자 메뉴 (옆으로 밀어서 더 보기, 누르면 그 탭으로) ─ */}
          <PillMenu onSelect={(tab, page) => page ? onNavigate?.(page) : SWIPE_TABS.includes(tab) ? goTab(tab) : goContent(tab, null)}/>

          {/* ─ 날씨 · 환율 한 줄 ─ */}
          <WeatherRateRow region={currentUser?.region} onWeather={()=>goContent('weather',null)} onRate={()=>goContent('securities',null)}/>

          {/* ─ 아침 브리핑 한 줄 (누르면 펼침, 없으면 숨김) ─ */}
          <div className="mx-3 mb-3 empty:hidden"><MorningBriefingCard compact /></div>

          {/* ─ 사진 카드 2칸 (중국소식 + 게시판 사진 글) ─ */}
          <PhotoFeed region={currentUser?.region} onNews={(id)=>onBoardOpen?.('news',id)} onPost={(id)=>onOpenCommunityPost?.(id)}/>

          {/* ─ 광고 (SHOW_ADS 로 켜고 끔) ─ */}
          {SHOW_ADS && (
          <div className="px-3 mb-3">
            {/* 트렌디 광고 - 주요 서비스 바로 위 */}
            <button
              onClick={()=>{ setModalAdIdx(adIdx); setShowAdModal(true); }}
              className="w-full mb-4 relative overflow-hidden active:scale-[0.98] transition-all"
              style={{
                background: 'transparent',
                padding: '4px 0 12px',
              }}>
              {/* 배경 블롭 장식 */}
              <div style={{position:'absolute', top:-20, right:-20, width:100, height:100, borderRadius:'50%', background:'rgba(3,199,90,0.08)', pointerEvents:'none'}}/>
              <div style={{position:'absolute', bottom:-15, right:60, width:60, height:60, borderRadius:'50%', background:'rgba(3,199,90,0.05)', pointerEvents:'none'}}/>

              <div className="flex items-center gap-3 relative z-10">
                {/* 동그란 이미지 */}
                <div style={{position:'relative', shrink:0}}>
                  <img src={ad.img} alt=""
                    style={{width:64, height:64, borderRadius:'20px', objectFit:'cover', display:'block'}}/>
                  {/* AD 뱃지 - 이미지 위 */}
                  <span style={{
                    position:'absolute', top:-6, left:-6,
                    background:'#03c75a', color:'white',
                    fontSize:9, fontWeight:800,
                    padding:'2px 6px', borderRadius:20,
                    boxShadow:'0 2px 8px rgba(3,199,90,0.4)',
                    letterSpacing:'0.5px',
                  }}>AD</span>
                </div>

                {/* 텍스트 */}
                <div className="flex-1 min-w-0 text-left">
                  <p style={{fontSize:10, color:'#aaa', marginBottom:3}}>{ad.sub}</p>
                  <p style={{fontSize:14, fontWeight:800, color:'#1a1a1a', lineHeight:1.3, marginBottom:4}}
                    className="line-clamp-2">{ad.title}</p>
                  <p style={{fontSize:11, color:'#888', lineHeight:1.4}}
                    className="line-clamp-1">{ad.desc}</p>
                </div>

                {/* 화살표 */}
                <ChevronRight className="w-4 h-4 shrink-0" style={{color:'#ccc'}}/>
              </div>

              {/* 인디케이터 */}
              <div className="flex items-center gap-1 mt-3 justify-center relative z-10">
                {adBanners.map((_,i)=>(
                  <span key={i} style={{
                    height: 4, borderRadius: 99,
                    width: i===adIdx ? 16 : 4,
                    background: i===adIdx ? '#03c75a' : '#e0e0e0',
                    transition: 'all 0.3s',
                    display: 'inline-block',
                  }}/>
                ))}
              </div>
            </button>
          </div>
          )}


          {/* ─ 광고 (SHOW_ADS 로 켜고 끔) ─ */}
          {SHOW_ADS && <div className="px-3 mb-3">
            <button
              onClick={()=>{ setModalAdIdx(adIdx); setShowAdModal(true); }}
              className="w-full relative overflow-hidden active:scale-[0.98] transition-all"
              style={{background:'transparent', padding:'4px 0 8px'}}>
              <div style={{position:'absolute', top:-20, right:-20, width:100, height:100, borderRadius:'50%', background:'rgba(3,199,90,0.08)', pointerEvents:'none'}}/>
              <div style={{position:'absolute', bottom:-15, right:60, width:60, height:60, borderRadius:'50%', background:'rgba(3,199,90,0.05)', pointerEvents:'none'}}/>
              <div className="flex items-center gap-3 relative z-10">
                <div style={{position:'relative'}}>
                  <img src={ad.img} alt="" style={{width:64, height:64, borderRadius:'20px', objectFit:'cover', display:'block'}}/>
                  <span style={{position:'absolute', top:-6, left:-6, background:'#03c75a', color:'white', fontSize:9, fontWeight:800, padding:'2px 6px', borderRadius:20, boxShadow:'0 2px 8px rgba(3,199,90,0.4)'}}>AD</span>
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <p style={{fontSize:10, color:'#aaa', marginBottom:3}}>{ad.sub}</p>
                  <p style={{fontSize:14, fontWeight:800, color:'#1a1a1a', lineHeight:1.3, marginBottom:4}} className="line-clamp-2">{ad.title}</p>
                  <p style={{fontSize:11, color:'#888', lineHeight:1.4}} className="line-clamp-1">{ad.desc}</p>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0" style={{color:'#ccc'}}/>
              </div>
              <div className="flex items-center gap-1 mt-3 justify-center relative z-10">
                {adBanners.map((_,i)=>(
                  <span key={i} style={{height:4, borderRadius:99, width:i===adIdx?16:4, background:i===adIdx?'#03c75a':'#e0e0e0', transition:'all 0.3s', display:'inline-block'}}/>
                ))}
              </div>
            </button>
          </div>}
          </div>
        </div>
      )}

      {/* ── 광고 상세 모달 ── */}
      {showAdModal && (() => {
        const modalAd = adBanners[modalAdIdx] || {};
        const hasVideo = !!modalAd.video;
        const extraImgs = (modalAd.images||[]).filter(Boolean);
        const allImgs = [modalAd.img, ...extraImgs].filter(Boolean);
        return (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55"
            onClick={()=>setShowAdModal(false)}>
            <div className="bg-white w-full rounded-t-3xl overflow-hidden flex flex-col"
              style={{maxHeight:'90vh'}}
              onClick={e=>e.stopPropagation()}>

              {/* 핸들바 */}
              <div className="flex justify-center pt-2.5 pb-1 shrink-0">
                <div className="w-10 h-1 bg-gray-200 rounded-full"/>
              </div>

              {/* 헤더 */}
              <div className="flex items-center justify-between px-5 pb-3 border-b border-gray-100 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="bg-[#03c75a] text-white text-[10px] font-bold px-2 py-0.5 rounded-md">AD</span>
                  <span className="text-[13px] font-semibold text-gray-800">{modalAd.sub}</span>
                </div>
                <button onClick={()=>setShowAdModal(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                  <X className="w-4 h-4 text-gray-500"/>
                </button>
              </div>

              {/* 광고 탭 선택 (여러 광고) */}
              {adBanners.length > 1 && (
                <div className="flex gap-2 px-5 py-2 overflow-x-auto scrollbar-hide border-b border-gray-50 shrink-0">
                  {adBanners.map((a,i)=>(
                    <button key={i} onClick={()=>setModalAdIdx(i)}
                      className={`shrink-0 text-[11px] px-3 py-1 rounded-full font-medium transition-all ${
                        modalAdIdx===i?'bg-teal-500 text-white':'bg-gray-100 text-gray-500'}`}>
                      {a.sub}
                    </button>
                  ))}
                </div>
              )}

              {/* 콘텐츠 탭 (동영상/사진/안내) */}
              <AdModalContent ad={modalAd} hasVideo={hasVideo} allImgs={allImgs}/>

              {/* 하단 버튼 */}
              <div className="px-5 py-4 border-t border-gray-100 shrink-0">
                <button
                  onClick={()=>{ if(modalAd.link) window.open(modalAd.link,'_blank'); setShowAdModal(false); }}
                  className="w-full py-3 bg-teal-600 text-white rounded-2xl text-[14px] font-bold active:bg-teal-700 transition-colors">
                  자세히 보기 →
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ══ 서비스 ══ */}
      {bottomTab==='service' && !contentTab && (
        <div>
          <div className="sticky top-0 z-30 bg-white border-b border-gray-100 px-4 py-3 shadow-sm">
            <p className="font-bold text-gray-900 text-[16px]">서비스</p>
          </div>
          <div className="h-3"/>
          <ServiceIconGrid onSelect={goContent}/>
          <MainServices onSelect={goContent}/>
        </div>
      )}

      {/* ══ 내정보 ══ */}
      {bottomTab==='my' && (
        <div>
          <div className="sticky top-0 z-30 bg-white border-b border-gray-100 px-4 py-3 shadow-sm">
            <p className="font-bold text-gray-900 text-[16px]">내 정보</p>
          </div>

          {currentUser ? (
            <div className="p-3 space-y-3">
              <div className="bg-gradient-to-r from-teal-500 to-teal-600 rounded-2xl p-5 text-white">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-2xl font-bold">
                    {(currentUser.name||currentUser.username||'?')[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="font-bold text-lg">{currentUser.name||currentUser.username}</p>
                    <p className="text-white/70 text-[13px]">{currentUser.region||'지역 미설정'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50">
                  <span className="text-[13px] font-semibold text-gray-700">나의 바로가기</span>
                  <button onClick={()=>{setTempSelected(selectedShortcuts);setShowSettings(true);}} className="text-[11px] text-teal-500">편집</button>
                </div>
                <div className="grid grid-cols-5 p-2 gap-1">
                  {visibleShortcuts.map(item=>(
                    <button key={item.id} onClick={()=>item.id==='study'
                        ? document.getElementById('mobile-study-center')?.scrollIntoView({behavior:'smooth',block:'start'})
                        : onNavigate?.(item.page)}
                      className="flex flex-col items-center py-3 gap-1 rounded-xl hover:bg-gray-50">
                      <item.Icon className="w-5 h-5 text-teal-600" strokeWidth={1.5}/>
                      <span className="text-[10px] text-gray-500">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div id="mobile-study-center" className="scroll-mt-16 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-50">
                  <p className="text-[13px] font-semibold text-gray-700">🎓 학습센터</p>
                </div>
                <StudyLinkList onNavigate={onNavigate} onBoardOpen={onBoardOpen}/>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
                {[
                  {label:'게시판',     icon:'💬', action:()=>onNavigate?.('chinalife')},
                  {label:'부동산 상담',icon:'🏠', action:()=>onNavigate?.('realestate')},
                  {label:'중고장터',   icon:'🛍️', action:()=>onNavigate?.('usedmarket')},
                ].map((m,i)=>(
                  <button key={i} onClick={m.action} className="w-full flex items-center justify-between px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="text-lg">{m.icon}</span>
                      <span className="text-[14px] text-gray-700">{m.label}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300"/>
                  </button>
                ))}
              </div>
              <button onClick={onLogout} className="w-full py-3 bg-gray-100 text-gray-500 rounded-2xl text-[13px]">로그아웃</button>
            </div>
          ) : (
            <div className="p-3 space-y-3">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center">
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-3xl mx-auto mb-3">👤</div>
                <p className="font-semibold text-gray-800 mb-1">로그인이 필요해요</p>
                <p className="text-[12px] text-gray-400 mb-4">로그인하면 맞춤 정보를 받을 수 있어요</p>
                <div className="flex gap-2">
                  <button onClick={onLoginClick}
                    className="flex-1 py-2.5 bg-teal-600 text-white rounded-xl text-[13px] font-semibold">로그인</button>
                  <button onClick={onSignupClick}
                    className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-[13px]">회원가입</button>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-50">
                  <p className="text-[13px] font-semibold text-gray-700">🎓 학습센터</p>
                </div>
                <StudyLinkList onNavigate={onNavigate} onBoardOpen={onBoardOpen}/>
              </div>
            </div>
          )}
        </div>
      )}

      {showSettings && (
        <div className="fixed inset-0 bg-black/40 flex items-end z-50" onClick={()=>setShowSettings(false)}>
          <div className="bg-white rounded-t-3xl w-full p-5" onClick={e=>e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-bold text-gray-900">바로가기 설정</p>
                <p className="text-[11px] text-gray-400">{tempSelected.length}/9개 선택</p>
              </div>
              <button onClick={()=>setShowSettings(false)}><X className="w-5 h-5 text-gray-400"/></button>
            </div>
            <div className="grid grid-cols-5 gap-2 mb-4">
              {SHORTCUT_ITEMS.map(item=>{
                const on=tempSelected.includes(item.id);
                return (
                  <button key={item.id}
                    onClick={()=>setTempSelected(prev=>on?prev.filter(t=>t!==item.id):prev.length<9?[...prev,item.id]:prev)}
                    className={`relative flex flex-col items-center py-3 rounded-xl border-2 ${on?'border-teal-400 bg-teal-50':'border-gray-100 bg-gray-50'}`}>
                    {on && <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-teal-500 rounded-full flex items-center justify-center">
                      <Check className="w-2 h-2 text-white" strokeWidth={3}/>
                    </span>}
                    <item.Icon className={`w-5 h-5 ${on?'text-teal-600':'text-gray-400'}`} strokeWidth={1.5}/>
                    <span className={`text-[10px] mt-1 ${on?'text-teal-700':'text-gray-500'}`}>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button onClick={saveShortcuts} className="w-full py-3 bg-teal-600 text-white rounded-xl font-semibold">저장</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── 서비스 아이콘 (네이버처럼 연회색 바탕 + 진회색 아이콘, 진한 이름) ── */
/* ── 맨 위 탭 줄: 홈 · 비자/서류 · 교육 … (지금 화면에 초록 밑줄, 옆으로 밀어서 더 보기) ── */
function TabStrip({active, onSelect}) {
  const box = useRef(null);
  useEffect(() => {
    box.current?.querySelector('[data-on="1"]')?.scrollIntoView({inline:'center', block:'nearest', behavior:'smooth'});
  }, [active]);
  const tabs = [{tab:'', label:'홈'}, ...SERVICE_ICONS];
  return (
    <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-gray-100">
      <style>{'@keyframes sv-in-r{from{opacity:.4;transform:translateX(36px)}to{opacity:1;transform:none}}@keyframes sv-in-l{from{opacity:.4;transform:translateX(-36px)}to{opacity:1;transform:none}}'}</style>
      <div ref={box} className="sv-noswipe flex gap-5 px-4 overflow-x-auto scrollbar-hide" style={{scrollbarWidth:'none'}}>
        {tabs.map(s => {
          const on = (s.tab || '') === (active || '') && !s.page;
          return (
            <button key={s.label} data-on={on ? '1' : '0'} onClick={() => onSelect(s.tab, s.page)}
              className={`relative shrink-0 py-2.5 text-[15px] whitespace-nowrap [-webkit-tap-highlight-color:transparent] ${on ? 'font-bold text-gray-900' : 'font-medium text-gray-500'}`}>
              {s.label}
              {on && <span className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-[#03c75a]"/>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── 홈 메뉴 한 줄 (네이버 '메일·카페·쇼핑 | 뉴스·엔터' 처럼) ── */
const PILL_ICONS = [
  {tab:'visa',      label:'비자/서류', Icon:FileText,      color:'text-sky-500'},
  {tab:'education', label:'교육',      Icon:GraduationCap, color:'text-indigo-500'},
  {tab:'auto',      label:'자동차',    Icon:Car,           color:'text-teal-500'},
  {tab:'community', label:'게시판',    Icon:MessageCircle, color:'text-violet-500', page:'chinalife'},
];
const PILL_TEXTS = [
  {tab:'news', label:'중국소식'}, {tab:'securities', label:'증권'}, {tab:'realestate', label:'부동산'},
  {tab:'market', label:'중고장터'}, {tab:'yellow', label:'엘로우 페이지'}, {tab:'koreanbiz', label:'재중 기업'},
  {tab:'hospital', label:'병원'}, {tab:'daechi', label:'대치동 학원'},
];
function PillMenu({onSelect}) {
  const btn = 'shrink-0 flex items-center gap-1.5 px-2.5 py-3.5 text-[16px] text-gray-800 whitespace-nowrap active:text-gray-500 [-webkit-tap-highlight-color:transparent]';
  return (
    <div className="mx-3 mb-3 bg-white rounded-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div className="sv-noswipe flex items-center overflow-x-auto scrollbar-hide px-2" style={{scrollbarWidth:'none'}}>
        {PILL_ICONS.map(p => (
          <button key={p.tab} onClick={() => onSelect(p.tab, p.page)} className={btn}>
            <p.Icon className={`w-[22px] h-[22px] ${p.color}`} strokeWidth={2}/>{p.label}
          </button>
        ))}
        <span className="shrink-0 w-px h-5 bg-gray-200 mx-1.5"/>
        {PILL_TEXTS.map(p => (
          <button key={p.tab} onClick={() => onSelect(p.tab, null)} className={btn}>{p.label}</button>
        ))}
      </div>
    </div>
  );
}

/* ── 날씨 · 환율 한 줄 (아침 브리핑 자료: 내 지역이 있으면 그 도시, 없으면 첫 도시) ── */
function WeatherRateRow({region, onWeather, onRate}) {
  const [d, setD] = useState<MorningBriefing | null>(null);
  useEffect(() => { fetchMorningBriefing().then(setD); }, []);
  if (!d || (!d.rate && !d.weather.length)) return null;
  const w = d.weather.find(x => region && (region.includes(x.city) || x.city.includes(region))) || d.weather[0];
  const diff = d.rate?.prev ? d.rate.krwPerCny - d.rate.prev : null;
  const icon = !w ? '' : /비|소나기/.test(w.desc) ? '🌧️' : /눈/.test(w.desc) ? '🌨️' : /흐림|구름/.test(w.desc) ? '☁️' : '☀️';
  return (
    <div className="mx-3 mb-3 bg-white rounded-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex items-center px-2 py-1">
      {w && (
        <button onClick={onWeather} className="flex items-center gap-2 px-2.5 py-2.5 shrink-0 [-webkit-tap-highlight-color:transparent]">
          <span className="text-[22px] leading-none">{icon}</span>
          <span className="text-[16px] text-gray-900"><b className="font-semibold">{w.max}°</b> {w.city}</span>
        </button>
      )}
      {w && d.rate && <span className="w-px h-5 bg-gray-200 mx-1 shrink-0"/>}
      {d.rate && (
        <button onClick={onRate} className="flex-1 min-w-0 flex items-center gap-1.5 px-2.5 py-2.5 truncate [-webkit-tap-highlight-color:transparent]">
          <span className="text-[15px] text-gray-600 shrink-0">위안/원</span>
          <b className="text-[16px] font-semibold text-gray-900">{d.rate.krwPerCny.toFixed(2)}</b>
          {diff !== null && Math.abs(diff) >= 0.01 && (
            <span className={`text-[14px] ${diff > 0 ? 'text-red-500' : 'text-blue-500'}`}>{diff > 0 ? '▲' : '▼'}{Math.abs(diff).toFixed(2)}</span>
          )}
        </button>
      )}
    </div>
  );
}

/* ── 사진 카드 2칸: 중국소식(사진 있는 것)과 게시판 사진 글을 번갈아, '더 보기'로 이어서 ── */
function PhotoFeed({region, onNews, onPost}) {
  const { items } = useBoardItems('news', region);
  const posts = useCommunityPosts();
  const [n, setN] = useState(8);
  const news = items.filter(i => i.thumb).map(i => ({ key: 'n'+i.id, img: i.thumb, title: i.title, tag: i.city || i.sub || '중국소식', open: () => onNews(i.id) }));
  const pics = posts
    .filter(p => p.badgeType !== 'notice' && (p.story?.[0]?.img || p.images?.[0]))
    .map(p => ({ key: 'p'+p.id, img: p.story?.[0]?.img || p.images[0], title: p.title, tag: p.category || '게시판', open: () => onPost(p.id) }));
  const all = [];
  for (let i = 0; i < Math.max(news.length, pics.length); i++) { if (news[i]) all.push(news[i]); if (pics[i]) all.push(pics[i]); }
  if (!all.length) return null;
  return (
    <div className="mx-3 mb-3">
      <div className="grid grid-cols-2 gap-x-2.5 gap-y-4">
        {all.slice(0, n).map(c => (
          <button key={c.key} onClick={c.open} className="self-start flex flex-col text-left active:opacity-80 [-webkit-tap-highlight-color:transparent]">
            <span className="relative block aspect-square overflow-hidden rounded-[18px] bg-gray-200">
              <img src={c.img} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }}/>
              <span className="absolute left-2 bottom-2 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white">{c.tag}</span>
            </span>
            <span className="mt-2 px-0.5 text-[15px] leading-snug text-gray-900 line-clamp-2 break-keep">{c.title}</span>
          </button>
        ))}
      </div>
      {all.length > n && (
        <button onClick={() => setN(v => v + 8)} className="mt-4 w-full rounded-full bg-white py-3 text-[14.5px] font-medium text-gray-700 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">더 보기</button>
      )}
    </div>
  );
}


function ServiceIconGrid({onSelect}) {
  return (
    <div className="bg-white mx-3 mb-3 rounded-2xl border border-gray-200 pt-4 pb-3 px-1">
      <div className="grid grid-cols-4 gap-y-3.5">
        {SERVICE_ICONS.map(svc=>(
          <button key={svc.id} onClick={()=>onSelect(svc.tab, svc.page)}
            className="flex flex-col items-center gap-1.5 min-w-0 px-0.5 group">
            <span className="w-12 h-12 rounded-2xl bg-[#f3f4f6] text-gray-800 flex items-center justify-center group-active:bg-gray-200 transition-colors">
              <svc.Icon className="w-6 h-6" strokeWidth={1.6}/>
            </span>
            <span className="text-[13.5px] font-medium text-gray-800 whitespace-nowrap tracking-tight">{svc.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── 주요 서비스 (한 줄씩: 아이콘 · 이름 · 설명 · › — 글자가 잘리지 않게) ── */
function MainServices({onSelect}) {
  return (
    <div className="bg-white mx-3 mb-3 rounded-2xl border border-gray-200 pt-4 pb-1">
      <h2 className="px-4 text-[18px] font-bold text-gray-900 mb-1">주요 서비스</h2>
      <div className="px-4 divide-y divide-gray-100">
        {MAIN_SERVICES.map(item=>(
          <button key={item.tab} onClick={()=>onSelect(item.tab, null)}
            className="w-full flex items-center gap-3 py-3 text-left active:bg-gray-50">
            <span className="shrink-0 w-10 h-10 rounded-xl bg-[#f3f4f6] flex items-center justify-center">
              <item.Icon className="w-5 h-5 text-gray-700" strokeWidth={1.7}/>
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[16px] font-semibold text-gray-900 leading-snug">{item.title}</span>
              <span className="block text-[13.5px] text-gray-500 leading-snug truncate">{item.sub}</span>
            </span>
            <ChevronRight className="shrink-0 w-5 h-5 text-gray-300"/>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── 광고 모달 콘텐츠 (동영상/사진/안내 탭) ── */
function AdModalContent({ad, hasVideo, allImgs}) {
  const [tab, setTab] = useState('video');
  const isYoutube = ad.video && (ad.video.includes('youtube.com') || ad.video.includes('youtu.be'));
  const isTiktok  = ad.video && ad.video.includes('tiktok.com');
  const isMp4 = ad.video && ad.video.endsWith('.mp4');

  // YouTube embed URL 변환
  const youtubeEmbed = isYoutube
    ? (ad.video.includes('embed') ? ad.video
      : ad.video.includes('youtu.be')
        ? ad.video.replace('youtu.be/', 'www.youtube.com/embed/')
        : ad.video.replace('watch?v=', 'embed/'))
    : '';

  // TikTok embed URL 변환 (https://www.tiktok.com/@user/video/ID → embed/v2/ID)
  const tiktokEmbed = (() => {
    if (!isTiktok) return '';
    const match = ad.video.match(/\/video\/(\d+)/);
    return match ? `https://www.tiktok.com/embed/v2/${match[1]}` : ad.video;
  })();

  const tabs = [
    {id:'video', label:'🎬 동영상'},
    {id:'photo', label:'📸 사진'},
    {id:'info',  label:'📄 안내'},
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      {/* 탭 바 */}
      <div className="flex border-b border-gray-100 px-5 gap-4">
        {tabs.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)}
            className={`py-2.5 text-[12px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab===t.id ? 'border-teal-500 text-teal-600' : 'border-transparent text-gray-400'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="px-5 py-4 space-y-3">
        {/* 제목 */}
        <div>
          <h2 className="text-[17px] font-extrabold text-gray-900 leading-tight">{ad.title}</h2>
          <p className="text-[12px] text-gray-400 mt-0.5">{ad.sub}</p>
        </div>

        {/* ─ 동영상 탭 ─ */}
        {tab==='video' && (
          <div>
            {/* 동영상 없을 때 플레이스홀더 */}
            {!ad.video && (
              <div className="rounded-2xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-3 py-12">
                <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center">
                  <Play className="w-7 h-7 text-gray-300"/>
                </div>
                <p className="text-[13px] text-gray-400 font-medium">동영상을 등록하세요</p>
                <p className="text-[11px] text-gray-300 text-center leading-relaxed">YouTube · TikTok URL을<br/>CMS에서 입력하면 여기에 재생됩니다</p>
              </div>
            )}
            {/* YouTube */}
            {isYoutube && (
              <div className="rounded-2xl overflow-hidden bg-black" style={{aspectRatio:'16/9'}}>
                <iframe
                  src={youtubeEmbed}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen/>
              </div>
            )}
            {/* TikTok - 세로 비율 */}
            {isTiktok && (
              <div className="rounded-2xl overflow-hidden bg-black mx-auto"
                style={{aspectRatio:'9/16', maxWidth:280}}>
                <iframe
                  src={tiktokEmbed}
                  className="w-full h-full"
                  allow="autoplay"
                  allowFullScreen/>
              </div>
            )}
            {/* MP4 */}
            {isMp4 && (
              <div className="rounded-2xl overflow-hidden bg-black" style={{aspectRatio:'16/9'}}>
                <video src={ad.video} controls className="w-full h-full object-contain"/>
              </div>
            )}
            {/* 기타 iframe 가능한 URL */}
            {!isYoutube && !isTiktok && !isMp4 && ad.video && (
              <div className="rounded-2xl overflow-hidden bg-black" style={{aspectRatio:'16/9'}}>
                <iframe src={ad.video} className="w-full h-full" allowFullScreen/>
              </div>
            )}
            {ad.video && <p className="text-[12px] text-gray-500 leading-relaxed mt-3">{ad.desc}</p>}
          </div>
        )}

        {/* ─ 사진 탭 ─ */}
        {tab==='photo' && (
          <div>
            {/* 메인 이미지 */}
            <img src={ad.img} alt="" className="w-full rounded-2xl object-cover mb-2" style={{maxHeight:220}}/>
            {/* 추가 이미지 */}
            {allImgs.length > 1 && (
              <div className={`grid gap-1.5 ${allImgs.length===2?'grid-cols-2':'grid-cols-3'}`}>
                {allImgs.slice(1).map((src,i)=>(
                  <img key={i} src={src} alt=""
                    className="w-full aspect-square object-cover rounded-xl bg-gray-100"/>
                ))}
              </div>
            )}
            {allImgs.length === 1 && (
              <p className="text-[11px] text-gray-400 text-center py-2">추가 사진은 CMS에서 등록할 수 있습니다.</p>
            )}
          </div>
        )}

        {/* ─ 안내 탭 ─ */}
        {tab==='info' && (
          <div className="space-y-3">
            <div className="bg-gray-50 rounded-2xl p-4">
              <p className="text-[13px] text-gray-700 leading-relaxed whitespace-pre-line">{ad.desc}</p>
            </div>
            {ad.link && (
              <a href={ad.link} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-[12px] text-teal-600 font-medium">
                <ExternalLink className="w-3.5 h-3.5"/>
                {ad.link}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

