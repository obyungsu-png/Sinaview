// 자동차 칸 광고 — 전기차 브랜드 목록과 광고주 광고
// 광고주가 생기면 AUTO_ADS 에 넣고 preview 를 지우면 실제 사이트에도 나옵니다.
// preview: true 인 광고는 개발 화면이나 주소에 ?adpreview 를 붙였을 때만 보입니다 (실제 사이트에는 "광고 자리"만 보임).

export type CarType = '세단' | 'SUV' | '소형' | 'MPV';

export interface EvModel {
  name: string; // 영어/해외 이름
  zh?: string; // 중국 이름
  type: CarType;
}

export interface EvBrand {
  id: string;
  zh: string;
  en: string;
  ko: string;
  country: '중국' | '미국' | '한국';
  mark: string; // 배지 글자 (로고 대신)
  color: string; // 배지 색
  note: string;
  models: EvModel[];
}

export const EV_BRANDS: EvBrand[] = [
  { id: 'byd', mark: 'BYD', zh: '比亚迪', en: 'BYD', ko: 'BYD(비야디)', country: '중국', color: '#c8102e', note: '중국 전기차 판매 1위권. 한국에도 BYD로 들어와 있어요.', models: [
    { name: 'Seal', zh: '海豹', type: '세단' }, { name: 'Atto 3', zh: '元PLUS', type: 'SUV' }, { name: 'Sealion 07', zh: '海狮07', type: 'SUV' }, { name: 'Seagull', zh: '海鸥', type: '소형' }] },
  { id: 'hyundai', mark: 'H', zh: '现代', en: 'Hyundai', ko: '현대', country: '한국', color: '#002c5f', note: '중국에서는 北京现代(베이징현대)가 팔아요. 한국어 상담 매장을 찾기 쉬워요.', models: [
    { name: 'IONIQ 5', type: 'SUV' }, { name: 'ELEXIO', type: 'SUV' }] },
  { id: 'kia', mark: 'KIA', zh: '起亚', en: 'Kia', ko: '기아', country: '한국', color: '#05141f', note: '중국 옌청(盐城) 공장에서 만든 전기차를 팔아요.', models: [
    { name: 'EV5', type: 'SUV' }] },
  { id: 'geely', mark: 'GEELY', zh: '吉利星愿', en: 'Geely EX2', ko: '지리 싱위안', country: '중국', color: '#1f5fa8', note: '작고 값싼 전기차. 해외에서는 EX2로 팔아요.', models: [
    { name: 'Xingyuan (EX2)', zh: '星愿', type: '소형' }, { name: 'Galaxy E5', zh: '银河E5', type: 'SUV' }] },
  { id: 'tesla', mark: 'T', zh: '特斯拉', en: 'Tesla', ko: '테슬라', country: '미국', color: '#cc0000', note: '상하이 공장에서 만들어요.', models: [
    { name: 'Model 3', type: '세단' }, { name: 'Model Y', type: 'SUV' }] },
  { id: 'xiaomi', mark: 'mi', zh: '小米', en: 'Xiaomi', ko: '샤오미', country: '중국', color: '#ff6900', note: '휴대폰 회사 샤오미가 만든 전기차예요.', models: [
    { name: 'SU7', type: '세단' }, { name: 'YU7', type: 'SUV' }] },
  { id: 'leapmotor', mark: 'LEAP', zh: '零跑', en: 'Leapmotor', ko: '립모터', country: '중국', color: '#2b2b2b', note: '가격에 비해 옵션이 많은 브랜드예요.', models: [
    { name: 'A10', type: 'SUV' }, { name: 'C10', type: 'SUV' }, { name: 'C11', type: 'SUV' }] },
  { id: 'xpeng', mark: 'XP', zh: '小鹏', en: 'XPeng', ko: '샤오펑', country: '중국', color: '#1a1a1a', note: '자율주행 기능을 내세우는 브랜드예요.', models: [
    { name: 'MONA M03', type: '세단' }, { name: 'P7+', type: '세단' }, { name: 'G6', type: 'SUV' }] },
  { id: 'nio', mark: 'NIO', zh: '蔚来', en: 'NIO', ko: '니오', country: '중국', color: '#00263a', note: '배터리를 몇 분 만에 바꿔 주는 교환소가 있어요.', models: [
    { name: 'ET5', type: '세단' }, { name: 'ES6', type: 'SUV' }] },
  { id: 'liauto', mark: 'Li', zh: '理想', en: 'Li Auto', ko: '리오토(리샹)', country: '중국', color: '#2a6ef2', note: '가족용 큰 SUV가 많아요. 주행거리 연장형이 많아요.', models: [
    { name: 'L6', type: 'SUV' }, { name: 'MEGA', type: 'MPV' }] },
  { id: 'chery', mark: 'CHERY', zh: '奇瑞', en: 'Chery', ko: '체리', country: '중국', color: '#b8001f', note: '전기차는 风云(펑윈) 이름으로 팔아요. 플러그인 하이브리드도 많아요.', models: [
    { name: 'Fulwin A8', zh: '风云A8', type: '세단' }, { name: 'Fulwin T9', zh: '风云T9', type: 'SUV' }] },
  { id: 'zeekr', mark: 'ZEEKR', zh: '极氪', en: 'Zeekr', ko: '지커', country: '중국', color: '#0a0a0a', note: '지리 그룹의 고급 전기차 브랜드예요.', models: [
    { name: '001', type: '세단' }, { name: '007', type: '세단' }, { name: '7X', type: 'SUV' }] },
];

export const brandById = (id?: string | null) => EV_BRANDS.find((b) => b.id === id);

export interface AutoAd {
  id: string;
  brand: string; // EV_BRANDS id
  model: string; // 보여 줄 차 이름
  zh?: string;
  headline: string; // 게시판 사이 광고 글 제목
  summary: string;
  price?: string; // 예: '약 12만 위안부터'
  range?: string; // 예: '주행거리 약 500km'
  dealer?: string; // 매장 이름
  city?: string;
  phone?: string;
  wechat?: string;
  link?: string;
  image?: string;
  bv?: string; // 빌리빌리 영상 BV 번호 (있으면 맨 위 배너에서 재생)
  until?: string; // 광고 끝나는 날 (YYYY-MM-DD)
  preview?: boolean;
}

// 지금은 광고주가 없어서 미리보기용 예시만 있습니다 (실제 사이트에는 안 보임).
export const AUTO_ADS: AutoAd[] = [
  { id: 'ad-preview-1', brand: 'byd', model: 'BYD Seal', zh: '海豹', headline: '[예시] BYD 칭다오 매장 한국어 시승 행사', summary: '광고주가 정해지면 이 자리에 행사 내용이 들어갑니다.', price: '가격 문의', range: '주행거리 문의', dealer: '예시 매장', city: '칭다오', preview: true },
  { id: 'ad-preview-2', brand: 'kia', model: '기아 EV5', headline: '[예시] 기아 EV5 한국어 상담 · 시승 신청', summary: '광고주가 정해지면 이 자리에 행사 내용이 들어갑니다.', price: '가격 문의', dealer: '예시 매장', city: '칭다오', preview: true },
];

const showPreview = () =>
  import.meta.env.DEV || (typeof window !== 'undefined' && window.location.search.includes('adpreview'));

const today = () => new Date().toISOString().slice(0, 10);

/** 지금 보여 줄 광고 (끝난 광고와 실제 사이트의 예시는 뺌) */
export function activeAutoAds(): AutoAd[] {
  const t = today();
  return AUTO_ADS.filter((a) => (!a.preview || showPreview()) && (!a.until || a.until >= t));
}

/** 이 달의 스폰서 차 — 날짜마다 돌아가며 1대 */
export function sponsorOfTheDay(): AutoAd | null {
  const ads = activeAutoAds();
  if (!ads.length) return null;
  const day = Math.floor(Date.now() / 86400000);
  return ads[day % ads.length];
}

/** 광고 중인 브랜드 (브랜드 줄에서 앞으로, 색을 넣어 보여 줌) */
export function sponsoredBrandIds(): string[] {
  return [...new Set(activeAutoAds().map((a) => a.brand))];
}

export const goEv = (brand?: string) => {
  window.location.hash = brand ? `/ev/${brand}` : '/ev';
  window.scrollTo(0, 0);
};
