// 중국생활 커뮤니티 게시글 (예시 데이터) - 게시판과 메인 인기글에서 함께 사용

// 게시판 분류 - 상단 메뉴와 같은 이름 (글쓰기 시 이 중 하나 선택)
export const BOARD_CATEGORIES = ['비자/서류', '교육', '부동산', '자동차', '중고장터', '생활', '자유'] as const;
export type BoardCategory = typeof BOARD_CATEGORIES[number];

// 분류 → 메뉴 섹션 페이지 (게시판에서 "정보 보기" 링크, 섹션에서 "회원 이야기" 연결)
export const CATEGORY_PAGES: Partial<Record<BoardCategory, { page: string; label: string }>> = {
  '비자/서류': { page: 'visadocument', label: '비자/서류 정보 보기' },
  '교육': { page: 'education', label: '교육 정보 보기' },
  '부동산': { page: 'realestate', label: '부동산 매물 보기' },
  '자동차': { page: 'auto', label: '자동차 정보 보기' },
  '중고장터': { page: 'usedmarket', label: '중고장터 바로가기' },
};

export interface Post {
  id: number;
  badge?: string;
  badgeType?: 'notice' | 'important';
  title: string;
  category: BoardCategory;
  city?: string;        // 회원 글: 글쓰기에서 고른 지역
  author: string;
  authorKey?: string;   // 회원 글: 작성자 구분 (본인 글 삭제용)
  isAi?: boolean;       // AI 자동 작성 글 (주간 인기글 정리 등 — 오늘의 질문은 그만 올림)
  authorBadge?: string;
  date: string;
  views: number;
  likes: number;
  comments: number;
  content?: string;
  video?: string;       // 빌리빌리 BV 번호 — 있으면 글 위에 영상이 나옴
  images?: string[];    // 영상이 없을 때 넘겨 보는 그림
  links?: { label: string; url: string }[]; // 글 아래 출처 링크
}

export const CHINA_LIFE_POSTS: Post[] = [
  {
    id: 1062,
    badge: '소식',
    badgeType: 'important',
    title: '틱톡샵, 2027년 3월 한국 정식 출시 발표 — 확정된 것과 아닌 것',
    category: '생활',
    author: 'sinaview 뉴스',
    authorBadge: 'S',
    date: '2026.12.25',
    views: 0,
    likes: 0,
    comments: 0,
    images: [1, 2, 3, 4, 5].map(n => `/news/tiktok-shop/${n}.jpg`),
    content: `틱톡코리아가 2026년 12월 10일 서울 미디어데이에서 틱톡샵을 한국에 정식 출시한다고 발표했습니다.

✓ 출시 목표: 2027년 3월 (공식 발표)
✓ 방식: 틱톡 영상·라이브를 보다가 앱 안에서 바로 결제
✓ 지금까지 한국 판매자는 해외 7개국(미국·일본·동남아 등)에만 판매할 수 있었고, 출시 후에는 한국 소비자도 구매할 수 있게 됩니다.

확정 아님
• 3월은 내부 목표로, 상황에 따라 앞당기거나 미룰 수 있다고 밝혔습니다.
• "2027년 4월, 약 1조 원 투자해 라이브 쇼핑 시작" 보도(KED Global)는 틱톡이 확인하지 않은 내용입니다.

아직 공개되지 않은 것
• 판매자 입점 조건 · 수수료 · 판매 품목 → 2027년 상반기 공개 예정`,
    links: [
      { label: '파이낸셜뉴스 — \'틱톡샵\' 내년 3월 韓 출시', url: 'https://www.fnnews.com/news/202612101614371852' },
      { label: '뉴스1 — 틱톡, 韓 틱톡샵 내년 3월 출시', url: 'https://www.news1.kr/it-science/internet-platform/6382545' },
      { label: 'The Korea Herald — TikTok Shop finally coming to Korea in March', url: 'https://www.koreaherald.com/article/10965688' },
      { label: 'scommerce — 2027년 4월 출시 보도 (KED Global 인용, 미확인)', url: 'https://www.scommerce.com/tiktok-shop-korea/' },
    ],
  },
  {
    id: 1061,
    title: '귀국 정리합니다 - 가전·가구 일괄 판매 (대련)',
    category: '중고장터',
    author: '대련귀국',
    date: '2025.12.26',
    views: 412,
    likes: 6,
    comments: 9,
    content: `귀국 정리로 냉장고, 세탁기, 소파, 책상 판매합니다.

- 일괄 구매 시 할인
- 개발구 아파트, 직접 가져가셔야 해요

쪽지 주세요!`
  },
  {
    id: 1060,
    title: 'BYD 전기차 구매 후기 (6개월 차)',
    category: '자동차',
    author: '전기차초보',
    date: '2025.12.26',
    views: 1580,
    likes: 31,
    comments: 24,
    content: `BYD 사고 6개월 지났습니다.

✅ 좋은 점: 충전비 저렴, 번호판 바로 발급
⚠️ 아쉬운 점: 겨울 주행거리 감소

궁금한 점 댓글로 물어보세요.`
  },
  {
    id: 1059,
    title: '중국 운전면허 필기시험 한국어로 봤어요 (후기)',
    category: '자동차',
    author: '면허땄다',
    date: '2025.12.25',
    views: 2210,
    likes: 27,
    comments: 18,
    content: `한국 면허 교환이 안 돼서 필기시험 봤습니다.

- 한국어 시험 선택 가능
- 문제은행 앱으로 1주일 공부
- 90점 이상 합격

생각보다 어렵지 않아요!`
  },
  {
    id: 1058,
    title: '상해 푸동 2룸 월세 요즘 시세 어떤가요?',
    category: '부동산',
    author: '푸동이사',
    date: '2025.12.25',
    views: 980,
    likes: 8,
    comments: 15,
    content: `내년 3월에 푸동으로 이사 예정입니다.
한인 많이 사는 쪽 2룸 월세 시세 아시는 분 계실까요?
중개비는 보통 얼마 내셨는지도 궁금해요.`
  },
  {
    id: 1057,
    title: '청도 중국어 과외 선생님 추천 부탁드려요',
    category: '교육',
    author: '청도맘',
    date: '2025.12.25',
    views: 640,
    likes: 5,
    comments: 11,
    content: `초등학생 아이 중국어 과외 선생님 찾고 있어요.
청도 성양구 쪽이면 좋겠습니다.
시간당 비용도 알려주시면 감사하겠습니다.`
  },
  {
    id: 1056,
    title: '북경 한국국제학교 vs 국제학교, 고민입니다',
    category: '교육',
    author: '북경아빠',
    date: '2025.12.24',
    views: 1730,
    likes: 19,
    comments: 33,
    content: `중학생 아이 학교 고민 중입니다.

한국 대학 특례를 생각하면 한국학교,
영어 환경을 생각하면 국제학교...

경험 있으신 분들 조언 부탁드려요.`
  },
  {
    id: 1055,
    title: '한국 서류 아포스티유, 중국에서 받는 방법 질문',
    category: '비자/서류',
    author: '서류지옥',
    date: '2025.12.24',
    views: 870,
    likes: 7,
    comments: 12,
    content: `가족관계증명서 아포스티유가 필요한데
중국에서 온라인으로 신청할 수 있나요?
해 보신 분 방법 공유 부탁드려요.`
  },
  {
    id: 1054,
    title: 'Z비자 → 거류증 전환, 건강검진 어디서 받으셨나요?',
    category: '비자/서류',
    author: '신입주재원',
    date: '2025.12.23',
    views: 1320,
    likes: 12,
    comments: 21,
    content: `이번에 Z비자로 입국했습니다.
거류증 전환할 때 건강검진은 지정 병원에서만 되나요?
예약 방법도 궁금합니다.`
  },
  {
    id: 1053,
    title: '거류증 연장 다녀왔어요, 서류·기간 후기 (상하이)',
    category: '비자/서류',
    author: '상하이3년차',
    date: '2025.12.23',
    views: 2450,
    likes: 36,
    comments: 27,
    content: `거류증 연장 후기 공유합니다.

📋 서류: 여권, 사진, 재직증명, 임대계약서, 주숙등기
⏱ 기간: 접수 후 7영업일

출입경관리국 예약은 미리 해 두세요!`
  },
  { 
    id: 1052, 
    badge: '필독', 
    badgeType: 'important',
    title: '🚨 2025년 중국 생활 필수 앱 총정리 (최신판)', 
    category: '생활',
    author: '중국생활관리자', 
    authorBadge: 'S',
    date: '2025.12.24', 
    views: 12596, 
    likes: 48, 
    comments: 230,
    content: `안녕하세요, 중국생활 커뮤니티입니다.

📱 2025년 중국 생활 필수 앱 총정리!

━━━━━━━━━━━━━━━━━━━━━━━

⭐ 결제/금융 앱 ⭐
• 위챗페이 (微信支付) - 필수! 모든 결제의 기본
• 알리페이 (支付宝) - 위챗과 함께 양대 결제 앱
• 중국은행 앱 (中国银行) - 은행 업무, 송금

━━━━━━━━━━━━━━━━━━━━━━━

🍔 배달/음식 앱 🍔
• 메이투안 (美团) - 배달의민족 같은 앱
• 어러머 (饿了么) - 알리바바의 배달 앱
• 따중띠엔핑 (大众点评) - 식당 리뷰, 예약

━━━━━━━━━━━━━━━━━━━━━━━

🚕 교통/지도 앱 🚕
• 디디추싱 (滴滴出行) - 중국판 우버/카카오택시
• 바이두지도 (百度地图) - 구글맵 대신
• 가오더지도 (高德地图) - 바이두와 함께 양대 지도

━━━━━━━━━━━━━━━━━━━━━━━

🛒 쇼핑 앱 🛒
• 타오바오 (淘宝) - 중국 최대 쇼핑몰
• 징동 (京东) - 빠른 배송의 쇼핑몰
• 핀둬둬 (拼多多) - 저렴한 가격

━━━━━━━━━━━━━━━━━━━━━━━

💬 기타 필수 앱 💬
• 위챗 (微信) - SNS, 메신저의 모든 것
• 웨이보 (微博) - 중국판 트위터
• 샤오홍슈 (小红书) - 중국판 인스타그램

━━━━━━━━━━━━━━━━━━━━━━━

📌 설치 팁:
1. 중국 앱스토어 계정 필요
2. VPN 사용 시 일부 앱 작동 안 됨
3. 실명인증 필요한 앱 많음

이 앱들만 있으면 중국 생활 걱정 없습니다! 💪`
  },
  { 
    id: 1051, 
    badge: '필독', 
    badgeType: 'important',
    title: '📅 2025년 중국 공휴일 & 연휴 일정 정리', 
    category: '생활',
    author: '중국생활관리자', 
    authorBadge: 'S',
    date: '2025.12.23', 
    views: 8702, 
    likes: 35, 
    comments: 47,
    content: `2025년 중국 법정 공휴일 및 연휴 일정을 안내드립니다.

🎊 춘절 (春节): 1월 28일 ~ 2월 3일 (7일간)
🌸 청명절 (清明节): 4월 4일 ~ 4월 6일 (3일간)
💼 노동절 (劳动节): 5월 1일 ~ 5월 5일 (5일간)
🌙 단오절 (端午节): 5월 31일 ~ 6월 2일 (3일간)
🥮 중추절 (中秋节): 10월 6일 ~ 10월 8일 (3일간)
🇨🇳 국경절 (国庆节): 10월 1일 ~ 10월 7일 (7일간)

※ 연휴 기간 전후 토요일 출근일 있을 수 있음
※ 기차표, 비행기표 미리 예약 필수!`
  },
  { 
    id: 1050, 
    badge: '공지', 
    badgeType: 'notice',
    title: '중국 택배 수령 방법 총정리 (스마트함, 집앞배달)', 
    category: '생활',
    author: '매니저', 
    authorBadge: 'M',
    date: '2025.12.20', 
    views: 2404, 
    likes: 18, 
    comments: 32,
    content: `중국 택배 수령 방법을 안내드립니다.

1️⃣ 스마트함 (快递柜):
- 가장 흔한 방법
- 문자로 받은 코드 입력
- 24시간 이내 찾아가야 함

2️⃣ 문앞 배달:
- 택배 주문 시 요청
- "请送到门口" 메모

3️⃣ 경비실 수령:
- 아파트 경비실에서 보관
- 신분증 필요한 경우 있음`
  },
  { 
    id: 1049, 
    badge: '공지', 
    badgeType: 'notice',
    title: '중국 병원 이용 방법 & 한국어 가능 병원 리스트 ✍️', 
    category: '생활',
    author: '매니저', 
    authorBadge: 'M',
    date: '2025.12.18', 
    views: 3430, 
    likes: 25, 
    comments: 18,
    content: `중국에서 병원 이용하는 방법과 한국어 가능 병원을 안내드립니다.

🏥 병원 이용 절차:
1. 병원 앱에서 예약 (挂号)
2. 접수/신분증 제시
3. 진료비 선결제
4. 진료
5. 약 수령

💊 한국어 가능 병원:
베이징: 북경한인병원, 차이나한의원
상하이: 상해한인병원, 파크웨이헬스
광저우: 광저우한인병원

※ 보험 가입 여부 확인하세요!`
  },
  { 
    id: 1048, 
    title: '베이징 맛집 추천 좀 해주세요! (한식, 중식 둘 다)', 
    category: '자유',
    author: '베이징러', 
    date: '14:20', 
    views: 452, 
    likes: 12, 
    comments: 28,
    content: `다음 주에 베이징으로 발령받아서 가게 되었습니다. 베이징에서 꼭 가봐야 할 맛집 있으면 추천 부탁드려요! 한식, 중식 다 좋습니다.`
  },
  { 
    id: 1047, 
    title: '중국 전화번호 개통 어디서 하는 게 좋을까요?', 
    category: '생활',
    author: '초보차이나', 
    date: '13:10', 
    views: 688, 
    likes: 8, 
    comments: 15,
    content: `이번 주에 중국 가는데 전화번호 개통은 어디서 하는 게 좋을까요? 차이나모바일, 차이나유니콤, 차이나텔레콤 중에 어떤 게 나을까요?`
  },
  { 
    id: 1046, 
    title: '중국 아파트 월세 계약 시 주의사항 (경험담)', 
    category: '부동산',
    author: '집구하기힘들어', 
    date: '12:05', 
    views: 1210, 
    likes: 45, 
    comments: 38,
    content: `중국에서 5년째 살면서 3번 이사한 경험을 공유합니다. 계약 전 꼭 확인해야 할 사항들을 정리해봤어요.

1. 중개수수료 (中介费) - 보통 한 달 월세
2. 관리비 포함 여부
3. 수도/전기/가스비 정산 방법
4. 보증금 반환 조건
5. 가전제품 작동 상태

특히 퇴실 시 청소 상태로 보증금 안 돌려주는 경우 많으니 입주 시 사진 찍어두세요!`
  },
  { 
    id: 1045, 
    title: '타오바오 구매대행 vs 직구, 어떤 게 나을까요?', 
    category: '중고장터',
    author: '쇼핑러버', 
    date: '2025.12.23', 
    views: 840, 
    likes: 22, 
    comments: 19,
    content: `타오바오에서 옷 사려고 하는데, 구매대행 업체 이용할까 직접 살까 고민 중이에요. 어떤 게 더 나을까요?`
  },
  { 
    id: 1044, 
    title: '중국에서 한국 음식 만들기 재료 구하는 곳', 
    category: '생활',
    author: '요리왕', 
    date: '2025.12.22', 
    views: 1560, 
    likes: 58, 
    comments: 42,
    content: `중국에서 한국 음식 해먹고 싶을 때 재료 사는 곳 공유합니다!

🛒 온라인:
- 타오바오 "韩国食品"
- 징동 한국관
- 허마셴셩 (盒马鲜生) 앱

🏪 오프라인:
- 한국 마트 (한인타운)
- 이마트/롯데마트 (대도시)
- 로컬 슈퍼 외국 식품 코너

고춧가루, 된장, 김은 한국에서 미리 챙겨오는 게 좋아요!`
  },
  { 
    id: 1043, 
    title: '중국 VPN 추천 부탁드립니다 (유료/무료)', 
    category: '생활',
    author: '넷플릭스보고싶어', 
    date: '2025.12.21', 
    views: 2190, 
    likes: 35, 
    comments: 67,
    content: `중국에서 유튜브, 구글 쓰려면 VPN이 필요하잖아요. 다들 어떤 VPN 쓰시나요? 추천 부탁드립니다!`
  },
  { 
    id: 1042, 
    title: '중국 생활 1년차, 이것만은 꼭 알아두세요!', 
    category: '자유',
    author: '중국1년차', 
    date: '2025.12.20', 
    views: 3450, 
    likes: 89, 
    comments: 53,
    content: `중국 생활 1년 하면서 배운 꿀팁들 공유합니다.

✅ 꼭 알아야 할 것:
1. 위챗은 필수! 모든 게 위챗으로 연결됨
2. 현금 거의 안 씀, 모바일 결제 필수
3. VPN 미리 준비 (중국 들어가면 다운 안 됨)
4. 배달 음식 저렴함 (메이투안, 어러머)
5. 택시는 디디로, 현금 받는 택시 거의 없음
6. 아파트 입주 시 신분증 등록 필수
7. 공공와이파이 거의 없음
8. 택배는 스마트함에서 픽업
9. 병원 가기 전 앱으로 예약
10. 은행 업무는 시간 오래 걸림

더 궁금한 거 있으면 댓글 주세요!`
  },
];
