// 다른 사이트(학교 자료·HSK 등)를 sinaview 안에서 화면 전체로 그대로 보여 줌 (복사가 아니라 창으로 연결: 내용은 그 사이트 서버에서 옴).
// 주소창에는 sinaview 주소만 보이고, 맨 위 얇은 줄의 'sinaview' 버튼으로 메인 화면으로 돌아감 (사이트 화면과 겹치지 않음).
import { useEffect, useState } from 'react';
import { Home } from 'lucide-react';

// 새 주소가 열리는지 확인 (연결 전이면 주소를 못 찾아 실패) — 한 번 확인한 결과는 이 탭에서 기억
const reachable: Record<string, boolean> = {};
async function canReach(url: string) {
  const origin = new URL(url).origin;
  if (origin in reachable) return reachable[origin];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    await fetch(origin + '/', { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
    return (reachable[origin] = true);
  } catch {
    return (reachable[origin] = false);
  } finally {
    clearTimeout(timer);
  }
}

export function EmbedSitePage({ url, fallback, title, onBack }: { url: string; fallback?: string; title: string; onBack: () => void }) {
  const [loaded, setLoaded] = useState(false);
  // fallback 이 있으면 새 주소가 열리는지 먼저 보고, 안 되면 예전 주소로
  const [src, setSrc] = useState(fallback ? '' : url);
  useEffect(() => {
    if (!fallback) return;
    let live = true;
    canReach(url).then((ok) => live && setSrc(ok ? url : fallback));
    return () => { live = false; };
  }, [url, fallback]);
  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-white">
      {/* 얇은 sinaview 줄 — 다른 사이트 화면과 겹치지 않게 사이트는 이 줄 아래에 보여 줌 */}
      <div className="h-7 shrink-0 flex items-center px-1.5 border-b border-gray-100 bg-white">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12.5px] leading-none font-semibold text-[#2a8bc9] hover:bg-sky-50 transition"
          aria-label="sinaview 메인으로 가기"
        >
          <Home className="h-3 w-3" />
          sinaview
        </button>
      </div>
      <div className="relative flex-1 min-h-0">
        {!loaded && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white">
            <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-[#37a7f0]" />
          </div>
        )}
        {src && <iframe
          src={src}
          title={title}
          onLoad={() => setLoaded(true)}
          className="absolute inset-0 h-full w-full border-0"
          allow="clipboard-write; fullscreen"
        />}
      </div>
    </div>
  );
}
