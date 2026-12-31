import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, Menu, User, Keyboard, TrendingUp, Clock, MapPin, ExternalLink, Zap, MessageCircle, Sparkles } from 'lucide-react@0.487.0';
import { askAi, openAi } from '../utils/aiAssistant';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { UserProfileDropdown } from './UserProfileDropdown';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from './ui/dropdown-menu';
import { RegionPicker } from './RegionPicker';

interface HeaderProps {
  onCategorySelect: (category: string) => void;
  onYellowPagesSelect: (category: string) => void;
  onNavigate?: (page: string) => void;
  currentPage?: string;
  onNStudyHubToggle?: () => void;
  isNStudyHubOpen?: boolean;
  userRegion?: string;
  onLoginClick?: () => void;
  currentUser?: { id: string; name: string; username?: string; region?: string } | null;
  onMobileTabSelect?: (tabId: string) => void;
  onOpenBoard?: (board: 'visa' | 'education' | 'auto' | 'news', id?: string, sub?: string) => void; // 게시판 분류로 바로
}

/** 휴대폰 머리 줄 가운데 인사 (날짜에 따라 바뀜, 해당 없으면 빈칸) */
function seasonGreeting(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate(), y = d.getFullYear();
  if (m === 1 && day <= 15) return `🎍 ${y}년 새해 복 많이 받으세요`;
  if (m === 12 && day >= 20) return '🎄 따뜻한 연말 보내세요';
  if (y === 2027 && m === 2 && day >= 3 && day <= 10) return '🧧 즐거운 설 보내세요';
  if (m === 9 && day >= 10 && day <= 20) return '🌕 풍성한 추석 보내세요';
  return '';
}

export function Header({ onCategorySelect, onYellowPagesSelect, onNavigate, currentPage = 'main', onNStudyHubToggle, isNStudyHubOpen = false, userRegion, onLoginClick, currentUser, onMobileTabSelect, onOpenBoard }: HeaderProps) {
  const [searchValue, setSearchValue] = useState('');
  const [showPlaceholder, setShowPlaceholder] = useState(true);
  const [currentUserRegion, setCurrentUserRegion] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const animatedPlaceholder = 'AI 검색';

  // 검색 가능한 키워드/페이지 데이터
  const searchableItems = useMemo(() => [
    { keyword: '비자', aliases: ['visa', '비자서류', '비자신청', '취업비자', '학생비자', 'Z비자', 'X비자'], section: 'visa-documents', mobileSection: 'visa-documents-mobile', page: 'visadocument', icon: '📋', category: '비자/서류' },
    { keyword: '서류', aliases: ['서류발급', '공증', '인증', '대사관'], section: 'visa-documents', mobileSection: 'visa-documents-mobile', page: 'visadocument', icon: '📋', category: '비자/서류' },
    { keyword: '교육', aliases: ['학교', '유학', '교육정보', '입학', '국제학교', 'education'], section: 'education', mobileSection: 'education-mobile', page: 'education', icon: '🎓', category: '교육' },
    { keyword: '엘로우페이지', aliases: ['옐로우페이지', '업소록', '전화번호', '업체', 'yellow pages', '엘로우 페이지'], section: 'yellowpages', mobileSection: 'yellowpages-mobile', page: 'yellowpages', icon: '📒', category: '엘로우 페이지' },
    { keyword: '자동차', aliases: ['차량', '중고차', 'BYD', '전기차', '현대', '기아', '벤츠', 'auto', '차'], section: 'auto', mobileSection: 'auto-mobile', page: 'auto', icon: '🚗', category: '자동차' },
    { keyword: '운전면허', aliases: ['면허', '면허시험', '필기시험', '운전', '면허교환', 'driver license'], section: 'auto', mobileSection: 'auto-mobile', page: 'driverlicense', icon: '🪪', category: '운전면허' },
    { keyword: '뉴스', aliases: ['중국소식', '중국뉴스', '뉴스', 'news', '소식', '시사'], section: 'news', mobileSection: 'news-mobile', page: 'news', icon: '📰', category: '중국소식' },
    { keyword: '화개장터', aliases: ['중고', '중고거래', '벼룩시장', '직접만든', '수제', '핸드메이드', '판매', 'market', '장터'], section: 'used-market', mobileSection: 'used-market-mobile', page: 'usedmarket', icon: '🏮', category: '화개장터' },
    { keyword: '증권', aliases: ['주식', '펀드', '투자', '상하이증시', '선전증시', 'stock', '증시', '코스피'], section: 'securities', mobileSection: 'securities-mobile', page: 'securities', icon: '📈', category: '중국 증권' },
    { keyword: '부동산', aliases: ['집', '아파트', '임대', '매매', '월세', 'real estate', '렌트'], section: 'realestate-section', mobileSection: 'realestate-section', page: 'realestate', icon: '🏠', category: '부동산' },
    { keyword: 'HSK', aliases: ['중국어시험', '한어수평고시', 'hsk', '중국어능력시험', 'HSK1', 'HSK2', 'HSK3', 'HSK4', 'HSK5', 'HSK6'], section: null, mobileSection: null, page: 'hsk', icon: '🇨🇳', category: '학습 센터' },
    { keyword: 'CSCA', aliases: ['csca', '중국대학 입학시험', '중국 대학 입학', '중국대학', '유학생 입학시험', '来华留学'], section: null, mobileSection: null, page: 'csca', icon: '🎓', category: '학습 센터' },
    { keyword: '블로그', aliases: ['카페', '커뮤니티', 'blog', '글쓰기'], section: null, mobileSection: null, page: 'blog', icon: '✍️', category: '블로그' },
    { keyword: '게시판', aliases: ['커뮤니티', '생활정보', '차이나라이프', '중국생활'], section: null, mobileSection: null, page: 'chinalife', icon: '💬', category: '게시판' },
    { keyword: '로그인', aliases: ['회원가입', 'login', '계정', '아이디'], section: null, mobileSection: null, page: 'login', icon: '🔑', category: '계정' },
    { keyword: '날씨', aliases: ['기온', '일기예보', 'weather', '온도'], section: null, mobileSection: null, page: null, icon: '🌤️', category: '날씨', scrollOnly: true },
  ], []);

  // 인기 검색어
  const trendingKeywords = ['HSK 시험', '비자 연장', '전기차', '화개장터 베이징', '운전면허 교환'];

  // 검색어에 따른 필터링
  const filteredSuggestions = useMemo(() => {
    if (!searchValue.trim()) return [];
    const query = searchValue.trim().toLowerCase();
    return searchableItems.filter(item => {
      if (item.keyword.toLowerCase().includes(query)) return true;
      return item.aliases.some(alias => alias.toLowerCase().includes(query));
    }).slice(0, 8);
  }, [searchValue, searchableItems]);

  // 외부 클릭 시 닫기
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = () => {
    if (searchValue.trim()) {
      // 검색 로직 구현
      alert(`"${searchValue.trim()}" 검색 결과를 찾고 있습니다...`);
      console.log('검색어:', searchValue.trim());
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  // Smooth scroll to section function
  const scrollToSection = (sectionId: string, mobileId?: string) => {
    const isMobile = window.innerWidth < 1024;
    const targetId = isMobile && mobileId ? mobileId : sectionId;
    // 홈 섹션은 점진적으로 렌더링되므로, 요소가 나올 때까지 잠시 재시도
    const tryScroll = (attempt = 0) => {
      const element = document.getElementById(targetId) ?? document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      } else if (attempt < 10) {
        window.setTimeout(() => tryScroll(attempt + 1), 200);
      }
    };
    tryScroll();
  };

  // 상단 서비스 탭 → 홈의 해당 섹션으로 스크롤 (모바일은 홈 탭 전환)
  // 각 전용 페이지는 섹션 위젯의 "더보기" 버튼으로 이동
  const navTab = (tabId: string, sectionId: string, mobileId: string) => {
    // 모바일 탭 UI(5칸 2줄)는 sm 미만에서만 보이므로, 그 기준으로 구분
    const isMobile = window.innerWidth < 640;
    if (isMobile && onMobileTabSelect) {
      onMobileTabSelect(tabId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    scrollToSection(sectionId, mobileId);
  };

  const handleSuggestionClick = (item: typeof searchableItems[0]) => {
    setSearchValue(item.keyword);
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
    
    if (item.page) {
      onNavigate?.(item.page);
    } else if (item.section) {
      scrollToSection(item.section, item.mobileSection || undefined);
    }
  };

  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchValue(e.target.value);
    setShowSuggestions(true);
    setSelectedSuggestionIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const suggestions = filteredSuggestions.length > 0 ? filteredSuggestions : [];
    
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => 
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => 
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    } else if (e.key === 'Enter') {
      if (selectedSuggestionIndex >= 0 && suggestions[selectedSuggestionIndex]) {
        handleSuggestionClick(suggestions[selectedSuggestionIndex]);
      } else {
        handleSearch();
      }
      setShowSuggestions(false);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setSelectedSuggestionIndex(-1);
    }
  };

  // 상단 메뉴 버튼 모양 - 모바일은 흰 바탕 5칸 2줄(위아래 칸 맞춤), 데스크탑은 글자만
  // 누른 뒤 남는 회색 테두리(포커스 표시)는 휴대폰에서 없앰
  const navItem = 'max-sm:hidden '+'whitespace-nowrap hover:text-green-600 max-sm:text-center max-sm:py-1.5 max-sm:px-1 max-[359px]:px-0.5 max-sm:rounded-lg max-sm:text-gray-800 max-sm:font-medium max-sm:active:bg-gray-100 max-sm:outline-none max-sm:focus:outline-none [-webkit-tap-highlight-color:transparent] transition-colors';
  // 게시판 강조: 데스크탑은 보라색 알약, 휴대폰은 다른 메뉴와 같은 모양에 글자만 진하게
  const navHighlight = 'max-sm:hidden '+'whitespace-nowrap flex items-center justify-center gap-0.5 sm:gap-1 px-2 sm:px-3 py-1.5 rounded-lg sm:bg-gradient-to-r sm:from-purple-50 sm:to-pink-50 sm:border sm:border-purple-200 sm:text-purple-600 sm:font-semibold sm:hover:shadow-md max-sm:px-1 max-sm:text-gray-900 max-sm:font-bold max-sm:active:bg-gray-100 max-sm:outline-none max-sm:focus:outline-none [-webkit-tap-highlight-color:transparent] transition-all';

  return (
    <header className="bg-white border-b border-gray-200 max-sm:border-0 max-sm:bg-gradient-to-b max-sm:from-[#e9f0fa] max-sm:to-[#f3f5f8]">


      {/* Main Header */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 sm:py-4 max-sm:flex max-sm:flex-col max-sm:pt-1 max-sm:pb-3">
        <div className="flex items-center gap-2 sm:gap-0 sm:justify-between">
          {/* Logo — 휴대폰에서는 숨기고 그 자리를 검색창이 씀 (네이버 모바일처럼) */}
          <div className="flex items-center flex-shrink-0 max-sm:hidden">
            <button 
              onClick={() => onNavigate?.('main')}
              className="flex items-center gap-1 sm:gap-1.5 hover:opacity-80 transition-opacity cursor-pointer"
            >
              <Zap className="w-5 h-5 sm:w-7 sm:h-7 text-purple-600" fill="currentColor" />
              <span className="text-base sm:text-2xl font-extrabold tracking-tight text-gray-900 whitespace-nowrap">
                차이나 View
              </span>
            </button>
          </div>

          {/* Search Bar */}
          <div className="flex-1 min-w-0 max-w-2xl mx-0 sm:mx-8" ref={searchRef}>
            <div className="relative">
              <div className="relative flex items-center bg-white rounded-full shadow-sm sm:shadow-lg border border-gray-200 max-sm:border-[1.5px] max-sm:border-[#bcd3ef] max-sm:shadow-[0_3px_12px_rgba(70,120,200,0.10)] hover:shadow-md sm:hover:shadow-xl transition-shadow duration-200">
                {/* 휴대폰: 검색창 왼쪽 sinaview 표시 */}
                <Zap className="sm:hidden ml-4 w-5 h-5 text-purple-600 shrink-0" fill="currentColor" />
                {/* Search Input */}
                <input
                  ref={inputRef}
                  type="text"
                  value={searchValue}
                  onChange={handleSearchInputChange}
                  onFocus={() => {
                    setShowPlaceholder(false);
                    if (window.innerWidth >= 640) setShowSuggestions(true); // 휴대폰은 누르기만 하면 팝업 없음
                  }}
                  onBlur={() => setShowPlaceholder(searchValue === '')}
                  onKeyDown={handleKeyDown}
                  placeholder="검색어를 입력하세요"
                  aria-label="검색"
                  className="flex-1 py-2 sm:py-4 px-3 sm:px-5 bg-transparent border-none outline-none text-sm sm:text-base min-w-0 max-sm:py-3.5 max-sm:px-2.5 max-sm:text-[16px] max-sm:placeholder:text-gray-400"
                  autoComplete="off"
                />
                
                {/* Right Icons */}
                <div className="flex items-center gap-1 pr-2 sm:pr-4 flex-shrink-0">
                  <button className="hidden sm:flex p-1.5 sm:p-2 hover:bg-gray-100 rounded-lg transition-colors">
                    <Keyboard className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600" />
                  </button>
                  <button 
                    onClick={handleSearch}
                    className="max-sm:hidden p-1.5 sm:p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <Search className="w-4 h-4 sm:w-6 sm:h-6 text-gray-600" />
                  </button>
                  {/* 휴대폰: AI 버튼 (검색어가 있으면 그대로 AI 에게 물어봄, 없으면 AI 창만 엶) */}
                  <button
                    onClick={() => { const q = searchValue.trim(); if (q) askAi({ label: q, prompt: q }); else openAi(); }}
                    className="sm:hidden h-10 pl-2.5 pr-3.5 rounded-full bg-[#eef3fa] active:bg-[#e2eaf6] flex items-center gap-1.5 text-[15px] font-bold text-gray-800 [-webkit-tap-highlight-color:transparent]"
                  >
                    <Sparkles className="w-[18px] h-[18px] text-[#4f7cf0]" />
                    AI
                  </button>
                </div>
              </div>

              {/* Suggestions Dropdown */}
              {showSuggestions && (searchValue.trim() || window.innerWidth >= 640) && (
                <div className="fixed inset-x-3 top-[60px] max-h-[min(46dvh,380px)] overflow-y-auto overscroll-contain bg-white rounded-2xl shadow-xl border border-gray-200 z-50 sm:absolute sm:inset-x-0 sm:top-full sm:mt-2 sm:max-h-[min(70vh,620px)] sm:shadow-2xl">
                  {/* 검색어가 있을 때 - 필터링된 결과 */}
                  {searchValue.trim() && filteredSuggestions.length > 0 && (
                    <div className="py-2">
                      <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">검색 결과</div>
                      {filteredSuggestions.map((item, index) => (
                        <button
                          key={item.keyword}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSuggestionClick(item)}
                          onMouseEnter={() => setSelectedSuggestionIndex(index)}
                          className={`w-full flex items-center px-4 py-2 sm:py-3 text-left transition-colors ${
                            selectedSuggestionIndex === index 
                              ? 'bg-green-50' 
                              : 'hover:bg-gray-50'
                          }`}
                        >
                          <span className="text-xl mr-3 flex-shrink-0">{item.icon}</span>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-gray-900">{item.keyword}</div>
                            <div className="text-xs text-gray-500">{item.category}</div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* 검색어가 있는데 결과 없을 때 */}
                  {searchValue.trim() && filteredSuggestions.length === 0 && (
                    <div className="px-4 py-8 text-center">
                      <Search className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                      <p className="text-sm text-gray-500">"{searchValue}" 에 대한 결과가 없습니다</p>
                      <p className="text-xs text-gray-400 mt-1">다른 키워드로 검색해보세요</p>
                    </div>
                  )}

                  {/* 검색어가 없을 때 - 인기 검색어 + 바로가기 */}
                  {!searchValue.trim() && (
                    <div className="py-1.5 sm:py-2">
                      {/* 인기 검색어 — 휴대폰은 작은 칩으로 줄바꿈, PC는 줄 목록 */}
                      <div className="px-3.5 sm:px-4 py-1.5 sm:py-2 text-[12.5px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5" /> 인기 검색어
                      </div>
                      <div className="flex flex-wrap gap-1.5 px-3.5 pb-1 sm:block sm:p-0">
                        {trendingKeywords.map((keyword, index) => (
                          <button
                            key={keyword}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setSearchValue(keyword);
                              setShowSuggestions(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1.5 text-left transition-colors hover:bg-gray-200 sm:w-full sm:gap-0 sm:rounded-none sm:bg-transparent sm:px-4 sm:py-2.5 sm:hover:bg-gray-50"
                          >
                            <span className={`w-[18px] h-[18px] sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-bold sm:mr-3 flex-shrink-0 ${
                              index < 3 ? 'bg-green-500 text-white' : 'bg-gray-300 text-gray-700 sm:bg-gray-200 sm:text-gray-600'
                            }`}>
                              {index + 1}
                            </span>
                            <span className="text-[14px] sm:text-sm text-gray-700 whitespace-nowrap">{keyword}</span>
                          </button>
                        ))}
                      </div>
                      
                      {/* 빠른 바로가기 */}
                      <div className="border-t border-gray-100 mt-1.5 sm:mt-2 pt-1 sm:pt-2">
                        <div className="px-3.5 sm:px-4 py-1.5 sm:py-2 text-[12.5px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> 바로가기
                        </div>
                        <div className="flex flex-wrap gap-1.5 px-3.5 pb-2 sm:gap-2 sm:px-4 sm:py-2">
                          {searchableItems.slice(0, 8).map(item => (
                            <button
                              key={item.keyword}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleSuggestionClick(item)}
                              className="rounded-full bg-gray-100 px-2.5 py-1.5 text-left text-[13.5px] sm:text-sm leading-snug whitespace-nowrap text-gray-700 transition-colors hover:bg-green-100 hover:text-green-700 sm:px-3"
                            >
                              {item.icon} {item.keyword}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Menu - Hidden on mobile */}
          <div className="hidden md:flex items-center space-x-3">
            <button
              onClick={onNStudyHubToggle}
              className={`text-sm cursor-pointer bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text transition-all duration-300 font-medium px-3 py-1.5 rounded-md ${
                isNStudyHubOpen 
                  ? 'bg-blue-100 shadow-sm text-transparent' 
                  : 'text-gray-600 hover:text-transparent hover:bg-blue-50 hover:shadow-sm'
              }`}
            >
              CSM {isNStudyHubOpen ? '▼' : '▶'}
            </button>
            {currentUser?.region && <RegionPicker region={currentUser.region} />}
          </div>

          {/* Mobile Menu */}
          <div className="max-sm:hidden md:hidden flex items-center space-x-2">
            <button
              onClick={onNStudyHubToggle}
              className={`text-xs bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text font-medium cursor-pointer ${
                isNStudyHubOpen ? 'text-transparent' : 'text-transparent'
              }`}
            >
              CSM {isNStudyHubOpen ? '▼' : '▶'}
            </button>
            {currentUser?.region && <RegionPicker region={currentUser.region} small />}
          </div>
        </div>

        {/* Service Navigation - 모바일: 5칸 2줄(위아래 칸 맞춤, 흰 바탕) / 데스크탑: 한 줄 */}
        <nav className="mt-1.5 sm:mt-4 max-sm:order-first max-sm:mt-0 max-sm:mb-2.5">
          <div className="sv-nav sv-keep max-sm:!flex max-sm:items-center max-sm:gap-1.5 grid grid-cols-[1.05fr_0.75fr_1.4fr_1.05fr_1.1fr] items-center gap-y-0.5 pb-1 text-[13px] max-[359px]:text-[11.5px] sm:flex sm:justify-start sm:gap-y-0 sm:space-x-8 sm:p-0 sm:pb-1.5 sm:text-base sm:overflow-x-auto scrollbar-hide" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            {/* 휴대폰 머리 줄: ☰ 전체 메뉴 */}
            <button onClick={() => onMobileTabSelect?.('service')} aria-label="전체 메뉴" className="sm:hidden order-1 -ml-1 p-1.5 rounded-full active:bg-black/5 [-webkit-tap-highlight-color:transparent]">
              <Menu className="w-6 h-6 text-gray-800" strokeWidth={1.8} />
            </button>
            {/* 휴대폰 머리 줄: 가운데 인사 · 오른쪽 지역 · 로그인(로그인 후엔 내정보) */}
            <span className="sm:hidden order-3 flex-1 min-w-0 truncate text-center text-[12.5px] font-semibold text-[#3d5a8a]">{seasonGreeting()}</span>
            <span className="sm:hidden order-4 flex items-center gap-1.5">
              {currentUser?.region && <RegionPicker region={currentUser.region} small />}
              {currentUser ? (
                <button onClick={() => onMobileTabSelect?.('my')} aria-label="내정보" className="w-9 h-9 rounded-full bg-white/80 border border-gray-200 flex items-center justify-center [-webkit-tap-highlight-color:transparent]">
                  <User className="w-[18px] h-[18px] text-gray-700" />
                </button>
              ) : (
                <button onClick={onLoginClick} className="h-8 px-3 rounded-full bg-white/80 border border-gray-200 text-[13px] font-semibold text-gray-800 [-webkit-tap-highlight-color:transparent]">로그인</button>
              )}
            </span>
            <button 
              onClick={() => navTab('visa', 'visa-documents', 'visa-documents-mobile')}
              className={navItem}
            >
              비자/서류
            </button>
            <button 
              onClick={() => navTab('education', 'education', 'education-mobile')}
              className={navItem}
            >
              교육
            </button>
            <button 
              onClick={() => {
                onYellowPagesSelect('엘로우페이지');
                navTab('yellow', 'yellowpages', 'yellowpages-mobile');
              }}
              className={navItem}
            >
              엘로우 페이지
            </button>
            <button 
              onClick={() => navTab('auto', 'auto', 'auto-mobile')}
              className={navItem}
            >
              자동차
            </button>
            <button 
              onClick={() => {
                onCategorySelect('중국소식');
                navTab('news', 'news', 'news-mobile');
              }}
              className={navItem}
            >
              중국소식
            </button>
            <button 
              onClick={() => navTab('market', 'used-market', 'used-market-mobile')}
              className={navItem}
            >
              중고장터
            </button>
            <button 
              onClick={() => navTab('securities', 'securities', 'securities-mobile')}
              className={navItem}
            >
              증권
            </button>
            <button 
              onClick={() => navTab('realestate', 'realestate-section', 'realestate-section')}
              className={navItem}
            >
              부동산
            </button>
            <button 
              onClick={() => onNavigate?.('chinalife')}
              className={navHighlight}
            >
              <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              게시판
            </button>
            
            {/* 학습 센터 드롭다운 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={`${navItem.replace('max-sm:hidden ', '')} max-sm:order-2 flex items-center justify-center gap-0.5 sm:gap-1 max-sm:!px-3 max-sm:!py-1 max-sm:rounded-full max-sm:bg-white/80 max-sm:border max-sm:border-violet-100 max-sm:!text-violet-700 max-sm:!font-semibold max-sm:text-[12.5px]`}>
                  <span>학습센터</span>
                  <span className="text-gray-400 text-[9px] sm:text-[10px]">▼</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 bg-white shadow-xl">
                {/* HSK/CSCA - 하위 메뉴: HSK · CSCA 사이트를 sinaview 안에서 그대로 보여 줌 */}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer hover:bg-yellow-50 focus:bg-yellow-50 data-[state=open]:bg-yellow-50 py-3 px-4 [&>svg]:size-3.5 [&>svg]:text-gray-400">
                    <div>
                      <div className="font-semibold text-gray-800">HSK/CSCA</div>
                      <div className="text-xs text-gray-500">중국어 · 중국 대학 입학 시험</div>
                    </div>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-52 bg-white shadow-xl">
                    {([
                      ['hskstudy', 'HSK', '중국어 능력 시험'],
                      ['csca', 'CSCA', '중국 대학 입학 시험'],
                    ] as const).map(([page, label, sub]) => (
                      <DropdownMenuItem key={page} onClick={() => onNavigate?.(page)} className="cursor-pointer hover:bg-yellow-50 py-3 px-4">
                        <div className="flex items-center justify-between w-full">
                          <div>
                            <div className="font-semibold text-gray-800">{label}</div>
                            <div className="text-xs text-gray-500">{sub}</div>
                          </div>
                          <span className="text-gray-400 text-xs">›</span>
                        </div>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                {/* SAT/TOEFL - 하위 메뉴: SAT · TOEFL 사이트를 sinaview 안에서 그대로 보여 줌 */}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer hover:bg-blue-50 focus:bg-blue-50 data-[state=open]:bg-blue-50 py-3 px-4 [&>svg]:size-3.5 [&>svg]:text-gray-400">
                    <div>
                      <div className="font-semibold text-gray-800">SAT/TOEFL</div>
                      <div className="text-xs text-gray-500">SAT · TOEFL 시험 준비</div>
                    </div>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-52 bg-white shadow-xl">
                    {([
                      ['sat', 'SAT', '실전 문제 · 한국어 해설'],
                      ['toefl', 'TOEFL', 'TPO · 스피킹 자료'],
                    ] as const).map(([page, label, sub]) => (
                      <DropdownMenuItem key={page} onClick={() => onNavigate?.(page)} className="cursor-pointer hover:bg-blue-50 py-3 px-4">
                        <div className="flex items-center justify-between w-full">
                          <div>
                            <div className="font-semibold text-gray-800">{label}</div>
                            <div className="text-xs text-gray-500">{sub}</div>
                          </div>
                          <span className="text-gray-400 text-xs">›</span>
                        </div>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                
                {/* AP/IB/A-Level - 작업중: 눌러도 이동하지 않고 메뉴가 그대로 열려 있음 */}
                <DropdownMenuItem 
                  onSelect={(e) => e.preventDefault()}
                  className="cursor-default hover:bg-gray-50 py-3 px-4"
                >
                  <div className="flex items-center justify-between w-full">
                    <div>
                      <div className="font-semibold text-gray-800">AP/IB/A-Level</div>
                      <div className="text-xs text-gray-500">국제 교육 과정</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">작업중</span>
                  </div>
                </DropdownMenuItem>

                {/* 특례/해외고/조기귀국 (예전 '한국학교/국제학교 자료') - sinaview 안에서 학교 자료 사이트(gounive)를 그대로 보여 줌 */}
                <DropdownMenuItem 
                  onClick={() => onNavigate?.('schools')}
                  className="cursor-pointer hover:bg-green-50 py-3 px-4"
                >
                  <div className="flex items-center justify-between w-full">
                    <div>
                      <div className="font-semibold text-gray-800">특례/해외고/조기귀국</div>
                      <div className="text-xs text-gray-500">입시상담</div>
                    </div>
                    <span className="text-gray-400 text-xs">›</span>
                  </div>
                </DropdownMenuItem>

                {/* 한국학교/국제학교 내신 - sinaview 안에서 allmyexam.com을 그대로 보여 줌 */}
                <DropdownMenuItem 
                  onClick={() => onNavigate?.('schoolgrades')}
                  className="cursor-pointer hover:bg-green-50 py-3 px-4"
                >
                  <div className="flex items-center justify-between w-full">
                    <div>
                      <div className="font-semibold text-gray-800">한국학교/국제학교 내신</div>
                      <div className="text-xs text-gray-500">내신 · AP · IB 준비</div>
                    </div>
                    <span className="text-gray-400 text-xs">›</span>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            
            {currentUserRegion && (
              <button 
                className="flex items-center px-4 py-1.5 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 whitespace-nowrap font-semibold animate-pulse"
                onClick={() => {
                  onYellowPagesSelect('엘로우페이지');
                  scrollToSection('yellowpages', 'yellowpages-mobile');
                }}
              >
                <span className="mr-1.5 text-base">📍</span>
                <span>{currentUserRegion}</span>
              </button>
            )}
          </div>
        </nav>
      </div>


    </header>
  );
}