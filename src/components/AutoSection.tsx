// 홈 · 자동차 섹션 — 운전면허 연습 → 광고 차 → [추천 전기차 | 자동차 정보] 탭
// 추천 전기차: 3대 + 전체 보기 / 자동차 정보: 글 2개 + 전체 글 + 한국어 견적 + 회원 이야기
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { MemberStories } from './MemberStories';
import { DriverLicenseBanner } from './DriverLicenseBanner';
import { BoardSection } from './board/Board';
import { PopularEvList, SponsorCarCard, AutoConsultBar } from './AutoAds';
import { goEv } from '../data/autoAds';
import { SALES_MONTH } from '../data/evPicks';
import type { BoardItem } from '../utils/portalBoards';

interface AutoSectionProps {
  category?: string;
  onMoreClick?: (sub?: string) => void;
  onArticleClick?: (item: BoardItem) => void;
  onDriverLicenseClick?: () => void;
}

type Tab = 'ev' | 'info';
const TABS: [Tab, string][] = [
  ['ev', '추천 전기차'],
  ['info', '자동차 정보'],
];

export function AutoSection({ onMoreClick, onArticleClick, onDriverLicenseClick }: AutoSectionProps) {
  const [tab, setTab] = useState<Tab>('ev');
  return (
    <BoardSection
      board="auto"
      onOpen={onArticleClick}
      onMore={onMoreClick}
      top={
        <>
          {onDriverLicenseClick && <DriverLicenseBanner onClick={onDriverLicenseClick} />}
          <SponsorCarCard />
          <div className="mt-4 flex items-center gap-4 border-b border-gray-100" role="tablist">
            {TABS.map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`-mb-px pb-2 border-b-2 text-[17px] tracking-[-0.02em] whitespace-nowrap ${tab === k ? 'border-gray-900 font-bold text-gray-900' : 'border-transparent font-semibold text-gray-400'}`}
              >
                {label}
              </button>
            ))}
            {tab === 'ev' && (
              <button onClick={() => goEv()} className="ml-auto pb-2 shrink-0 whitespace-nowrap text-[12.5px] text-gray-500 flex items-center">
                모두 보기 <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {tab === 'ev' && (
            <>
              <p className="pt-2 text-[12px] text-gray-500">{SALES_MONTH} 판매량 · 매장 견적</p>
              <PopularEvList bare />
            </>
          )}
        </>
      }
      hideList={tab === 'ev'}
      count={2}
      listTitle="자동차 정보"
      listHead={false}
      footer={
        tab === 'info' && (
          <>
            <AutoConsultBar />
            <MemberStories category="자동차" />
          </>
        )
      }
    />
  );
}
