// 게시글 위쪽 영상·그림 칸, 아래쪽 출처 링크.
// video(빌리빌리 BV 번호)가 있으면 영상, 없으면 images를 한 장씩 넘겨 보는 그림으로 보여 줌.
// 넘기기는 사진 안에서: 양옆 둥근 화살표(컴퓨터는 마우스 올리면), 위쪽 진행 막대, 휴대폰은 손가락으로 밀기
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Music, Pause, Play } from 'lucide-react';
import { BGM, StorySlides, useBgm } from './StorySlides';
import type { Post } from '../data/chinaLifePosts';

const biliEmbed = (bv: string) =>
  `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bv)}&autoplay=0&high_quality=1&danmaku=0`;

const AUTO_MS = 4500; // 그림 자동 넘김 간격

export function PostMedia({ post }: { post: Post }) {
  const [i, setI] = useState(0);
  const [hover, setHold] = useState(false); // 마우스를 올려 두거나 손가락으로 끄는 동안 멈춤
  const [paused, setPaused] = useState(false); // 왼쪽 아래 멈춤 버튼
  const hold = hover || paused;
  const [dx, setDx] = useState(0); // 밀고 있는 거리
  const drag = useRef<{ x: number; y: number; dx: number; on: boolean } | null>(null);
  const [run, setRun] = useState(0); // 멈췄다 다시 갈 때 막대도 처음부터 (타이머와 맞춤)
  useEffect(() => {
    if (!hold) setRun((r) => r + 1);
  }, [hold]);
  const count = post.video ? 0 : post.images?.length ?? 0;
  // 사진이 여러 장이면 음악을 따로 안 정해도 기본 음악 (사진 한 장은 음악 없이 그대로)
  // 위에 광고 슬라이드가 있으면 슬라이드가 음악을 맡음 (두 곡이 겹치지 않게)
  const musicSrc = post.story?.length ? '' : post.music ?? (count > 1 ? BGM : '');
  const music = useBgm(musicSrc, post.musicAuto ?? true); // 음악 있는 글은 열자마자 켜짐
  useEffect(() => {
    if (count < 2 || hold) return;
    // 손으로 넘기면 i 가 바뀌어 타이머가 처음부터 다시 시작됨
    const id = window.setTimeout(() => setI((n) => (n + 1) % count), AUTO_MS);
    return () => window.clearTimeout(id);
  }, [i, count, hold]);
  if (post.story?.length) return <StorySlides slides={post.story} music={post.music} autoplay={post.musicAuto ?? true} />; // 광고처럼 넘어가는 사진 설명 + 음악
  if (post.video) {
    return (
      <div className="mt-4 aspect-video w-full overflow-hidden rounded-xl bg-black">
        <iframe
          src={biliEmbed(post.video)}
          title={post.title}
          className="h-full w-full"
          allow="fullscreen; encrypted-media"
          allowFullScreen
          scrolling="no"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }
  const imgs = post.images ?? [];
  if (!imgs.length) return null;
  const go = (d: number) => setI((n) => (n + d + imgs.length) % imgs.length);
  const many = imgs.length > 1;
  // 손가락으로 옆으로 밀어 넘기기 (끌리는 만큼 따라 움직임)
  const onDown = (e: React.PointerEvent) => {
    if (!many || e.pointerType === 'mouse') return;
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, on: true };
    setHold(true);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d?.on) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > Math.abs(e.clientY - d.y)) {
      d.dx = dx;
      setDx(dx);
    }
  };
  const onUp = () => {
    const d = drag.current;
    if (!d?.on) return;
    d.on = false;
    if (Math.abs(d.dx) > 50) go(d.dx < 0 ? 1 : -1);
    setDx(0);
    setHold(false);
  };
  const arrow =
    'absolute top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/85 backdrop-blur shadow-md hidden sm:flex items-center justify-center text-gray-800 transition opacity-0 group-hover:opacity-100 hover:bg-white'; // 휴대폰은 손가락으로 밀기
  return (
    <div className="group relative mt-4 select-none" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <div
        className="relative aspect-video w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-50 touch-pan-y"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div
          className={`flex h-full ${dx ? '' : 'transition-transform duration-500 ease-out'}`}
          style={{ transform: `translateX(calc(${-i * 100}% + ${dx}px))` }}
        >
          {imgs.map((src, n) => (
            <img key={src} src={src} alt={`${post.title} ${n + 1}/${imgs.length}`} draggable={false} loading={n ? 'lazy' : 'eager'} className="h-full w-full shrink-0 object-cover" />
          ))}
        </div>
        {many && (
          <>
            {/* 위쪽 진행 막대: 지금 사진 칸이 차오르면 다음 사진으로 (누르면 그 사진으로) */}
            <style>{`@keyframes pm-bar{from{width:0}to{width:100%}}`}</style>
            <div className="absolute top-3 left-3 right-3 flex gap-1">
              {imgs.map((_, n) => (
                <button key={n} onClick={() => setI(n)} aria-label={`${n + 1}번째`} className="flex-1 py-1 -my-1">
                  <span className="block h-[3px] rounded-full bg-white/45 overflow-hidden shadow-[0_0_2px_rgba(0,0,0,0.35)]">
                    <span
                      key={n === i ? `on-${i}-${run}` : n}
                      className="block h-full bg-white"
                      style={n < i ? { width: '100%' } : n === i ? { animation: `pm-bar ${AUTO_MS}ms linear forwards ${hold ? 'paused' : 'running'}` } : { width: 0 }}
                    />
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {many && (
        <>
          <button onClick={() => go(-1)} aria-label="이전" className={`${arrow} left-2.5`}>
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button onClick={() => go(1)} aria-label="다음" className={`${arrow} right-2.5`}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}
      {many && (
        // 왼쪽 아래: 멈춤/재생 + 몇 번째 사진 (비자 슬라이드와 같은 모양)
        <div className="absolute left-3 bottom-3 z-10 flex items-center gap-2">
          <button
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? '다시 넘기기' : '멈추기'}
            className="w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <span className="rounded-full bg-black/35 px-2 py-0.5 text-[12px] text-white">{i + 1}/{imgs.length}</span>
        </div>
      )}
      {musicSrc && (
        // 비자 슬라이드와 같은 모양·같은 자리 (오른쪽 아래)
        <button
          onClick={music.toggle}
          data-sv-bgm
          className={`absolute right-3 bottom-3 z-10 h-8 px-3 rounded-full flex items-center gap-1.5 text-[12.5px] font-medium ${music.on ? 'bg-white text-gray-900' : 'bg-black/35 text-white'}`}
        >
          <Music className="w-3.5 h-3.5" />
          {music.on ? '음악 끄기' : '음악 켜기'}
        </button>
      )}
    </div>
  );
}

export function PostLinks({ post }: { post: Post }) {
  if (!post.links?.length) return null;
  return (
    <div className="mb-2 rounded-xl bg-gray-50 px-4 py-3">
      <p className="mb-1.5 text-[13px] font-semibold text-gray-500">출처</p>
      <ul className="space-y-1">
        {post.links.map((l) => (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[14px] text-[#2a8bc9] hover:underline">
              {l.label} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 강조 표시: **굵게**, ==형광펜(굵게 + 노란 배경)== */
export function Marked({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|==[\s\S]+?==)/).map((s, i) =>
        s.startsWith('**') && s.endsWith('**') ? (
          <strong key={i} style={{ fontWeight: 700, color: '#111' }}>{s.slice(2, -2)}</strong>
        ) : s.startsWith('==') && s.endsWith('==') ? (
          <mark key={i} style={{ background: '#fff3b0', color: '#111', fontWeight: 700, padding: '0 2px', borderRadius: 3 }}>{s.slice(2, -2)}</mark>
        ) : (
          s
        ),
      )}
    </>
  );
}

/** 글 본문: 줄바꿈 그대로, 본문 안의 [표1]·[표2] 줄은 post.tables 의 표로 바꿔 보여 줌 */
export function PostBody({ post }: { post: Post }) {
  const parts = (post.content || '').split(/^\[표(\d+)\]$/m);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return part.trim() ? <div key={i} style={{ whiteSpace: 'pre-line' }}><Marked text={part.replace(/^\n+|\n+$/g, '')} /></div> : null;
        const table = post.tables?.[Number(part) - 1];
        if (!table) return null;
        return (
          <div key={i} style={{ margin: '10px 0 14px' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: table.head.length > 3 ? 560 : undefined, borderCollapse: 'collapse', fontSize: 14, lineHeight: 1.45 }}>
                <thead>
                  <tr>
                    {table.head.map((h, n) => (
                      <th key={n} style={{ textAlign: 'left', padding: '8px 10px', background: '#f3f6fa', borderBottom: '2px solid #1f2937', fontWeight: 700, whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((r, n) => (
                    <tr key={n}>
                      {r.map((c, m) => (
                        <td key={m} style={{ padding: '8px 10px', borderBottom: '1px solid #e5e7eb', verticalAlign: 'top', fontWeight: m === 0 ? 600 : 400, whiteSpace: /\d{3,4}-\d{4}/.test(c) ? 'pre' : m === 0 && c.length <= 6 ? 'nowrap' : undefined }}><Marked text={c} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {table.note && <div style={{ marginTop: 4, fontSize: 12, color: '#9ca3af' }}>{table.note}</div>}
          </div>
        );
      })}
    </>
  );
}
