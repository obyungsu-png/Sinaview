// 한국학교/국제학교 자료 — 재외국민 특례 사이트(gounive)를 sinaview 안에서 그대로 보여 줌.
// 주소창에는 sinaview 주소만 보이고, 위의 'sinaview' 버튼으로 메인 화면으로 돌아감.
import { useState } from 'react';
import { Home } from 'lucide-react';

const SCHOOLS_URL = 'https://gounive.vercel.app/#/universities';

export function SchoolsPage({ onBack }: { onBack: () => void }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-white">
      <div className="h-11 shrink-0 flex items-center px-3 border-b border-gray-200 bg-white">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-200 bg-white text-[13px] sm:text-sm font-medium text-gray-600 hover:border-[#37a7f0] hover:text-[#2a8bc9] transition"
          aria-label="sinaview 메인으로 가기"
        >
          <Home className="h-3.5 w-3.5" />
          sinaview
        </button>
      </div>
      <div className="relative flex-1 min-h-0">
        {!loaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-[#37a7f0]" />
          </div>
        )}
        <iframe
          src={SCHOOLS_URL}
          title="한국학교/국제학교 자료"
          onLoad={() => setLoaded(true)}
          className="absolute inset-0 h-full w-full border-0"
          allow="clipboard-write; fullscreen"
        />
      </div>
    </div>
  );
}
