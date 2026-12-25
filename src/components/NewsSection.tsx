import { useUserRegion } from '../utils/region';
// 홈 · 중국소식 섹션 — 중국소식 게시판(BoardPage)과 같은 AI 기사, 누르면 그 기사 상세로
import { BoardSection } from './board/Board';
import type { BoardItem } from '../utils/portalBoards';

interface NewsSectionProps {
  category?: string;
  onMoreClick?: (sub?: string) => void;
  onArticleClick?: (item: BoardItem) => void;
  userRegion?: string;
}

export function NewsSection({ onMoreClick, onArticleClick, userRegion }: NewsSectionProps) {
  const myRegion = useUserRegion();
  return <BoardSection board="news" onOpen={onArticleClick} onMore={onMoreClick} userRegion={userRegion || myRegion} />;
}
