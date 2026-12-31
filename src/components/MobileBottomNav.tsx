import { useEffect, useRef, useState } from 'react';
import { Home, MessageCircle, Grid3X3, User, LogIn } from 'lucide-react';

/*
 * 모바일 하단 바 (모든 화면 공통, 데스크탑에서는 숨김)
 * 홈 · 게시판 · 서비스 · 내정보 (로그인 전에는 「로그인」으로 보임)
 * 글을 읽으려고 아래로 내리면 스르륵 숨고, 조금이라도 위로 올리면(또는 맨 위·맨 아래면) 다시 나옴
 */
export type MobileNavTab = 'home' | 'board' | 'service' | 'my';

interface MobileBottomNavProps {
  active: MobileNavTab | null;
  onSelect: (tab: MobileNavTab) => void;
  loggedIn?: boolean;
}

const TABS: { id: MobileNavTab; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: '홈', Icon: Home },
  { id: 'board', label: '게시판', Icon: MessageCircle },
  { id: 'service', label: '서비스', Icon: Grid3X3 },
  { id: 'my', label: '내정보', Icon: User },
];

/** 아래로 내리는 중이면 true (숨김), 위로 올리거나 맨 위·맨 아래면 false */
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    last.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const d = y - last.current;
      const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
      if (y < 60 || atBottom) setHidden(false);
      else if (d > 8) setHidden(true); // 아래로
      else if (d < -6) setHidden(false); // 위로
      if (Math.abs(d) > 6) last.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return hidden;
}

export function MobileBottomNav({ active, onSelect, loggedIn }: MobileBottomNavProps) {
  const hidden = useHideOnScroll();
  return (
    <>
      {/* 바에 가려지지 않도록 화면 맨 아래 여백 */}
      <div className="h-[60px] lg:hidden" aria-hidden />
      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 transition-transform duration-300 ease-out motion-reduce:transition-none ${hidden ? 'translate-y-full' : 'translate-y-0'}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-stretch max-w-lg mx-auto h-[56px]">
          {TABS.map(tab => {
            const t = tab.id === 'my' && !loggedIn ? { ...tab, label: '로그인', Icon: LogIn } : tab;
            const on = active === t.id;
            // 네이버 모바일처럼: 색 없이 회색, 지금 화면만 검정 굵게
            return (
              <button
                key={t.id}
                onClick={() => onSelect(t.id)}
                aria-current={on ? 'page' : undefined}
                className="flex-1 flex flex-col items-center justify-center gap-1"
              >
                <t.Icon className={`w-[22px] h-[22px] ${on ? 'text-gray-900' : 'text-gray-500'}`} strokeWidth={on ? 2.4 : 1.7} />
                <span className={`text-[12px] leading-none ${on ? 'text-gray-900 font-bold' : 'text-gray-500'}`}>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
