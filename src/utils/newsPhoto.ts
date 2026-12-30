// 연태·청도 소식 사진: 기사 내용(분위기)에 맞는 그 도시의 명소 사진을 고른다
// 사진 출처: Wikimedia Commons (CC BY-SA / CC BY), public/news/city/ 에 저장
import { cityInText, cityOf } from './region';

interface CityPhotos {
  default: string;
  rules: [RegExp, string][];
}

const PHOTOS: Record<string, CityPhotos> = {
  옌타이: {
    default: '/news/city/yantai-bay.jpg',
    rules: [
      [/항만|항구|선박|화물|여객|해운|검사|통관|수출|수입|무역|페리|크루즈|부두/, '/news/city/yantai-port.jpg'],
      [/학교|대학|학생|입학|교육|유치원|어린이|수능|시험|교사/, '/news/city/yantai-university.jpg'],
      [/관광|축제|명소|문화|유적|전통|해변|바다|사과|체리|와인|포도|음식|시장|공원/, '/news/city/yantai-penglai.jpg'],
      [/바닷가|모래|일몰|야경|휴양|여름|해수욕/, '/news/city/yantai-moonbay.jpg'],
      [/개발|경제|기업|투자|산업|공장|건설|도시|정책|교통|지하철|도로|부동산/, '/news/city/yantai-bay.jpg'],
    ],
  },
  칭다오: {
    default: '/news/city/qingdao-zhanqiao.jpg',
    rules: [
      [/항만|항구|선박|화물|컨테이너|여객|해운|통관|수출|수입|무역|페리|크루즈|부두/, '/news/city/qingdao-port.jpg'],
      [/학교|대학|학생|입학|교육|유치원|어린이|수능|시험|교사/, '/news/city/qingdao-university.jpg'],
      [/맥주|음식|축제|문화|관광|명소|해변|바다|여름|휴가|여행|공원/, '/news/city/qingdao-brewery.jpg'],
      [/개발|경제|기업|투자|산업|공장|건설|도시|정책|부동산|집값|교통|지하철|도로/, '/news/city/qingdao-buildings.jpg'],
    ],
  },
  웨이하이: {
    default: '/news/city/weihai-gate.jpg',
    rules: [],
  },
};

/** 도시(연태·청도) 기사에 넣을 사진 — 기사 내용에 맞는 명소 사진, 도시가 아니면 undefined */
export function cityNewsPhoto(city?: string | null, text = ''): string | undefined {
  const key = cityOf(city)?.key ?? cityInText(text)?.key;
  const set = key ? PHOTOS[key] : undefined;
  if (!set) return undefined;
  return set.rules.find(([re]) => re.test(text))?.[1] ?? set.default;
}
