import { useState, useEffect } from 'react';
import { Cloud, CloudRain, CloudSnow, CloudFog, CloudLightning, Sun } from 'lucide-react';
import { Card } from './ui/card';

/*
 * 중국 날씨 — 실제 날씨(Open-Meteo, 무료·키 없음)
 * 연태가 기준 도시(맨 앞), 나머지는 주요 도시. 3초마다 다음 도시로 넘어감
 * 아침 브리핑(서버 WEATHER_CITIES)과 같은 도시 순서
 */
const CITIES = [
  { name: '연태', lat: 37.46, lon: 121.45 },
  { name: '북경', lat: 39.90, lon: 116.40 },
  { name: '상해', lat: 31.23, lon: 121.47 },
  { name: '청도', lat: 36.07, lon: 120.38 },
  { name: '위해', lat: 37.51, lon: 122.12 },
  { name: '대련', lat: 38.91, lon: 121.61 },
  { name: '심양', lat: 41.80, lon: 123.43 },
  { name: '심천', lat: 22.54, lon: 114.06 },
];

type CityWeather = { name: string; temp: number; high: number; low: number; code: number };

// WMO 날씨 코드 → 한국어·아이콘
function look(code: number) {
  if (code === 0) return { text: '맑음', Icon: Sun, color: 'text-amber-500' };
  if (code <= 2) return { text: '구름조금', Icon: Sun, color: 'text-amber-400' };
  if (code === 3) return { text: '흐림', Icon: Cloud, color: 'text-gray-400' };
  if (code === 45 || code === 48) return { text: '안개', Icon: CloudFog, color: 'text-gray-400' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { text: '눈', Icon: CloudSnow, color: 'text-sky-400' };
  if (code >= 95) return { text: '뇌우', Icon: CloudLightning, color: 'text-violet-500' };
  if (code >= 51) return { text: code <= 57 ? '이슬비' : '비', Icon: CloudRain, color: 'text-blue-500' };
  return { text: '흐림', Icon: Cloud, color: 'text-gray-400' };
}

const CACHE_KEY = 'sv_weather_v1';
const CACHE_MS = 30 * 60 * 1000; // 30분

async function loadWeather(): Promise<CityWeather[]> {
  try {
    const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    if (c && Date.now() - c.at < CACHE_MS && c.list?.length) return c.list;
  } catch {}
  const lat = CITIES.map(c => c.lat).join(',');
  const lon = CITIES.map(c => c.lon).join(',');
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FShanghai&forecast_days=1`,
  );
  const json = await res.json();
  const arr = Array.isArray(json) ? json : [json];
  const list = CITIES.map((city, i) => {
    const d = arr[i];
    if (!d?.current || !d?.daily) return null;
    return {
      name: city.name,
      temp: Math.round(d.current.temperature_2m),
      high: Math.round(d.daily.temperature_2m_max[0]),
      low: Math.round(d.daily.temperature_2m_min[0]),
      code: Number(d.current.weather_code),
    };
  }).filter(Boolean) as CityWeather[];
  if (list.length) sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list }));
  return list;
}

export function WeatherWidget() {
  const [cities, setCities] = useState<CityWeather[]>([]);
  const [failed, setFailed] = useState(false);
  const [currentCityIndex, setCurrentCityIndex] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(true);

  useEffect(() => {
    loadWeather().then(l => (l.length ? setCities(l) : setFailed(true))).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!isAutoPlay || cities.length < 2) return;
    const interval = setInterval(() => {
      setCurrentCityIndex((prev) => (prev + 1) % cities.length);
    }, 3000); // 3초마다 도시 변경
    return () => clearInterval(interval);
  }, [cities.length, isAutoPlay]);

  const pick = (index: number) => {
    setCurrentCityIndex(index);
    setIsAutoPlay(false); // 수동 선택 시 자동 재생 중지
    setTimeout(() => setIsAutoPlay(true), 5000); // 5초 후 다시 자동
  };

  if (!cities.length) {
    return (
      <Card className="p-4 bg-white border border-gray-200">
        <p className="text-sm text-gray-400">{failed ? '날씨 정보를 불러오지 못했어요' : '날씨 불러오는 중…'}</p>
      </Card>
    );
  }

  const currentCity = cities[currentCityIndex] || cities[0];
  const { text, Icon, color } = look(currentCity.code);

  return (
    <Card className="p-4 bg-white border border-gray-200 hover:shadow-lg transition-shadow cursor-pointer">
      <div className="flex items-center justify-between">
        {/* 왼쪽: 날씨 아이콘 · 도시 */}
        <div className="flex items-center space-x-3">
          <Icon className={`w-8 h-8 ${color}`} />
          <div>
            <div className="text-base font-medium text-black">
              {currentCity.name} {text}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">
              {currentCityIndex === 0 ? '기준 도시' : '주요 도시'} · 지금
            </div>
          </div>
        </div>

        {/* 오른쪽: 기온 */}
        <div className="text-right">
          <div className="text-2xl font-normal text-black">{currentCity.temp}°</div>
          <div className="text-xs text-gray-500 mt-0.5">{currentCity.high}° / {currentCity.low}°</div>
        </div>
      </div>

      {/* 주요 도시 한눈에 (누르면 그 도시로) */}
      <div className="flex flex-wrap gap-1.5 mt-3">
        {cities.map((c, index) => (
          <button
            key={c.name}
            onClick={(e) => { e.stopPropagation(); pick(index); }}
            className={`text-[12px] rounded-full px-2.5 py-1 transition-colors ${
              index === currentCityIndex ? 'bg-gray-800 text-white' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
            }`}
            aria-label={`${c.name} 날씨 보기`}
          >
            {c.name} {c.temp}°
          </button>
        ))}
      </div>
    </Card>
  );
}
