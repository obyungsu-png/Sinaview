// 홈 · 자동차 섹션 — 운전면허 연습 바로가기 + 전기차 광고(브랜드 줄·스폰서 차·광고 글·상담 줄) + 자동차 게시판 글
import { MemberStories } from './MemberStories';
import { DriverLicenseBanner } from './DriverLicenseBanner';
import { BoardSection } from './board/Board';
import { AutoBrandStrip, SponsorCarCard, NativeAdRow, AutoConsultBar } from './AutoAds';
import { activeAutoAds } from '../data/autoAds';
import type { BoardItem } from '../utils/portalBoards';

interface AutoSectionProps {
  category?: string;
  onMoreClick?: (sub?: string) => void;
  onArticleClick?: (item: BoardItem) => void;
  onDriverLicenseClick?: () => void;
}

export function AutoSection({ onMoreClick, onArticleClick, onDriverLicenseClick }: AutoSectionProps) {
  const ads = activeAutoAds();
  // 게시판 사이 광고 글은 스폰서 차와 다른 광고를 고름 (하나뿐이면 같은 광고)
  const rowAd = ads.length ? ads[(Math.floor(Date.now() / 86400000) + 1) % ads.length] : null;
  return (
    <BoardSection
      board="auto"
      onOpen={onArticleClick}
      onMore={onMoreClick}
      top={
        <>
          {onDriverLicenseClick && <DriverLicenseBanner onClick={onDriverLicenseClick} />}
          <AutoBrandStrip />
          <SponsorCarCard />
        </>
      }
      adRow={rowAd && <NativeAdRow ad={rowAd} />}
      footer={
        <>
          <AutoConsultBar />
          <MemberStories category="자동차" />
        </>
      }
    />
  );
}
