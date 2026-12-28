import { useState, useEffect } from 'react';
import { ArrowLeft, PenLine, Search, X } from 'lucide-react';
import { CITY_ROOMS, NAVER_CAFE_URL } from '../config/communityLinks';
import { Post, BOARD_CATEGORIES, CATEGORY_PAGES } from '../data/chinaLifePosts';
import { PostMedia, PostLinks, PostBody } from './PostMedia';
import { useCommunityPosts, deletePost, recordView, fetchPostDetail, toggleLike, addComment, deleteComment, PostComment, useIsAdmin, setPostPinned } from '../utils/community';
import { WritePostForm } from './WritePostForm';
import { CityRoomCard, ShareButtons } from './CommunityConnect';



// 휴대폰 목록용: 제목 앞뒤 그림 문자(🚨 📅 ✍️ 등) 빼고, 날짜는 네이버처럼 짧게 (올해 "11.12." · 지난해 "25.12.24.")
const listTitle = (t: string) => t.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
const shortDate = (d: string) => {
  const m = d.match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})/);
  if (!m) return d;
  const mmdd = `${m[2].padStart(2, '0')}.${m[3].padStart(2, '0')}.`;
  return Number(m[1]) === new Date().getFullYear() ? mmdd : `${m[1].slice(2)}.${mmdd}`;
};

interface ChinaLifeCommunityProps {
  currentUser?: { id?: string; name?: string; username?: string } | null;
  isAdmin?: boolean;
  onBack?: () => void;
  initialPostId?: number | null;
  initialCategory?: string | null;
  onNavigate?: (page: string) => void;
}

export function ChinaLifeCommunity({ currentUser, isAdmin, onBack, initialPostId, initialCategory, onNavigate }: ChinaLifeCommunityProps) {
  // 회원 글 + 예시 글. 필독(공지) 글을 위로, 나머지는 최신순
  // 운영자가 고정한 글 → 공지·말머리 글 → 최신 글 순
  const posts = [...useCommunityPosts()].sort((a, b) =>
    Number(!!b.pinned) - Number(!!a.pinned) || (a.pinRank ?? 0) - (b.pinRank ?? 0) || Number(!!b.badgeType) - Number(!!a.badgeType) || b.id - a.id);
  const adminOn = useIsAdmin();
  const [pinBusy, setPinBusy] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(() => posts.find(p => p.id === initialPostId) ?? null);
  const [isWriting, setIsWriting] = useState(false);
  // 서버가 로그인 토큰으로 확인한 회원 id (본인 글·댓글 판별용)
  const myId = currentUser?.id;
  const isLoggedIn = !!myId;
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [activeCategory, setActiveCategory] = useState(initialCategory || '전체');
  // 지역은 분류와 따로 선택 (분류 + 지역 조합)
  const [activeCityName, setActiveCityName] = useState('전체');
  const [comments, setComments] = useState<PostComment[]>([]);
  const [liked, setLiked] = useState(false);
  const [newComment, setNewComment] = useState('');
  // 글을 열면 조회수 +1, 댓글·좋아요 상태 불러오기
  useEffect(() => {
    if (!selectedPost) return;
    setComments([]);
    setLiked(false);
    recordView(selectedPost.id);
    let cancelled = false;
    fetchPostDetail(selectedPost.id)
      .then(detail => { if (!cancelled) { setComments(detail.comments); setLiked(detail.liked); } })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [selectedPost?.id]);
  // 목록에서 최신 조회수·좋아요 수를 반영한 글
  const currentPost = selectedPost && (posts.find(p => p.id === selectedPost.id) || selectedPost);


  const handlePostClick = (post: Post) => {
    setSelectedPost(post);
  };

  const handleSearch = () => {
    setSearchTerm(searchInput);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  const handleCategoryClick = (category: string) => {
    setActiveCategory(category);
    setSearchTerm('');
    setSearchInput('');
  };

  const categoryFilterMap: Record<string, (post: Post) => boolean> = {
    '전체': () => true,
    '공지사항': (p) => p.badgeType === 'notice',
    '신입 가이드': (p) => p.title.includes('가이드') || p.title.includes('1년차') || p.title.includes('꼭 알'),
    ...Object.fromEntries(BOARD_CATEGORIES.map(cat => [cat, (p: Post) => p.category === cat])),
  };
  const activeCity = CITY_ROOMS.find(room => room.name === activeCityName);
  const categoryPage = CATEGORY_PAGES[activeCategory as keyof typeof CATEGORY_PAGES];

  const filteredPosts = posts.filter(post => {
    const matchesSearch = searchTerm === '' ||
      post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (post.content || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      post.author.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = activeCategory === '전체' || 
      (categoryFilterMap[activeCategory] ? categoryFilterMap[activeCategory](post) : true);
    const matchesCity = !activeCity || post.city === activeCity.name || activeCity.keywords.some(k => post.title.includes(k));
    return matchesSearch && matchesCategory && matchesCity;
  });

  const handleAddComment = async () => {
    if (!newComment.trim() || !selectedPost) return;
    try {
      const comment = await addComment(selectedPost.id, newComment.trim());
      setComments(prev => [...prev, comment]);
      setNewComment('');
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!selectedPost || !confirm('댓글을 삭제할까요?')) return;
    try {
      await deleteComment(selectedPost.id, commentId);
      setComments(prev => prev.filter(c => c.id !== commentId));
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleLike = async () => {
    if (!selectedPost) return;
    if (!isLoggedIn) return alert('좋아요는 로그인 후 이용 가능합니다.');
    try {
      setLiked(await toggleLike(selectedPost.id));
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div className="min-h-screen" style={{ fontFamily: "'Noto Sans KR', sans-serif", backgroundColor: '#f5f6f7', color: '#333', fontSize: '13px' }}>
      <style>{`
        /* 초기화 및 공통 스타일 */
        * { box-sizing: border-box; }
        a { text-decoration: none; color: inherit; }
        ul { list-style: none; }
        button { cursor: pointer; border: none; font-family: inherit; }

        /* 상단 헤더 바 */
        .community-top-bar {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            padding: 15px 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .community-top-bar h1 {
            color: white;
            font-size: 20px;
            font-weight: 600;
            margin: 0;
        }
        .btn-home {
            display: flex;
            align-items: center;
            gap: 8px;
            background: rgba(255, 255, 255, 0.2);
            color: white;
            padding: 8px 16px;
            border-radius: 6px;
            font-size: 13px;
            font-weight: 600;
            transition: all 0.2s;
            border: 1px solid rgba(255, 255, 255, 0.3);
        }
        .btn-home:hover {
            background: rgba(255, 255, 255, 0.3);
            transform: translateY(-2px);
        }

        /* 레이아웃 컨테이너 */
        .community-wrapper {
            display: flex;
            max-width: 1280px; /* 메인 화면(max-w-7xl)과 같은 폭 */
            margin: 0 auto;
            background-color: #fff;
            min-height: calc(100vh - 60px);
            border-left: 1px solid #ddd;
            border-right: 1px solid #ddd;
        }

        /* === 모바일 최적화 === */
        @media (max-width: 768px) {
            .community-wrapper {
                flex-direction: column;
                border-left: none;
                border-right: none;
            }
            .community-sidebar {
                width: 100% !important;
                border-right: none !important;
                border-bottom: 1px solid #eee;
                padding: 10px 12px !important;
                background: #fff !important;
            }
            /* 프로필 카드: 아바타 + 텍스트 + 통계 한 줄 가로 배치 */
            .profile-card {
                display: flex;
                flex-direction: row;
                align-items: center;
                gap: 10px;
                padding: 8px 10px !important;
                margin-bottom: 0 !important;
                text-align: left !important;
                border-radius: 8px;
            }
            .profile-info {
                flex: 1;
                min-width: 0; /* 핵심: 세로 줄바꿈 방지 */
                display: flex !important;
                flex-direction: row !important;
                align-items: center !important;
                gap: 8px !important;
                margin-bottom: 0 !important;
            }
            .avatar-circle {
                width: 34px !important;
                height: 34px !important;
                font-size: 15px !important;
                flex-shrink: 0 !important;
            }
            .user-details {
                min-width: 0; /* 핵심: 텍스트 overflow 허용 */
                flex: 1;
            }
            .nickname {
                font-size: 12px !important;
                white-space: nowrap !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                display: block !important;
            }
            .role {
                font-size: 9px !important;
                padding: 1px 4px !important;
                white-space: nowrap;
            }
            .stats {
                flex-direction: row !important;
                gap: 6px !important;
                margin-top: 0 !important;
                justify-content: flex-start !important;
                font-size: 10px !important;
                flex-shrink: 0;
                white-space: nowrap;
            }
            /* 모바일에서 사이드바 메뉴는 가로 스크롤 */
            .menu-list {
                display: flex;
                gap: 6px;
                overflow-x: auto;
                padding-bottom: 4px;
                margin-top: 8px;
                -webkit-overflow-scrolling: touch;
            }
            .menu-list::-webkit-scrollbar { display: none; }
            .menu-list li {
                border-bottom: none !important;
                border-radius: 20px;
                background: #f5f5f5;
                padding: 5px 10px !important;
                font-size: 11px !important;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .menu-list li.title {
                display: none !important;
            }
            .community-content {
                padding: 12px 10px !important;
            }
            .board-header h2 {
                font-size: 14px !important;
                white-space: nowrap;
            }
            .board-header {
                padding-bottom: 8px !important;
                margin-bottom: 12px !important;
            }
            /* 게시판 테이블 모바일 최적화 */
            .board-table {
                font-size: 12px !important;
                width: 100%;
            }
            .board-table th, .board-table td {
                padding: 8px 4px !important;
                font-size: 11px !important;
            }
            .board-table .title-col {
                max-width: 160px;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .board-table .author-col {
                max-width: 70px;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            /* 모바일에서 조회/추천/날짜 숨기기 (col 너비도 함께 제거) */
            .col-views, .col-likes, .col-date {
                display: none;
            }
            .board-table col.col-check { width: 26px !important; }
            .board-table col.col-type { width: 52px !important; }
            .board-table .badge-box { white-space: nowrap; padding: 2px 5px; font-size: 10px; }
            .board-table col.col-author { width: 76px !important; }
            .board-table .title-col { max-width: none; }
            /* 모바일: 선택 체크박스는 숨기고 제목을 크게·줄 간격을 넉넉하게 (손가락으로 누르기 쉽게) */
            .board-table .col-check { display: none; }
            .board-table td { padding: 11px 4px !important; }
            .board-table td.title-col { font-size: 13.5px !important; }
            .board-footer .footer-left { display: none; }
            .board-footer { justify-content: flex-end; }
            .toolbar {
                flex-wrap: wrap;
                gap: 6px;
                font-size: 11px !important;
            }
            .btn-analyze {
                font-size: 11px !important;
                padding: 4px 10px !important;
            }
            .btn-write-blue {
                font-size: 12px !important;
                padding: 6px 12px !important;
            }
            .board-footer {
                flex-wrap: wrap;
                gap: 6px;
                font-size: 12px !important;
            }
            /* 게시판 상단 카테고리 탭 가로 스크롤 */
            .category-tabs {
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
                flex-wrap: nowrap !important;
            }
            .category-tabs::-webkit-scrollbar { display: none; }
        }

        /* === 휴대폰(767px 이하): 위 흰 바 + 밑줄 탭 + 목록 줄 (JSX의 md:hidden 부분), 글 화면 글자 크게 === */
        @media (max-width: 767px) {
            .community-top-bar, .community-sidebar { display: none !important; }
            .community-content { padding: 0 16px 24px !important; }
            .post-detail { padding-top: 16px !important; }
            .back-to-list { display: none !important; }
            .post-detail-header { padding-bottom: 14px !important; margin-bottom: 4px !important; }
            .post-title { font-size: 21px !important; margin-bottom: 10px !important; }
            .post-meta { flex-wrap: wrap; gap: 6px 10px !important; font-size: 13.5px !important; }
            .post-content { font-size: 17px !important; line-height: 1.65 !important; padding: 18px 0 !important; }
            .post-actions { gap: 10px !important; padding: 16px 0 !important; margin-bottom: 20px !important; }
            .action-btn { font-size: 15px !important; padding: 9px 14px !important; }
            .comments-section { margin-top: 20px !important; padding-top: 18px !important; }
            .comments-header { font-size: 17px !important; }
            .comment-author-name { font-size: 15px !important; }
            .comment-date { font-size: 13px !important; }
            .comment-content { font-size: 15.5px !important; line-height: 1.7 !important; }
            .comment-textarea { font-size: 16px !important; }
            .comment-submit-btn { font-size: 15px !important; }
            .comment-input-header { font-size: 15px !important; }
            .login-required { font-size: 14.5px !important; }
        }

        /* === 좌측 사이드바 === */
        .community-sidebar {
            width: 220px;
            padding: 20px 15px;
            border-right: 1px solid #ddd;
            background-color: #fafafa;
        }

        /* 프로필 영역 */
        .profile-card {
            margin-bottom: 25px;
            border: 1px solid #e0e0e0;
            border-radius: 8px;
            padding: 20px;
            text-align: center;
            background-color: #fff;
        }
        .profile-info { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
        .avatar-circle {
            width: 55px; height: 55px; 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 50%; display: flex; justify-content: center; align-items: center; 
            font-size: 26px; color: #fff; font-weight: bold;
        }
        .user-details { text-align: left; }
        .nickname { font-weight: 600; display: block; font-size: 14px; color: #333; }
        .role { font-size: 10px; color: #666; background: #f0f0f0; padding: 2px 6px; border-radius: 3px; margin-top: 4px; display: inline-block; }
        .stats { display: flex; font-size: 11px; color: #888; gap: 12px; margin-top: 12px; justify-content: center; }
        .stats i { color: #667eea; margin-right: 4px; }

        /* 메뉴 리스트 */
        .menu-list { padding: 0; margin: 0; }
        .menu-list li { 
            padding: 10px 8px; 
            border-bottom: 1px solid #f0f0f0; 
            display: flex; 
            justify-content: space-between; 
            cursor: pointer;
            font-size: 13px;
            color: #555;
            transition: all 0.2s;
        }
        .menu-list li.title { 
            font-weight: 600; 
            color: #333; 
            border-bottom: 2px solid #ddd; 
            padding-bottom: 8px; 
            margin-bottom: 5px; 
            margin-top: 20px; 
            cursor: default;
            font-size: 13px;
        }
        .menu-list li.title:first-child {
            margin-top: 0;
        }
        .menu-list li i { color: #ccc; font-size: 11px; }
        .menu-list li:hover:not(.title) { 
            background-color: #f8f9fa; 
            color: #667eea;
            padding-left: 12px;
        }

        /* === 우측 콘텐츠 === */
        .community-content { flex: 1; padding: 25px 30px; background-color: #fff; }

        /* 헤더 */
        .board-header { 
            display: flex; 
            justify-content: space-between; 
            align-items: center; 
            border-bottom: 2px solid #667eea; 
            padding-bottom: 12px; 
            margin-bottom: 20px; 
        }
        .board-header h2 { font-size: 19px; font-weight: 600; color: #333; }
        .btn-analyze { 
            background: #f8f9fa; 
            border: 1px solid #ddd; 
            padding: 6px 12px; 
            font-size: 12px; 
            border-radius: 4px;
            color: #666;
            transition: all 0.2s;
        }
        .btn-analyze:hover {
            background: #667eea;
            color: white;
            border-color: #667eea;
        }

        /* 툴바 */
        .toolbar { 
            display: flex; 
            justify-content: space-between; 
            align-items: center; 
            margin-bottom: 15px; 
            font-size: 12px; 
            color: #666;
            padding: 10px 0;
            border-bottom: 1px solid #f0f0f0;
        }
        .tool-left { display: flex; align-items: center; gap: 15px; }
        .tool-right i { margin-left: 10px; cursor: pointer; color: #999; transition: all 0.2s; }
        .tool-right i.active { color: #667eea; }
        .tool-right i:hover { color: #667eea; }
        .select-rows { 
            border: 1px solid #ddd; 
            padding: 4px 8px; 
            color: #666; 
            border-radius: 4px;
            font-size: 12px;
            background: white;
        }

        /* 게시판 테이블 */
        .board-table { width: 100%; border-collapse: collapse; font-size: 13px; table-layout: fixed; }
        .board-table th { 
            border-bottom: 1px solid #e0e0e0; 
            padding: 12px 8px; 
            color: #666; 
            font-weight: 500; 
            background-color: #fafafa;
            font-size: 12px;
        }
        .board-table td { 
            border-bottom: 1px solid #f5f5f5; 
            padding: 12px 8px; 
            color: #666; 
            text-align: center; 
            vertical-align: middle; 
        }
        
        .board-table td.title-col { 
            text-align: left; 
            padding-left: 10px; 
            color: #333; 
            cursor: pointer; 
            text-overflow: ellipsis; 
            white-space: nowrap; 
            overflow: hidden;
            transition: color 0.2s;
        }
        .board-table td.title-col:hover { 
            color: #667eea;
        }
        .board-table td.author-col { cursor: pointer; }
        .board-table tr:hover {
            background-color: #fafafa;
        }

        /* 공지/필독 스타일 */
        .badge-box {
            display: inline-block;
            padding: 4px 8px;
            font-size: 11px;
            font-weight: 600;
            color: #667eea;
            background-color: #f0f2ff;
            border: 1px solid #d0d5ff;
            border-radius: 3px;
            line-height: 1;
        }
        
        .badge-box.notice {
            color: #ff6b6b;
            background-color: #fff0f0;
            border-color: #ffd0d0;
        }

        .title-notice {
            color: #333 !important;
            font-weight: 500;
        }
        
        .comment-count {
            color: #667eea;
            font-weight: 600;
            font-size: 11px;
            margin-left: 5px;
        }

        /* 아이콘 멤버 등급 */
        .icon-member { 
            font-size: 10px; 
            color: #667eea; 
            border: 1px solid #667eea; 
            padding: 1px 4px; 
            border-radius: 3px; 
            font-weight: 600; 
            margin-left: 4px; 
        }
        .icon-staff { 
            font-size: 10px; 
            color: #764ba2; 
            border: 1px solid #764ba2; 
            padding: 1px 4px; 
            border-radius: 3px; 
            font-weight: 600; 
            margin-left: 4px; 
        }

        /* 하단 버튼 */
        .board-footer { 
            display: flex; 
            justify-content: space-between; 
            align-items: center; 
            margin-top: 20px; 
            padding-top: 20px; 
            border-top: 1px solid #f0f0f0;
        }
        .footer-left { display: flex; gap: 8px; align-items: center; font-size: 12px; }
        .footer-left button { 
            background: #f8f9fa; 
            border: 1px solid #ddd; 
            padding: 6px 12px; 
            font-size: 12px; 
            border-radius: 4px;
            color: #666;
            transition: all 0.2s;
        }
        .footer-left button:hover {
            background: #e9ecef;
        }
        .btn-write-blue { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white; 
            border: none;
            padding: 8px 16px; 
            font-weight: 600; 
            border-radius: 6px; 
            display: flex; 
            align-items: center; 
            gap: 6px;
            font-size: 13px;
            transition: all 0.3s;
            box-shadow: 0 2px 4px rgba(102, 126, 234, 0.2);
        }
        .btn-write-blue:hover {
            transform: translateY(-2px);
            box-shadow: 0 4px 8px rgba(102, 126, 234, 0.3);
        }

        input[type="checkbox"] { vertical-align: middle; cursor: pointer; }

        /* === 게시글 상세 페이지 === */
        .post-detail {
            padding: 0;
        }

        .post-detail-header {
            border-bottom: 2px solid #e0e0e0;
            padding-bottom: 20px;
            margin-bottom: 25px;
        }

        .post-title {
            font-size: 22px;
            font-weight: 600;
            color: #333;
            margin-bottom: 15px;
            line-height: 1.4;
        }

        .post-meta {
            display: flex;
            align-items: center;
            gap: 15px;
            font-size: 13px;
            color: #888;
        }

        .post-author {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .author-avatar {
            width: 36px;
            height: 36px;
            border-radius: 50%;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: 600;
            font-size: 14px;
        }

        .author-name {
            font-weight: 600;
            color: #333;
        }

        .post-stats {
            display: flex;
            gap: 10px;
            align-items: center;
        }

        .post-content {
            font-size: 15px;
            line-height: 1.8;
            color: #333;
            padding: 25px 0;
            border-bottom: 1px solid #f0f0f0;
            margin-bottom: 25px;
            white-space: pre-wrap;
        }

        .post-content a {
            color: #667eea;
            text-decoration: underline;
        }

        .post-actions {
            display: flex;
            gap: 15px;
            padding: 20px 0;
            border-bottom: 1px solid #f0f0f0;
            margin-bottom: 30px;
        }

        .action-btn {
            display: flex;
            align-items: center;
            gap: 6px;
            padding: 8px 16px;
            border: 1px solid #ddd;
            border-radius: 6px;
            background: white;
            color: #666;
            font-size: 13px;
            transition: all 0.2s;
        }

        .action-btn:hover {
            border-color: #667eea;
            color: #667eea;
        }

        .action-btn.liked {
            border-color: #ff6b6b;
            color: #ff6b6b;
            background: #fff5f5;
        }

        .back-to-list {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px 16px;
            border: 1px solid #ddd;
            border-radius: 6px;
            background: white;
            color: #666;
            font-size: 13px;
            margin-bottom: 20px;
            transition: all 0.2s;
        }

        .back-to-list:hover {
            border-color: #667eea;
            color: #667eea;
        }

        /* 댓글 섹션 */
        .comments-section {
            margin-top: 30px;
            padding-top: 25px;
            border-top: 2px solid #f0f0f0;
        }

        .comments-header {
            font-size: 16px;
            font-weight: 600;
            color: #333;
            margin-bottom: 20px;
            padding-bottom: 10px;
            border-bottom: 2px solid #667eea;
        }

        .comment-item {
            padding: 15px 0;
            border-bottom: 1px solid #f5f5f5;
        }

        .comment-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 10px;
        }

        .comment-author-info {
            display: flex;
            align-items: center;
            gap: 10px;
        }

        .comment-avatar {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: 600;
            font-size: 12px;
        }

        .comment-author-name {
            font-weight: 600;
            color: #333;
            font-size: 13px;
        }

        .comment-date {
            font-size: 12px;
            color: #999;
        }

        .comment-delete-btn {
            padding: 4px 10px;
            border: 1px solid #ff6b6b;
            border-radius: 4px;
            background: white;
            color: #ff6b6b;
            font-size: 12px;
            cursor: pointer;
            transition: all 0.2s;
        }

        .comment-delete-btn:hover {
            background: #ff6b6b;
            color: white;
        }

        .comment-content {
            font-size: 14px;
            line-height: 1.6;
            white-space: pre-line;
            color: #555;
            margin-bottom: 10px;
            padding-left: 42px;
        }

        .comment-actions {
            display: flex;
            gap: 12px;
            padding-left: 42px;
        }

        .comment-action-btn {
            display: flex;
            align-items: center;
            gap: 4px;
            font-size: 12px;
            color: #888;
            background: none;
            border: none;
            cursor: pointer;
            transition: all 0.2s;
        }

        .comment-action-btn:hover {
            color: #667eea;
        }

        .comment-input-wrapper {
            background: #fafafa;
            border-radius: 8px;
            border: 1px solid #e0e0e0;
            padding: 15px;
            margin-top: 20px;
        }

        .comment-input-header {
            font-size: 13px;
            font-weight: 600;
            color: #666;
            margin-bottom: 10px;
        }

        .comment-input-box {
            display: flex;
            gap: 10px;
        }

        .comment-textarea {
            flex: 1;
            padding: 12px;
            border: 1px solid #ddd;
            border-radius: 6px;
            font-size: 13px;
            font-family: inherit;
            resize: none;
            min-height: 80px;
        }

        .comment-textarea:focus {
            outline: none;
            border-color: #667eea;
        }

        .comment-submit-btn {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 12px 20px;
            border: none;
            border-radius: 6px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.3s;
            height: fit-content;
        }

        .comment-submit-btn:hover:not(:disabled) {
            transform: translateY(-2px);
            box-shadow: 0 4px 8px rgba(102, 126, 234, 0.3);
        }

        .comment-submit-btn:disabled {
            background: #ccc;
            cursor: not-allowed;
        }

        .login-required {
            background: #fff3cd;
            border: 1px solid #ffc107;
            color: #856404;
            padding: 12px 16px;
            border-radius: 6px;
            font-size: 13px;
            margin-top: 20px;
            text-align: center;
        }
      `}</style>

      {/* 휴대폰 위 바: ← · 게시판 · 글쓰기, 그 아래 분류 밑줄 탭 (다른 게시판 화면과 같은 모양) */}
      <div className="md:hidden sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="h-[52px] px-2 flex items-center gap-1">
          <button
            onClick={() => (isWriting ? setIsWriting(false) : selectedPost ? setSelectedPost(null) : onBack?.())}
            aria-label={selectedPost || isWriting ? '목록으로' : '홈으로'}
            className="p-2 text-gray-800"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 min-w-0 text-[19px] font-bold text-gray-900 truncate">
            {selectedPost ? '게시판' : isWriting ? '글쓰기' : '중국생활 게시판'}
          </h1>
          {!selectedPost && !isWriting && (
            <button
              onClick={() => (isLoggedIn ? (setIsWriting(true), window.scrollTo({ top: 0 })) : alert('글쓰기는 로그인 후 이용 가능합니다.'))}
              className="mr-1.5 flex items-center gap-1 px-3.5 h-9 rounded-full bg-[#03c75a] text-white text-[14.5px] font-semibold active:bg-[#02b350]"
            >
              <PenLine className="w-4 h-4" /> 글쓰기
            </button>
          )}
        </div>
        {!selectedPost && !isWriting && (
          <div className="flex gap-5 overflow-x-auto scrollbar-hide px-4" style={{ scrollbarWidth: 'none' }}>
            {['전체', '공지사항', '신입 가이드', ...BOARD_CATEGORIES].map(cat => (
              <button
                key={cat}
                onClick={() => handleCategoryClick(cat)}
                className={`shrink-0 py-2.5 text-[15.5px] whitespace-nowrap border-b-2 -mb-px ${activeCategory === cat ? 'border-gray-900 text-gray-900 font-bold' : 'border-transparent text-gray-500'}`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="community-top-bar">
        <h1>중국생활 커뮤니티</h1>
        <button className="btn-home" onClick={onBack}>
          <i className="fa-solid fa-house"></i>
          홈으로
        </button>
      </div>

      <div className="community-wrapper">
        {/* 좌측 사이드바 */}
        <aside className="community-sidebar">
          <div className="profile-card">
            <div className="profile-info">
              <div className="avatar-circle">中</div>
              <div className="user-details">
                <span className="nickname">중국생활 커뮤니티</span>
                <span className="role">공식 게시판</span>
              </div>
            </div>
            <div className="stats">
              <span><i className="fa-solid fa-users"></i> 2,850명</span>
              <span><i className="fa-solid fa-comment"></i> 5,240개</span>
            </div>
            {NAVER_CAFE_URL && (
              <a
                href={NAVER_CAFE_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  marginTop: '14px', background: 'linear-gradient(135deg, #03c75a, #00a843)',
                  color: 'white', padding: '8px 12px', borderRadius: '6px',
                  fontSize: '12px', fontWeight: '600', textDecoration: 'none', width: '100%'
                }}
              >
                N 네이버 카페 바로가기
              </a>
            )}
          </div>

          <ul className="menu-list">
            <li className="title">★ 필독 게시판</li>
            <li onClick={() => handleCategoryClick('공지사항')} style={activeCategory === '공지사항' ? {color:'#667eea', fontWeight:'600', backgroundColor:'#f0f2ff'} : {}}><i className="fa-solid fa-bullhorn"></i> 공지사항</li>
            <li onClick={() => handleCategoryClick('신입 가이드')} style={activeCategory === '신입 가이드' ? {color:'#667eea', fontWeight:'600', backgroundColor:'#f0f2ff'} : {}}><i className="fa-regular fa-file-lines"></i> 신입 가이드</li>
            
            <li className="title">게시판</li>
            {['전체', ...BOARD_CATEGORIES].map(cat => (
              <li key={cat} onClick={() => handleCategoryClick(cat)} style={activeCategory === cat ? {color:'#667eea', fontWeight:'600', backgroundColor:'#f0f2ff'} : {}}>{cat}</li>
            ))}
          </ul>
        </aside>

        {/* 우측 메인 콘텐츠 */}
        <main className="community-content">
          {isWriting && isLoggedIn ? (
            <WritePostForm
              defaultCategory={activeCategory}
              defaultCity={activeCityName}
              onCancel={() => setIsWriting(false)}
              onDone={post => { setIsWriting(false); setSelectedPost(post); }}
            />
          ) : !selectedPost ? (
            <>
<div className="hidden md:block">
              <div className="board-header">
                <h2>
                  {activeCategory === '전체' ? '중국 생활 정보 게시판' : activeCategory}
                  {activeCityName !== '전체' && <span style={{fontSize: '14px', color: '#667eea', marginLeft: '8px'}}>📍 {activeCityName}</span>}
                </h2>
                <button className="btn-analyze">통계 보기</button>
              </div>

              {/* 우리 동네 선택 */}
              <div style={{display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px'}}>
                {['전체', ...CITY_ROOMS.map(room => room.name)].map(name => (
                  <button
                    key={name}
                    onClick={() => setActiveCityName(name)}
                    style={{
                      padding: '4px 10px', borderRadius: '999px', fontSize: '12px', cursor: 'pointer',
                      border: activeCityName === name ? '1px solid #667eea' : '1px solid #ddd',
                      background: activeCityName === name ? '#667eea' : 'white',
                      color: activeCityName === name ? 'white' : '#555',
                    }}
                  >{name === '전체' ? '전체 지역' : name}</button>
                ))}
              </div>
</div>
              {/* 휴대폰: 지역 한 줄(옆으로 넘김) + 검색 */}
              <div className="md:hidden pt-3">
                <div className="-mx-4 px-4 flex gap-2 overflow-x-auto scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
                  {['전체', ...CITY_ROOMS.map(room => room.name)].map(name => (
                    <button
                      key={name}
                      onClick={() => setActiveCityName(name)}
                      className={`shrink-0 px-3.5 h-9 rounded-full text-[14.5px] whitespace-nowrap border ${activeCityName === name ? 'bg-gray-900 border-gray-900 text-white font-semibold' : 'bg-white border-gray-200 text-gray-700'}`}
                    >
                      {name === '전체' ? '전체 지역' : name}
                    </button>
                  ))}
                </div>
                <div className="mt-3 mb-3 relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400" />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={e => { setSearchInput(e.target.value); setSearchTerm(e.target.value); }}
                    placeholder="제목, 내용, 작성자 검색"
                    className="w-full h-11 pl-10 pr-10 rounded-full bg-gray-100 text-[16px] outline-none focus:ring-2 focus:ring-[#03c75a]/40"
                  />
                  {searchInput && (
                    <button onClick={() => { setSearchInput(''); setSearchTerm(''); }} aria-label="지우기" className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {activeCity && <CityRoomCard room={activeCity} />}

              {/* 분류 → 메뉴 섹션 정보로 연결 */}
              {categoryPage && onNavigate && (
                <button
                  onClick={() => onNavigate(categoryPage.page)}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 14px', marginBottom: '12px', borderRadius: '8px', cursor: 'pointer',
                    border: '1px solid #cdeee8', background: '#f0fbf9', color: '#0f766e', fontSize: '13px', fontWeight: 600,
                  }}
                >
                  <span>📋 {categoryPage.label}</span>
                  <span>→</span>
                </button>
              )}

<div className="hidden md:block">
              {/* 검색바 */}
              <div style={{
                display: 'flex', gap: '8px', marginBottom: '16px',
                padding: '12px 0', borderBottom: '1px solid #f0f0f0'
              }}>
                <div style={{position: 'relative', flex: 1}}>
                  <input
                    type="text"
                    value={searchInput}
                    onChange={e => setSearchInput(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="제목, 내용, 작성자로 검색..."
                    style={{
                      width: '100%', padding: '8px 36px 8px 12px',
                      border: '1px solid #ddd', borderRadius: '6px',
                      fontSize: '13px', outline: 'none',
                      transition: 'border-color 0.2s'
                    }}
                    onFocus={e => (e.target.style.borderColor = '#667eea')}
                    onBlur={e => (e.target.style.borderColor = '#ddd')}
                  />
                  {searchInput && (
                    <button
                      onClick={() => { setSearchInput(''); setSearchTerm(''); }}
                      style={{
                        position: 'absolute', right: '8px', top: '50%',
                        transform: 'translateY(-50%)', background: 'none',
                        border: 'none', color: '#999', cursor: 'pointer', fontSize: '14px'
                      }}
                    >×</button>
                  )}
                </div>
                <button
                  onClick={handleSearch}
                  style={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white', border: 'none', borderRadius: '6px',
                    padding: '8px 16px', fontSize: '13px', fontWeight: '600',
                    cursor: 'pointer', whiteSpace: 'nowrap'
                  }}
                >
                  <i className="fa-solid fa-magnifying-glass" style={{marginRight: '5px'}}></i>
                  검색
                </button>
              </div>

              <div className="toolbar">
                <div className="tool-left">
                  <span style={{fontSize: '12px', color: '#888'}}>
                    {searchTerm ? (
                      <>검색결과 <strong style={{color: '#667eea'}}>{filteredPosts.length}</strong>개 / 전체 <strong style={{color: '#667eea'}}>1,052</strong>개</>
                    ) : (
                      <>전체 <strong style={{color: '#667eea'}}>1,052</strong>개</>
                    )}
                  </span>
                  <span><input type="checkbox" /> 공지 제외</span>
                </div>
                <div className="tool-right">
                  <i className="fa-solid fa-list active"></i>
                  <i className="fa-solid fa-table-cells-large"></i>
                  <select className="select-rows">
                    <option>15개씩</option>
                    <option>30개씩</option>
                    <option>50개씩</option>
                  </select>
                </div>
              </div>

              <table className="board-table">
                <colgroup>
                  <col className="col-check" style={{width: '30px'}} />
                  <col className="col-type" style={{width: '70px'}} />
                  <col style={{width: 'auto'}} />
                  <col className="col-author" style={{width: '100px'}} />
                  <col className="col-date" style={{width: '90px'}} />
                  <col className="col-views" style={{width: '60px'}} />
                  <col className="col-likes" style={{width: '50px'}} />
                </colgroup>
                <thead>
                  <tr>
                    <th className="col-check"><input type="checkbox" /></th>
                    <th>구분</th>
                    <th>제목</th>
                    <th>작성자</th>
                    <th className="col-date">작성일</th>
                    <th className="col-views">조회</th>
                    <th className="col-likes">추천</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPosts.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{textAlign: 'center', padding: '40px', color: '#aaa', fontSize: '14px'}}>
                        <i className="fa-solid fa-magnifying-glass" style={{fontSize: '24px', marginBottom: '10px', display: 'block'}}></i>
                        {searchTerm ? `"${searchTerm}"에 해당하는 게시글이 없습니다.` : '게시글이 없습니다.'}
                      </td>
                    </tr>
                  ) : filteredPosts.map((post) => (
                    <tr key={post.id} style={post.badgeType === 'important' ? {backgroundColor: '#fafafa'} : {}}>
                      <td className="col-check"><input type="checkbox" /></td>
                      <td>
                        {post.badge ? (
                          <span className={`badge-box ${post.badgeType === 'important' ? 'notice' : ''}`}>
                            {post.badge}
                          </span>
                        ) : post.authorKey ? (
                          // 회원 글은 번호가 길어서 분류 이름을 표시
                          <span style={{fontSize: '11px', color: '#888', whiteSpace: 'nowrap'}}>{post.category}</span>
                        ) : (
                          post.id
                        )}
                      </td>
                      <td className="title-col" onClick={() => handlePostClick(post)}>
                        {post.isAi && <span style={{fontSize: '10px', color: '#0f766e', background: '#f0fbf9', border: '1px solid #cdeee8', borderRadius: '4px', padding: '0 4px', marginRight: '4px'}}>AI</span>}
                        {post.title} {post.comments > 0 && <span className="comment-count">[{post.comments}]</span>}
                      </td>
                      <td className="author-col">
                        {post.author} 
                        {post.authorBadge && (
                          <span className={post.authorBadge === 'S' ? 'icon-staff' : 'icon-member'}>
                            {post.authorBadge}
                          </span>
                        )}
                      </td>
                      <td className="col-date">{post.date}</td>
                      <td className="col-views">{post.views.toLocaleString()}</td>
                      <td className="col-likes">{post.likes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="board-footer">
                <div className="footer-left">
                  <input type="checkbox" /> 전체선택
                  <button style={{marginLeft:'10px'}}>선택삭제</button>
                </div>
                {isLoggedIn ? (
                  <button className="btn-write-blue" onClick={() => { setIsWriting(true); window.scrollTo({ top: 0 }); }}><i className="fa-solid fa-pen"></i> 글쓰기</button>
                ) : (
                  <button
                    className="btn-write-blue"
                    style={{opacity: 0.5, cursor: 'not-allowed', background: '#aaa'}}
                    title="로그인 후 이용 가능합니다"
                    onClick={() => alert('글쓰기는 로그인 후 이용 가능합니다.')}
                  >
                    <i className="fa-solid fa-lock" style={{marginRight:'5px'}}></i> 글쓰기
                  </button>
                )}
              </div>
</div>
              {/* 휴대폰 목록 (네이버식): 필독·공지는 한 줄씩 위에 모으고, 일반 글은 제목 한 줄 + 아랫줄 분류 · 작성자 · 날짜 · 조회 */}
              <div className="md:hidden">
                <p className="pb-2 text-[13.5px] text-gray-500">
                  {activeCategory === '전체' ? '전체 글' : activeCategory}
                  {activeCityName !== '전체' && ` · ${activeCityName}`}
                  {searchTerm && ` · "${searchTerm}" 검색`} · {filteredPosts.length}개
                </p>
                {filteredPosts.length === 0 ? (
                  <p className="py-16 text-center text-[15px] text-gray-500">
                    {searchTerm ? `"${searchTerm}"에 해당하는 글이 없어요.` : '아직 글이 없어요.'}
                  </p>
                ) : (
                  <div className="border-t border-gray-200">
                    {filteredPosts.map(post =>
                      post.badge ? (
                        <button
                          key={post.id}
                          onClick={() => { handlePostClick(post); window.scrollTo({ top: 0 }); }}
                          className="w-full flex items-center gap-2 py-3 border-b border-gray-200 text-left active:bg-gray-50"
                        >
                          <span className={`shrink-0 text-[13.5px] font-bold ${post.badgeType === 'important' ? 'text-[#e8452f]' : 'text-[#03a94d]'}`}>{post.badge}</span>
                          <span className="min-w-0 truncate text-[16px] text-gray-900">{listTitle(post.title)}</span>
                          {post.comments > 0 && <span className="shrink-0 text-[14px] text-[#e8452f]">[{post.comments}]</span>}
                        </button>
                      ) : (
                        <button
                          key={post.id}
                          onClick={() => { handlePostClick(post); window.scrollTo({ top: 0 }); }}
                          className="w-full text-left py-3 border-b border-gray-200 active:bg-gray-50"
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            {post.isAi && <span className="shrink-0 mr-0.5 px-1 rounded border border-gray-300 text-[11.5px] leading-[16px] text-gray-500">AI</span>}
                            <span className="min-w-0 truncate text-[16px] text-gray-900">{listTitle(post.title)}</span>
                            {post.comments > 0 && <span className="shrink-0 text-[14px] text-[#e8452f]">[{post.comments}]</span>}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[13px] text-gray-500 min-w-0">
                            <span className="shrink-0 text-[#03a94d]">{post.category}</span>
                            <span className="shrink-0 text-gray-300">·</span>
                            <span className="truncate">{post.author}</span>
                            <span className="shrink-0 text-gray-300">·</span>
                            <span className="shrink-0">{shortDate(post.date)}</span>
                            <span className="shrink-0 text-gray-300">·</span>
                            <span className="shrink-0">조회 {post.views.toLocaleString()}</span>
                          </div>
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* 게시글 상세 페이지 */
            <div className="post-detail">
              <button className="back-to-list" onClick={() => setSelectedPost(null)}>
                <i className="fa-solid fa-chevron-left"></i>
                목록으로
              </button>

              <div className="post-detail-header">
                <h1 className="post-title">{selectedPost.title}</h1>
                <div className="post-meta">
                  <div className="post-author">
                    <div className="author-avatar">
                      {selectedPost.author[0]}
                    </div>
                    <span className="author-name">
                      {selectedPost.author}
                      {selectedPost.authorBadge && (
                        <span className={selectedPost.authorBadge === 'S' ? 'icon-staff' : 'icon-member'} style={{marginLeft: '6px'}}>
                          {selectedPost.authorBadge}
                        </span>
                      )}
                    </span>
                  </div>
                  <span>•</span>
                  <span>{selectedPost.date}</span>
                  <span>•</span>
                  <div className="post-stats">
                    <span><i className="fa-regular fa-eye"></i> 조회 {(currentPost?.views ?? selectedPost.views).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <PostMedia key={selectedPost.id} post={selectedPost} />
              <div className="post-content">
                <PostBody post={selectedPost} />
              </div>
              <PostLinks post={selectedPost} />

              <div className="post-actions">
                <button
                  className="action-btn"
                  onClick={handleLike}
                  style={liked ? { color: '#e53e3e', borderColor: '#fbb6b6', background: '#fff5f5' } : undefined}
                >
                  {liked ? '❤️' : '🤍'} 좋아요 {currentPost?.likes ?? selectedPost.likes}
                </button>
                <button className="action-btn">
                  <i className="fa-regular fa-bookmark"></i>
                  북마크
                </button>
                {adminOn && (
                  <button
                    className="action-btn"
                    disabled={pinBusy}
                    style={currentPost?.pinned ? { color: '#e8452f', borderColor: '#f5c2bb', background: '#fff6f4' } : undefined}
                    onClick={async () => {
                      setPinBusy(true);
                      try {
                        await setPostPinned(selectedPost.id, !currentPost?.pinned);
                      } catch (e: any) {
                        alert(e.message);
                      } finally {
                        setPinBusy(false);
                      }
                    }}
                  >
                    📌 {currentPost?.pinned ? '고정 풀기' : '맨 위에 고정'}
                  </button>
                )}
                {isLoggedIn && selectedPost.authorKey === myId && (
                  <button
                    className="action-btn"
                    style={{ marginLeft: 'auto', color: '#e53e3e' }}
                    onClick={async () => {
                      if (!confirm('이 글을 삭제할까요?')) return;
                      try {
                        await deletePost(selectedPost.id);
                        setSelectedPost(null);
                      } catch (e: any) {
                        alert(e.message);
                      }
                    }}
                  >
                    삭제
                  </button>
                )}
              </div>

              <ShareButtons title={selectedPost.title} />

              {/* 댓글 섹션 */}
              <div className="comments-section">
                <div className="comments-header">
                  댓글 {comments.length}개
                </div>

                {comments.map((comment) => (
                  <div key={comment.id} className="comment-item">
                    <div className="comment-header">
                      <div className="comment-author-info">
                        <div className="comment-avatar">
                          {comment.author?.[0] || '?'}
                        </div>
                        <div>
                          <div className="comment-author-name">
                            {comment.author || 'Unknown'}
                            {comment.isAi && <span style={{fontSize: '10px', color: '#0f766e', background: '#f0fbf9', border: '1px solid #cdeee8', borderRadius: '4px', padding: '0 4px', marginLeft: '4px'}}>AI</span>}
                          </div>
                          <div className="comment-date">{comment.date}</div>
                        </div>
                      </div>
                      {isLoggedIn && comment.authorKey === myId && (
                        <button 
                          className="comment-delete-btn"
                          onClick={() => handleDeleteComment(comment.id)}
                        >
                          삭제
                        </button>
                      )}
                    </div>
                    <div className="comment-content">{comment.content}</div>
                  </div>
                ))}

                {isLoggedIn ? (
                  <div className="comment-input-wrapper">
                    <div className="comment-input-header">댓글 작성</div>
                    <div className="comment-input-box">
                      <textarea
                        className="comment-textarea"
                        placeholder="댓글을 입력하세요..."
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                      />
                      <button
                        className="comment-submit-btn"
                        onClick={handleAddComment}
                        disabled={!newComment.trim()}
                      >
                        등록
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="login-required">
                    ⚠️ 댓글을 작성하려면 로그인이 필요합니다.
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}