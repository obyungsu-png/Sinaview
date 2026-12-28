import { useState } from 'react';
import { Pin, PinOff } from 'lucide-react';
import { setPostPinned, useCommunityPosts } from '../utils/community';

// CSM > AI 콘텐츠 관리 > 게시판 고정: 고른 글을 게시판 목록과 홈 '인기글' 맨 위에 고정
export function BoardPinManager() {
  const posts = useCommunityPosts();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState('');

  const pinned = posts.filter((p) => p.pinned).sort((a, b) => (a.pinRank ?? 0) - (b.pinRank ?? 0));
  const q = query.trim();
  const others = posts
    .filter((p) => !p.pinned && (!q || p.title.includes(q) || (p.city || '').includes(q)))
    .sort((a, b) => b.id - a.id)
    .slice(0, q ? 50 : 15);

  const toggle = async (id: number, on: boolean) => {
    setBusy(id);
    setError('');
    try {
      await setPostPinned(id, on);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const row = (p: (typeof posts)[number]) => (
    <li key={p.id} className="flex items-center gap-3 p-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          {p.pinned && <span className="shrink-0 text-xs px-1.5 py-0.5 rounded bg-red-50 text-red-600">📌 고정</span>}
          <span className="shrink-0 text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{p.category}</span>
          <span className="truncate text-sm font-medium">{p.title}</span>
        </div>
        <p className="mt-0.5 text-[11px] text-gray-400">
          {p.author} · {p.date}{p.city ? ` · ${p.city}` : ''} · 추천 {p.likes} · 조회 {p.views.toLocaleString()}
        </p>
      </div>
      <button
        disabled={busy !== null}
        onClick={() => toggle(p.id, !p.pinned)}
        className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-md text-sm disabled:opacity-50 ${
          p.pinned ? 'border border-red-200 text-red-600 hover:bg-red-50' : 'bg-gray-900 text-white hover:bg-gray-700'
        }`}
      >
        {p.pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
        {busy === p.id ? '…' : p.pinned ? '고정 풀기' : '맨 위에 고정'}
      </button>
    </li>
  );

  return (
    <div className="bg-white rounded-lg border">
      <div className="flex flex-wrap items-center gap-2 p-3 border-b">
        <h3 className="font-semibold">게시판 글 고정</h3>
        <span className="text-xs text-gray-500">고정한 글은 게시판 목록과 홈 '인기글' 맨 위에 나와요 (최대 10개, 최근 고정한 글이 위).</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="제목·지역 검색"
          className="ml-auto border rounded-md px-3 py-1.5 text-sm w-full sm:w-56"
        />
      </div>
      {error && <p className="px-3 pt-2 text-sm text-red-600">{error}</p>}
      <ul className="divide-y">
        {pinned.map(row)}
        {pinned.length > 0 && <li className="px-3 py-1.5 bg-gray-50 text-xs text-gray-500">{q ? '검색 결과' : '최근 글'}</li>}
        {others.map(row)}
        {!pinned.length && !others.length && <li className="p-6 text-center text-sm text-gray-400">글이 없습니다.</li>}
      </ul>
    </div>
  );
}
