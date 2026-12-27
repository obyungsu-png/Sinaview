// 게시글 위쪽 영상·그림 칸, 아래쪽 출처 링크.
// video(빌리빌리 BV 번호)가 있으면 영상, 없으면 images를 한 장씩 넘겨 보는 그림으로 보여 줌.
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import type { Post } from '../data/chinaLifePosts';

const biliEmbed = (bv: string) =>
  `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bv)}&autoplay=0&high_quality=1&danmaku=0`;

const AUTO_MS = 4500; // 그림 자동 넘김 간격

export function PostMedia({ post }: { post: Post }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false); // 마우스를 올려 두면 멈춤
  const count = post.video ? 0 : post.images?.length ?? 0;
  useEffect(() => {
    if (count < 2 || hold) return;
    // 손으로 넘기면 i 가 바뀌어 타이머가 처음부터 다시 시작됨
    const id = window.setTimeout(() => setI((n) => (n + 1) % count), AUTO_MS);
    return () => window.clearTimeout(id);
  }, [i, count, hold]);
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
  return (
    <div className="mt-4" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
        <img src={imgs[i]} alt={`${post.title} ${i + 1}/${imgs.length}`} className="h-full w-full object-cover" />
      </div>
      {imgs.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3">
          <button onClick={() => go(-1)} aria-label="이전" className="rounded-full p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex gap-1.5">
            {imgs.map((_, n) => (
              <button key={n} onClick={() => setI(n)} aria-label={`${n + 1}번째`} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-5 bg-gray-800' : 'w-1.5 bg-gray-300'}`} />
            ))}
          </div>
          <span className="w-9 text-center text-[13px] tabular-nums text-gray-500">{i + 1}/{imgs.length}</span>
          <button onClick={() => go(1)} aria-label="다음" className="rounded-full p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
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
