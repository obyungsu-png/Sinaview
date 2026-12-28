// 홈 '지역 소식'에 나오는 게시판 글 규칙 (RegionalNewsWidget · WritePostForm 같이 씀)
// 게시판 글에서 지역을 고르고 제목 앞에 말머리를 달면 (예: "[행사] 한인회 송년회 12월 20일")
// 그 지역 소식 맨 위에 나옴. 목록에는 말머리 없이 제목만, 말머리는 분류로 보임.
export const LOCAL_TAGS = ['행사', '소식', '공지', '모임', '생활', '교육', '문화', '경제', '스포츠'] as const;

export const LOCAL_TAG = new RegExp(`^\\s*\\[(${LOCAL_TAGS.join('|')})\\]\\s*(.+)$`);
