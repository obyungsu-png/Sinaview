// 홈 · 자동차 섹션 — 운전면허 연습 → 추천 전기차(광고 차는 맨 위) → 자동차 정보 글 1개 → 전체 글은 자동차 게시판에서
import { MemberStories } from './MemberStories';
import { DriverLicenseBanner } from './DriverLicenseBanner';
import { BoardSection } from './board/Board';
import { PopularEvList, SponsorCarCard, AutoConsultBar } from './AutoAds';
import type { BoardItem } from '../utils/portalBoards';

interface AutoSectionProps {
  category?: string;
  onMoreClick?: (sub?: string) => void;
  onArticleClick?: (item: BoardItem) => void;
  onDriverLicenseClick?: () => void;
}

export function AutoSection({ onMoreClick, onArticleClick, onDriverLicenseClick }: AutoSectionProps) {
  return (
    <BoardSection
      board="auto"
      onOpen={onArticleClick}
      onMore={onMoreClick}
      top={
        <>
          {onDriverLicenseClick && <DriverLicenseBanner onClick={onDriverLicenseClick} />}
          <SponsorCarCard />
          <PopularEvList />
        </>
      }
      count={1}
      listTitle="자동차 정보"
      footer={
        <>
          <AutoConsultBar />
          <MemberStories category="자동차" />
        </>
      }
    />
  );
}
