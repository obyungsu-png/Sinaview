// 게시글 위쪽 영상·그림 칸, 아래쪽 출처 링크.
// video(빌리빌리 BV 번호)가 있으면 영상, 없으면 images를 한 장씩 넘겨 보는 그림으로 보여 줌.
import { useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import type { Post } from '../data/chinaLifePosts';

const biliEmbed = (bv: string) =>
  `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bv)}&autoplay=0&high_quality=1&danmaku=0`;

export function PostMedia({ post }: { post: Post }) {
  const [i, setI] = useState(0);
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
    <div className="mt-4">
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
