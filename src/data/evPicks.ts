// 한국 사람에게 맞는 전기차 (#/ev 와 홈 자동차 칸에서 보여 줌) — 전기차 위주
// 숫자 출처: 판매량 = 2026년 11월 乘联会 집계(懂车帝 판매 순위), 가격 = 懂车帝 매장 견적·제조사 지도가
// 매달 바꿀 것: SALES_MONTH, 각 차의 price · guide · sales · rank
// 영상: 빌리빌리 BV 번호를 bv 에 넣으면 카드에 ▶ 영상 버튼이 생김 (중국에서 VPN 없이 재생)
// 사진: public/ev/<id>.jpg (사용 허락된 사진만, 출처는 credit 에)
import type { CarType } from './autoAds';

export const SALES_MONTH = '2026년 11월';
export const PRICE_NOTE = '가격은 만 위안. 빨간 숫자는 懂车帝 매장 견적, 회색은 제조사 지도가예요.';

export interface EvPick {
  id: string;
  brand: string; // EV_BRANDS id
  name: string; // 한국에서 부르는 이름
  zh: string; // 중국 이름 (매장에서 이렇게 말하면 됨)
  type: CarType;
  power: '전기차' | '전기차·PHEV';
  price?: [number, number]; // 매장 견적 (만 위안)
  guide?: [number, number]; // 제조사 지도가 (만 위안)
  guideFrom?: number; // 지도가 시작 가격만 알 때
  sales?: number; // 그달 판매량
  rank?: number; // 그달 신에너지차 전체 판매 순위
  point: string; // 한국 사람에게 좋은 점 (짧게)
  korean?: boolean; // 한국 브랜드
  bv?: string; // 빌리빌리 영상 BV 번호
  photo?: string; // public 기준 경로
  credit?: { author: string; license: string; url: string };
}

export const EV_PICKS: EvPick[] = [
  { id: 'model-y', brand: 'tesla', name: '테슬라 Model Y', zh: '特斯拉 Model Y', type: 'SUV', power: '전기차', price: [26.35, 36.9], guide: [26.35, 36.9], sales: 35339, rank: 3, point: '상하이에서 만드는 인기 SUV. 서비스센터와 충전소가 많아요' },
  { id: 'yu7', brand: 'xiaomi', name: '샤오미 YU7', zh: '小米 YU7', type: 'SUV', power: '전기차', guideFrom: 23.35, point: '요즘 가장 화제인 SUV. 샤오미 휴대폰과 잘 연결돼요' },
  { id: 'su7', brand: 'xiaomi', name: '샤오미 SU7', zh: '小米 SU7', type: '세단', power: '전기차', guide: [21.99, 30.39], point: '샤오미의 첫 전기차. 스포츠 세단 느낌' },
  { id: 'model-3', brand: 'tesla', name: '테슬라 Model 3', zh: '特斯拉 Model 3', type: '세단', power: '전기차', price: [23.55, 33.95], guide: [23.55, 33.95], sales: 19252, rank: 11, point: '깔끔한 실내의 테슬라 세단' },
  { id: 'elexio', brand: 'hyundai', name: '현대 ELEXIO', zh: '北京现代 ELEXIO', type: 'SUV', power: '전기차', korean: true, point: '현대가 중국에서 만든 전기 SUV. 한국어 상담이 쉬워요' },
  { id: 'ev5', brand: 'kia', name: '기아 EV5', zh: '起亚 EV5', type: 'SUV', power: '전기차', korean: true, point: '옌청(盐城) 공장에서 만든 기아 SUV. 한국어 상담이 쉬워요' },
  { id: 'i6', brand: 'liauto', name: '리오토 i6', zh: '理想 i6', type: 'SUV', power: '전기차', price: [24.98, 26.98], guide: [24.98, 26.98], sales: 21854, rank: 7, point: '아이 있는 집에 맞는 넓은 전기 SUV' },
  { id: 'sealion06', brand: 'byd', name: 'BYD 씨라이언 06', zh: '比亚迪 海狮06', type: 'SUV', power: '전기차·PHEV', price: [12.99, 19.98], guide: [12.99, 19.98], sales: 19329, rank: 10, point: '가족용 중형 SUV를 합리적인 값에' },
  { id: 'xingyuan', brand: 'geely', name: '지리 싱위안', zh: '吉利 星愿', type: '소형', power: '전기차', price: [6.18, 9.48], guide: [6.48, 9.48], sales: 58527, rank: 1, point: '중국 전기차 판매 1위. 작고 값싼 두 번째 차' },
  { id: 'yuan-up', brand: 'byd', name: 'BYD 위안 UP', zh: '比亚迪 元UP', type: 'SUV', power: '전기차', price: [6.68, 11.98], guide: [7.48, 11.98], sales: 35836, rank: 2, point: '작은 SUV를 싸게. 판매 2위' },
  { id: 'a10', brand: 'leapmotor', name: '립모터 A10', zh: '零跑 A10', type: 'SUV', power: '전기차', price: [6.58, 9.28], guide: [6.58, 9.28], sales: 24036, rank: 6, point: '값에 비해 옵션이 많은 작은 SUV' },
  { id: 'seal06', brand: 'byd', name: 'BYD 씰 06', zh: '比亚迪 海豹06', type: '세단', power: '전기차·PHEV', price: [8.98, 15.59], guide: [9.68, 15.59], sales: 11276, point: '10만 위안 안팎의 넓은 세단' },
  { id: 'dolphin', brand: 'byd', name: 'BYD 돌핀', zh: '比亚迪 海豚', type: '소형', power: '전기차', price: [8.38, 12.98], guide: [9.98, 12.98], sales: 17902, point: '작지만 실내가 넓은 해치백' },
  { id: 'firefly', brand: 'nio', name: '니오 파이어플라이', zh: '萤火虫 firefly', type: '소형', power: '전기차', price: [11.98, 18.18], guide: [11.98, 18.18], sales: 10367, point: '니오의 작은 차. 배터리 교환도 돼요' },
  { id: 'seagull', brand: 'byd', name: 'BYD 시걸', zh: '比亚迪 海鸥', type: '소형', power: '전기차', price: [6.59, 9.99], guide: [6.59, 9.99], sales: 11695, point: '시내 출퇴근·장보기용 작은 차' },
];

export const pickById = (id?: string | null) => EV_PICKS.find((p) => p.id === id);

const n = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, ''));
export const priceText = ([a, b]: [number, number]) => (a === b ? `${n(a)}만` : `${n(a)}~${n(b)}만`);

/** 懂车帝(중국 자동차 사이트)에서 이 차 검색 */
export const pickSearchUrl = (p: EvPick) => `https://www.dongchedi.com/search?keyword=${encodeURIComponent(p.zh)}`;

/** 빌리빌리 플레이어 주소 */
export const biliPlayer = (bv: string) => `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bv)}&autoplay=1&high_quality=1&danmaku=0`;

// 사진 출처 (Wikimedia Commons, 사용 허락된 사진만). 여기에 있는 차만 사진이 나오고, 없으면 차종 그림이 나옴
const C = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`;
export const PHOTO_CREDITS: Record<string, { author: string; license: string; url: string }> = {
  'model-y': { author: 'M 93', license: 'CC BY-SA 3.0 DE', url: C('Tesla_Model_Y_Premium_(Facelift)_–_f_05052026.jpg') },
  'model-3': { author: 'Alexander-93', license: 'CC BY-SA 4.0', url: C('Tesla_Model_3_(2023)_Autofrühling_Ulm_IMG_9282.jpg') },
  su7: { author: 'S5A-0043', license: 'CC BY 4.0', url: C('(CHN-Shanghai)_Private_Xiaomi_SU7_沪A7WE106_2024-11-24.jpg') },
  yu7: { author: 'Ethan Llamas', license: 'CC BY-SA 4.0', url: C('Xiaomi_YU7_Emerald_Green_Metallic_01.jpg') },
  i6: { author: 'S5A-0043', license: 'CC BY 4.0', url: C('(CHN-Shanghai)_Showcar_Li_i6_No-plate_2025-12-21.jpg') },
  'yuan-up': { author: 'Alexander-93', license: 'CC BY-SA 4.0', url: C('BYD_Atto_2_IAA_2025_DSC_2131.jpg') },
  a10: { author: 'Alexander Migl', license: 'CC BY-SA 4.0', url: C('Leapmotor_B03X_Leonberg_2026_IMG_8589.jpg') },
  sealion06: { author: 'JustAnotherCarDesigner', license: 'CC0', url: C('BYD_Sealion_06_EV_001_(cropped).jpg') },
  elexio: { author: 'JustAnotherCarDesigner', license: 'CC0', url: C('Hyundai_Elexio_001.jpg') },
  seal06: { author: 'User3204', license: 'CC BY-SA 4.0', url: C('2024_BYD_Seal_06_DM-i.jpg') },
  xingyuan: { author: 'Kevauto', license: 'CC BY-SA 4.0', url: C('2025_Geely_Xingyuan,_front_7.28.25.jpg') },
  seagull: { author: 'User3204', license: 'CC BY-SA 4.0', url: C('2023_ВYD_Seagull_(front).jpg') },
  dolphin: { author: 'User3204', license: 'CC BY-SA 4.0', url: C('2021_BYD_Dolphin_EV_(front).jpg') },
  ev5: { author: 'Ethan Llamas', license: 'CC BY-SA 4.0', url: C('Kia_EV5_OV_Light_Frost_Blue_01.jpg') },
  firefly: { author: 'Navigator84', license: 'CC BY-SA 4.0', url: C('Firefly_EV_01_China_2025-04-19.jpg') },
};

// 맨 위 추천 배너에 돌아가며 보여 줄 차 (넓은 사진 public/ev/wide-<id>.jpg 가 있는 차). 광고 차가 있으면 광고가 먼저
export const BANNER_PICKS = ['model-y', 'yu7', 'elexio', 'i6', 'su7', 'xingyuan'];
for (const p of EV_PICKS) {
  const c = PHOTO_CREDITS[p.id];
  if (c) {
    p.photo = `/ev/${p.id}.jpg`;
    p.credit = c;
  }
}
