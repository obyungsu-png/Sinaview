import { useEffect, useState } from 'react';
import { serverUrl } from './supabase/client';
import { getAccessToken } from './auth';
import { CHINA_LIFE_POSTS, Post, BoardCategory } from '../data/chinaLifePosts';

/*
 * 커뮤니티 글 저장소
 * - 회원 글·댓글·좋아요·조회수: 서버(Supabase KV)
 * - 예시 글: src/data/chinaLifePosts.ts (조회수·좋아요는 예시 값 + 실제 값)
 * 게시판·인기글·회원 이야기가 모두 이 목록을 함께 사용한다.
 */
type Stats = { views: number; likes: number; comments: number };
export interface PostComment { id: number; author: string; authorKey: string; content: string; date: string; isAi?: boolean }

let userPosts: Post[] = [];
let stats: Record<number, Stats> = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());

async function request(path: string, init: RequestInit = {}) {
  const res = await fetch(`${serverUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getAccessToken()}`, ...init.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || `서버 오류 (${res.status})`);
  return data;
}

function setStats(postId: number, s?: Stats) {
  if (!s) return;
  stats = { ...stats, [postId]: s };
  notify();
}

// 운영자가 맨 위에 고정한 글 id (최근 고정이 앞)
let pinnedIds: number[] = [];

function loadUserPosts() {
  if (!loading) {
    loading = request('/community/posts')
      .then(data => { userPosts = (data.posts || []).filter((p: Post) => !isDailyQuestion(p)); stats = data.stats || {}; pinnedIds = Array.isArray(data.pinned) ? data.pinned : []; notify(); })
      .catch(err => console.warn('커뮤니티 글 불러오기 실패 (예시 글만 표시):', err.message));
  }
  return loading;
}

/** AI가 올리던 "오늘의 질문" 글 — 그만 올리기로 해서 목록에서 뺌 */
const isDailyQuestion = (p: Post) => !!p.isAi && String(p.title).startsWith('[오늘의 질문]');

/** 회원 글 + 예시 글 (회원 글이 먼저), 조회수·좋아요·댓글 수 반영 */
export function useCommunityPosts(): Post[] {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force(n => n + 1);
    listeners.add(fn);
    loadUserPosts();
    return () => { listeners.delete(fn); };
  }, []);
  // 조회·추천은 서버에 실제로 쌓인 숫자만 (미리 넣어 둔 글의 예시 숫자는 쓰지 않음)
  return [...userPosts.map(p => ({ ...p, seed: false })), ...CHINA_LIFE_POSTS.map(p => ({ ...p, seed: true }))].map(({ seed, ...p }) => {
    const s = stats[p.id];
    const pinRank = pinnedIds.indexOf(p.id);
    return {
      ...p,
      // 고정한 글: 게시판·인기글 맨 위, 말머리 없으면 '고정'
      ...(pinRank >= 0 ? { pinned: true, pinRank, badge: p.badge || '고정', badgeType: p.badgeType || ('important' as const) } : { pinned: false, pinRank: -1 }),
      views: (seed ? 0 : p.views) + (s?.views || 0),
      likes: (seed ? 0 : p.likes) + (s?.likes || 0),
      comments: s?.comments || 0,
    };
  });
}

export async function createPost(input: { title: string; content: string; category: BoardCategory; city?: string }): Promise<Post> {
  const { post } = await request('/community/posts', { method: 'POST', body: JSON.stringify(input) });
  userPosts = [post, ...userPosts];
  notify();
  return post;
}

export async function deletePost(id: number) {
  await request(`/community/posts/${id}`, { method: 'DELETE' });
  userPosts = userPosts.filter(p => p.id !== id);
  notify();
}

/** 조회수 +1 (같은 브라우저 세션에서는 글마다 한 번만) */
export function recordView(postId: number) {
  const key = `viewed:${postId}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch { /* 저장소를 못 쓰면 그냥 센다 */ }
  request(`/community/posts/${postId}/view`, { method: 'POST' })
    .then(data => setStats(postId, data.stats))
    .catch(() => {});
}

export async function fetchPostDetail(postId: number): Promise<{ comments: PostComment[]; liked: boolean }> {
  const data = await request(`/community/posts/${postId}/detail`);
  return { comments: data.comments || [], liked: !!data.liked };
}

export async function toggleLike(postId: number): Promise<boolean> {
  const data = await request(`/community/posts/${postId}/like`, { method: 'POST' });
  setStats(postId, data.stats);
  return data.liked;
}

export async function addComment(postId: number, content: string): Promise<PostComment> {
  const data = await request(`/community/posts/${postId}/comments`, { method: 'POST', body: JSON.stringify({ content }) });
  setStats(postId, data.stats);
  return data.comment;
}

export async function deleteComment(postId: number, commentId: number) {
  const data = await request(`/community/posts/${postId}/comments/${commentId}`, { method: 'DELETE' });
  setStats(postId, data.stats);
}

// ───────── 게시판 글(비자/서류·교육·자동차·중국소식) 조회·추천 ─────────
export interface BoardStats { views: number; likes: number; liked: boolean; comments: number }
const boardPath = (board: string, id: string) => `/board/${board}/${encodeURIComponent(id)}`;

export async function fetchBoardStats(board: string, id: string): Promise<BoardStats | null> {
  try {
    return (await request(`${boardPath(board, id)}/stats`)).stats;
  } catch {
    return null;
  }
}
/** 조회수 +1 (같은 브라우저 세션에서는 글마다 한 번만) */
export function recordBoardView(board: string, id: string) {
  const key = `viewed:board:${board}:${id}`;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch { /* 저장소를 못 쓰면 그냥 센다 */ }
  request(`${boardPath(board, id)}/view`, { method: 'POST' }).catch(() => {});
  return true;
}
export async function toggleBoardLike(board: string, id: string): Promise<BoardStats> {
  return (await request(`${boardPath(board, id)}/like`, { method: 'POST' })).stats;
}

// ───────── 운영자: 글 상단 고정 ─────────
// 운영자 비밀번호는 CSM > AI 콘텐츠 관리에서 들어갈 때 이 탭에만 저장됨 (서버가 매번 확인)
const ADMIN_KEY = 'sinaview-admin-password';
export const ADMIN_EVENT = 'sv-admin-change';
const adminPassword = () => {
  try { return sessionStorage.getItem(ADMIN_KEY) || ''; } catch { return ''; }
};
/** 운영자로 들어와 있는지 (고정 버튼 보이기용 — 실제 확인은 서버) */
export function useIsAdmin() {
  const [on, setOn] = useState(() => !!adminPassword());
  useEffect(() => {
    const fn = () => setOn(!!adminPassword());
    window.addEventListener(ADMIN_EVENT, fn);
    return () => window.removeEventListener(ADMIN_EVENT, fn);
  }, []);
  return on;
}
export async function setPostPinned(postId: number, pinned: boolean) {
  const pw = adminPassword();
  if (!pw) throw new Error('운영자 로그인이 필요해요. CSM > AI 콘텐츠 관리에서 운영자 비밀번호로 들어가 주세요.');
  try {
    const data = await request(`/admin/community/pin/${postId}`, { method: 'PUT', body: JSON.stringify({ pinned }), headers: { 'x-admin-password': pw } });
    pinnedIds = data.pinned || [];
    notify();
  } catch (e: any) {
    if (/\(404\)/.test(e?.message || '')) throw new Error('서버가 아직 새 버전이 아니에요. Supabase 배포가 되면 고정할 수 있어요.');
    throw e;
  }
}
