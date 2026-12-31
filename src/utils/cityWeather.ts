// 회원이 가입한 도시의 지금 날씨 (Open-Meteo, 무료·키 없음). 지역이 없거나 모르는 도시면 연태
import { useEffect, useState } from 'react';
import { cityOf } from './region';

// 도시 좌표 (region.ts CITIES 의 key 기준)
const COORDS: Record<string, [number, number]> = {
  대련: [38.91, 121.61], 베이징: [39.90, 116.40], 상하이: [31.23, 121.47], 선양: [41.80, 123.43],
  칭다오: [36.07, 120.38], 옌타이: [37.46, 121.45], 웨이하이: [37.51, 122.12], 광저우: [23.13, 113.26],
  심천: [22.54, 114.06], 우한: [30.59, 114.31], 톈진: [39.13, 117.20], 청두: [30.66, 104.06],
  쑤저우: [31.30, 120.58], 우시: [31.49, 120.31], 난징: [32.06, 118.80], 항저우: [30.27, 120.15],
  옌지: [42.89, 129.51], 옌볜: [42.89, 129.51], 시안: [34.34, 108.94],
};
const DEFAULT_CITY = '옌타이';
// 화면에 보이는 이름 (사이트에서 흔히 쓰는 이름)
const LABEL: Record<string, string> = { 옌타이: '연태', 베이징: '북경', 상하이: '상해', 칭다오: '청도', 웨이하이: '위해', 선양: '심양' };

export interface CityWeather { city: string; temp: number; max: number; min: number; code: number }

export function weatherDesc(code: number) {
  if (code === 0) return '맑음';
  if (code <= 2) return '구름조금';
  if (code === 3) return '흐림';
  if (code === 45 || code === 48) return '안개';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return '눈';
  if (code >= 95) return '뇌우';
  if (code >= 51) return code <= 57 ? '이슬비' : '비';
  return '흐림';
}

export function weatherEmoji(code: number) {
  const d = weatherDesc(code);
  return d === '맑음' ? '☀️' : d === '구름조금' ? '⛅' : d === '눈' ? '🌨️' : d === '비' || d === '이슬비' ? '🌧️' : d === '뇌우' ? '⛈️' : d === '안개' ? '🌫️' : '☁️';
}

const CACHE_MS = 30 * 60 * 1000;

export async function fetchCityWeather(region?: string | null): Promise<CityWeather | null> {
  const key = cityOf(region)?.key && COORDS[cityOf(region)!.key] ? cityOf(region)!.key : DEFAULT_CITY;
  const ck = 'sv_cw_' + key;
  try {
    const c = JSON.parse(sessionStorage.getItem(ck) || 'null');
    if (c && Date.now() - c.at < CACHE_MS) return c.w;
  } catch {}
  const [lat, lon] = COORDS[key];
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FShanghai&forecast_days=1`);
    const j = await r.json();
    if (!j?.current) return null;
    const w = {
      city: LABEL[key] || key,
      temp: Math.round(j.current.temperature_2m),
      max: Math.round(j.daily.temperature_2m_max[0]),
      min: Math.round(j.daily.temperature_2m_min[0]),
      code: Number(j.current.weather_code),
    };
    sessionStorage.setItem(ck, JSON.stringify({ at: Date.now(), w }));
    return w;
  } catch { return null; }
}

/** 회원 지역의 지금 날씨 (지역이 바뀌면 다시 불러옴) */
export function useCityWeather(region?: string | null) {
  const [w, setW] = useState<CityWeather | null>(null);
  useEffect(() => { let on = true; fetchCityWeather(region).then(x => on && setW(x)); return () => { on = false; }; }, [region]);
  return w;
}
