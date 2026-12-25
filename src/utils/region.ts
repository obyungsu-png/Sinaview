// 회원 지역(도시) — 가입 화면은 '옌타이', 예전 화면들은 '연태'처럼 이름이 달라서 한곳에서 같은 도시로 맞춘다
import { useEffect, useState } from 'react';

export interface City {
  key: string; // 대표 이름 (가입 화면과 같은 이름)
  zh: string;
  names: string[]; // 같은 도시로 보는 이름 (화면마다 쓰는 이름 포함)
  search?: string[]; // 기사 글에서 이 도시를 찾을 때 쓰는 말 (뜻이 겹치는 '상해·선전' 같은 말은 빼고)
}

export const CITIES: City[] = [
  { key: '대련', zh: '大连', names: ['대련', '다롄', 'dalian'], search: ['다롄'] },
  { key: '베이징', zh: '北京', names: ['베이징', '북경', 'beijing'], search: ['베이징'] },
  { key: '상하이', zh: '上海', names: ['상하이', '상해', 'shanghai'], search: ['상하이'] },
  { key: '선양', zh: '沈阳', names: ['선양', '심양', 'shenyang'], search: ['선양'] },
  { key: '칭다오', zh: '青岛', names: ['칭다오', '청도', 'qingdao'], search: ['칭다오'] },
  { key: '옌타이', zh: '烟台', names: ['옌타이', '연태', 'yantai'], search: ['옌타이'] },
  { key: '웨이하이', zh: '威海', names: ['웨이하이', '위해', 'weihai'], search: ['웨이하이'] },
  { key: '광저우', zh: '广州', names: ['광저우', 'guangzhou'], search: ['광저우'] },
  { key: '심천', zh: '深圳', names: ['심천', '선전', 'shenzhen'], search: ['심천'] },
  { key: '우한', zh: '武汉', names: ['우한', 'wuhan'], search: ['우한'] },
  { key: '톈진', zh: '天津', names: ['톈진', '천진', 'tianjin'], search: ['톈진'] },
  { key: '청두', zh: '成都', names: ['청두', '성도', 'chengdu'], search: ['청두'] },
  { key: '쑤저우', zh: '苏州', names: ['쑤저우', '소주', 'suzhou'], search: ['쑤저우'] },
  { key: '우시', zh: '无锡', names: ['우시', '무석', 'wuxi'] },
  { key: '난징', zh: '南京', names: ['난징', '남경', 'nanjing'], search: ['난징'] },
  { key: '항저우', zh: '杭州', names: ['항저우', '항주', 'hangzhou'], search: ['항저우'] },
  { key: '옌지', zh: '延吉', names: ['옌지', '연길', 'yanji'], search: ['옌지'] },
  { key: '옌볜', zh: '延边', names: ['옌볜', '연변', 'yanbian'], search: ['옌볜'] },
  { key: '시안', zh: '西安', names: ['시안', '서안', 'xian'] },
];

const norm = (s: string) => s.trim().toLowerCase();

/** 어떤 이름이든 그 도시 정보 (모르면 undefined) */
export function cityOf(name?: string | null): City | undefined {
  if (!name) return undefined;
  const n = norm(name);
  return CITIES.find((c) => c.zh === name.trim() || c.names.some((x) => norm(x) === n));
}

/** 두 이름이 같은 도시인지 */
export const sameCity = (a?: string | null, b?: string | null) => {
  const ca = cityOf(a);
  return !!ca && ca === cityOf(b);
};

/** 화면에 있는 이름 목록 중 회원 지역과 같은 도시의 이름 (예: 회원 '옌타이' → 목록의 '연태') */
export function pickCityName(names: string[], region?: string | null): string | undefined {
  return names.find((n) => sameCity(n, region));
}

/** 기사 글에서 도시 찾기 (중국어 이름이나 뜻이 겹치지 않는 한국어 이름) */
export function cityInText(text: string): City | undefined {
  return CITIES.find((c) => text.includes(c.zh) || (c.search ?? []).some((s) => text.includes(s)));
}

const USER_EVENT = 'sv-user-change';

/** 로그인·로그아웃 때 부름 → 지역을 쓰는 화면이 바로 바뀜 */
export const notifyUserChange = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(USER_EVENT));
};

const readRegion = (): string | undefined => {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null')?.region || undefined;
  } catch {
    return undefined;
  }
};

/** 로그인한 회원의 지역 (가입 때 고른 이름 그대로, 예: '옌타이') */
export function useUserRegion(): string | undefined {
  const [region, setRegion] = useState(readRegion);
  useEffect(() => {
    const on = () => setRegion(readRegion());
    window.addEventListener(USER_EVENT, on);
    window.addEventListener('storage', on);
    return () => {
      window.removeEventListener(USER_EVENT, on);
      window.removeEventListener('storage', on);
    };
  }, []);
  return region;
}
