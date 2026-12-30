// 연태·청도 소식 사진: 기사 내용(분위기)에 맞는 그 도시의 명소 사진을 고른다
// 사진 출처: Wikimedia Commons (CC BY-SA / CC BY), public/news/city/ 에 저장
import { cityInText, cityOf } from './region';

interface CityPhotos {
  default: string;
  rules: [RegExp, string[]][]; // 맞는 분위기의 사진 후보 (여러 장이면 글마다 돌아가며)
  pool: string[]; // 규칙에 안 맞는 기사용 — 같은 도시 기사끼리 사진이 겹치지 않게 돌아가며
}

const PHOTOS: Record<string, CityPhotos> = {
  옌타이: {
    default: '/news/city/yantai-bay.jpg',
    rules: [
      [/항만|항구|선박|화물|여객|해운|검사|통관|수출|수입|무역|페리|크루즈|부두/, ['/news/city/yantai-port.jpg']],
      [/학교|대학|학생|입학|교육|유치원|어린이|수능|시험|교사|취업|채용/, ['/news/city/yantai-university.jpg']],
      [/관광|축제|명소|문화|유적|전통|해변|바다|사과|체리|와인|포도|음식|시장|공원|역사|거리|박물관|사찰|호텔|펑라이|蓬莱/, ['/news/city/yantai-penglai.jpg', '/news/city/yantai-penglai2.jpg', '/news/city/yantai-changyu.jpg', '/news/city/yantai-oldcity.jpg', '/news/city/yantai-moonbay.jpg', '/news/city/yantai-goldenbeach.jpg']],
      [/바닷가|모래|일몰|야경|휴양|여름|해수욕|해안|산책/, ['/news/city/yantai-moonbay.jpg', '/news/city/yantai-goldenbeach.jpg', '/news/city/yantai-coast.jpg']],
      [/산|등산|자연|생태|농업|농촌|과일/, ['/news/city/yantai-kunyu.jpg']],
      [/개발|경제|기업|투자|산업|공장|건설|도시|정책|교통|지하철|도로|부동산|주거|재생|정비/, ['/news/city/yantai-bay.jpg', '/news/city/yantai-coast.jpg', '/news/city/yantai-oldcity.jpg']],
    ],
    pool: [
      '/news/city/yantai-bay.jpg',
      '/news/city/yantai-coast.jpg',
      '/news/city/yantai-goldenbeach.jpg',
      '/news/city/yantai-penglai.jpg',
      '/news/city/yantai-penglai2.jpg',
      '/news/city/yantai-changyu.jpg',
      '/news/city/yantai-oldcity.jpg',
      '/news/city/yantai-kunyu.jpg',
      '/news/city/yantai-moonbay.jpg',
      '/news/city/yantai-port.jpg',
      '/news/city/yantai-university.jpg',
    ],
  },
  칭다오: {
    default: '/news/city/qingdao-zhanqiao.jpg',
    rules: [
      [/항만|항구|선박|화물|컨테이너|여객|해운|통관|수출|수입|무역|페리|크루즈|부두/, ['/news/city/qingdao-port.jpg']],
      [/학교|대학|학생|입학|교육|유치원|어린이|수능|시험|교사|취업|채용/, ['/news/city/qingdao-university.jpg']],
      [/야경|불꽃|밤|콘서트|페스티벌/, ['/news/city/qingdao-night.jpg', '/news/city/qingdao-sailing.jpg']],
      [/맥주|음식|축제|문화|관광|명소|해변|바다|여름|휴가|여행|공원|교회|건축|역사|거리/, ['/news/city/qingdao-brewery.jpg', '/news/city/qingdao-cathedral.jpg', '/news/city/qingdao-zhanqiao.jpg', '/news/city/qingdao-may4th.jpg', '/news/city/qingdao-sailing.jpg']],
      [/개발|경제|기업|투자|산업|공장|건설|도시|정책|부동산|집값|교통|지하철|도로/, ['/news/city/qingdao-buildings.jpg', '/news/city/qingdao-zhanqiao.jpg', '/news/city/qingdao-sailing.jpg']],
    ],
    pool: [
      '/news/city/qingdao-zhanqiao.jpg',
      '/news/city/qingdao-buildings.jpg',
      '/news/city/qingdao-brewery.jpg',
      '/news/city/qingdao-port.jpg',
      '/news/city/qingdao-university.jpg',
      '/news/city/qingdao-may4th.jpg',
      '/news/city/qingdao-cathedral.jpg',
      '/news/city/qingdao-sailing.jpg',
      '/news/city/qingdao-night.jpg',
    ],
  },
  웨이하이: {
    default: '/news/city/weihai-gate.jpg',
    rules: [
      [/항만|항구|선박|여객|해운|통관|수출|수입|무역|페리|크루즈|부두/, ['/news/city/weihai-island.jpg']],
      [/관광|축제|명소|문화|유적|전통|해변|바다|여름|휴가|여행|공원|섬|류궁도|류궁/, ['/news/city/weihai-gate.jpg', '/news/city/weihai-liugong.jpg', '/news/city/weihai-island.jpg', '/news/city/weihai-headland.jpg', '/news/city/weihai-bay.jpg']],
      [/바닷가|모래|일몰|야경|휴양|해수욕|해안|산책/, ['/news/city/weihai-bay.jpg', '/news/city/weihai-headland.jpg']],
    ],
    pool: [
      '/news/city/weihai-gate.jpg',
      '/news/city/weihai-bay.jpg',
      '/news/city/weihai-headland.jpg',
      '/news/city/weihai-liugong.jpg',
      '/news/city/weihai-island.jpg',
    ],
  },
};

// 글 내용으로 사진을 고르게 (같은 글은 늘 같은 사진, 다른 글은 다른 사진)
const pickByText = (list: string[], text: string) => {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return list[h % list.length];
};

/** 도시(연태·청도·웨이하이) 기사에 넣을 사진 — 기사 내용에 맞는 명소 사진, 도시가 아니면 undefined */
export function cityNewsPhoto(city?: string | null, text = ''): string | undefined {
  const key = cityOf(city)?.key ?? cityInText(text)?.key;
  const set = key ? PHOTOS[key] : undefined;
  if (!set) return undefined;
  const rule = set.rules.find(([re]) => re.test(text))?.[1];
  return pickByText(rule?.length ? rule : set.pool.length ? set.pool : [set.default], text);
}

// 기사 주제(키워드)에 맞는 사진 — 중국소식·증권 AI 기사용 (public/news/topic/)
// 앞쪽 규칙이 우선순위 높음
const TOPIC_RULES: [RegExp, string][] = [
  // 증시·주식
  [/주식|증시|지수|상장|공모|IPO|A주|증권|채권|펀드|주가|시가총액|코스피|나스닥|다우|沪指|A股|创业板|科创板|上证|深证|港股|美股|股市|股票|大盘/, '/news/topic/stock.jpg'],
  // 금·귀금속
  [/금값|금 가격|금 시세|귀금속|금괴|국제 금|黄金|金价|金条/, '/news/topic/gold.jpg'],
  // 석유·에너지
  [/유가|원유|석유|정유|LNG|천연가스|태양광|풍력|수소|원자력|핵발전|석탄|전력|油价|原油|天然气|光伏|风电|储能|氢能|核电/, '/news/topic/oil.jpg'],
  // 전기차·자동차
  [/전기차|신에너지차|자동차|배터리|충전소|자율주행|BYD|비야디|테슬라|新能源车|电动车|充电|车企|以旧换新/, '/news/topic/ev.jpg'],
  // AI·반도체·기술
  [/AI|인공지능|반도체|웨이퍼|로봇|휴머노이드|대형언어모델|LLM|데이터센터|클라우드|알고리즘|딥시크|DeepSeek|芯片|人工智能|机器人|算力|半导体|大模型/, '/news/topic/tech.jpg'],
  // 5G·통신
  [/5G|6G|통신망|기지국|광케이블|通信|基站/, '/news/topic/digital.jpg'],
  // 금융·은행·금리
  [/금리|인민은행|대출|예금|은행|위안화|환율|통화정책|지준율|LPR|MLF|보험|디지털위안|央行|降息|降准|贷款|存款|汇率|人民币|金融/, '/news/topic/bank.jpg'],
  // 부동산
  [/부동산|집값|아파트|분양|주택|임대|전세|월세|재개발|토지|楼市|房价|房地产|住房|房贷|公积金/, '/news/topic/realestate.jpg'],
  // 항만·무역
  [/항만|항구|컨테이너|선박|화물|수출|수입|무역|통상|관세|페리|크루즈|부두|물류|港口|集装箱|出口|进口|贸易|关税|航运|物流/, '/news/topic/port.jpg'],
  // 교통·철도·항공
  [/고속철|철도|지하철|기차|열차|버스|택시|교통|노선|도로|고속도로|항공|공항|운행|高铁|铁路|地铁|交通|航班|机场/, '/news/topic/train.jpg'],
  // 교육
  [/교육|학교|대학|입시|수능|학생|유치원|교사|수업|학원|입학|장학|考研|高考|大学|学校|教育|学生|留学/, '/news/topic/education.jpg'],
  // 의료·건강
  [/병원|의료|건강|백신|감염|독감|바이러스|질병|의사|수술|보건|医疗|医院|健康|疫苗|流感|医保/, '/news/topic/health.jpg'],
  // 농업·식량
  [/농업|농민|곡물|쌀|밀|옥수수|채소|과일|수산|양식|어업|축산|돼지|식량|丰收|农业|粮食|蔬菜|水果|养殖/, '/news/topic/agriculture.jpg'],
  // 스포츠
  [/축구|농구|야구|배구|올림픽|스포츠|선수|대회|월드컵|亚运|奥运|足球|篮球|比赛|运动员/, '/news/topic/sports.jpg'],
  // 날씨·환경
  [/태풍|폭우|홍수|가뭄|한파|폭염|날씨|기온|대기오염|미세먼지|환경|기후|탄소|오염|台风|暴雨|洪水|寒潮|高温|天气|污染|气候|环保/, '/news/topic/environment.jpg'],
  // 관광·문화·전통
  [/관광|축제|명소|여행|문화|유적|전통|공연|오페라|경극|민속|박물관|사찰|사원|고궁|景区|旅游|文化|演出|博物馆|非遗|京剧/, '/news/topic/tourism.jpg'],
  // 소비·음식·시장
  [/소비|소비권|쇼핑|음식|식당|요리|명절|설날|춘제|연휴|상권|야시장|배달|커피|맥주|와인|消费|餐饮|美食|购物|夜市|春节|年货|商圈/, '/news/topic/food.jpg'],
  // 정책·정부
  [/정부|정책|국무원|법률|규정|개정|시행|회의|인민대표|양회|당국|규제|보조금|政策|国务院|法规|会议|两会|政府/, '/news/topic/policy.jpg'],
];

/** 기사 주제(키워드)에 맞는 사진 — 없으면 undefined */
export function topicNewsPhoto(text = ''): string | undefined {
  if (!text) return undefined;
  return TOPIC_RULES.find(([re]) => re.test(text))?.[1];
}

/** AI 기사 사진 선택: 도시 명소(연태·청도·웨이하이) 우선, 없으면 주제 사진 */
export function newsPhoto(city: string | null | undefined, text = ''): string | undefined {
  return cityNewsPhoto(city, text) ?? topicNewsPhoto(text);
}
