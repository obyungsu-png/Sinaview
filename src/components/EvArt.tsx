// 전기차 화면 공통 조각: 차종별 옆모습 그림 · 브랜드 글자(워드마크) · 최신 가격 검색 링크
import { useId } from 'react';
import type { CarType, EvBrand, EvModel } from '../data/autoAds';

// 브랜드 글자 (가짜 로고 대신)
const WORDMARK: Record<string, string> = {
  byd: 'BYD', hyundai: 'HYUNDAI', kia: 'KIA', geely: 'GEELY', tesla: 'TESLA', xiaomi: 'XIAOMI',
  leapmotor: 'LEAPMOTOR', xpeng: 'XPENG', nio: 'NIO', liauto: 'LI AUTO', chery: 'CHERY', zeekr: 'ZEEKR',
};
// 중국 사이트 검색용 브랜드 이름
const BRAND_ZH: Record<string, string> = {
  byd: '比亚迪', hyundai: '现代', kia: '起亚', geely: '吉利', tesla: '特斯拉', xiaomi: '小米',
  leapmotor: '零跑', xpeng: '小鹏', nio: '蔚来', liauto: '理想', chery: '奇瑞', zeekr: '极氪',
};

export const wordmark = (b: EvBrand) => WORDMARK[b.id] ?? b.en.toUpperCase();
export const shortKo = (b: EvBrand) => b.ko.replace(/\(.*\)/, '');
/** 懂车帝(중국 자동차 사이트)에서 이 차의 최신 가격·제원 검색 */
export const carSearchUrl = (b: EvBrand, m: EvModel) =>
  `https://www.dongchedi.com/search?keyword=${encodeURIComponent(`${BRAND_ZH[b.id] ?? b.zh}${m.zh ?? m.name}`)}`;

// 옆모습 (앞이 오른쪽). glassTop~glassBottom 사이에만 기둥을 그림
const ART: Record<CarType, { body: string; glass: string; glassTop: number; glassBottom: number; pillar: number; wheels: [number, number]; r: number; front: number; rear: number }> = {
  세단: {
    body: 'M18 70C18 60 26 56 38 55L70 52C86 36 104 30 128 30L150 30C170 31 184 40 196 52L214 55C224 57 228 62 228 70L228 74C228 77 226 78 223 78L22 78C19 78 18 77 18 74Z',
    glass: 'M80 52C93 40 107 35 126 35L146 35C162 36 173 43 183 52Z',
    glassTop: 35, glassBottom: 52, pillar: 134, wheels: [62, 186], r: 14, front: 220, rear: 20,
  },
  SUV: {
    body: 'M16 70L16 52C16 46 20 43 28 42L58 40C70 23 84 15 104 15L184 15C196 15 202 21 206 33L218 39C226 41 228 47 228 55L228 70C228 74 226 76 222 76L20 76C17 76 16 74 16 70Z',
    glass: 'M66 40C76 26 88 20 104 20L180 20C190 20 196 25 199 36L200 40Z',
    glassTop: 20, glassBottom: 40, pillar: 140, wheels: [62, 186], r: 16, front: 222, rear: 18,
  },
  소형: {
    body: 'M30 72C30 62 36 57 46 56L70 53C84 36 98 30 118 30L162 30C176 30 184 38 190 50L198 56C204 58 206 63 206 70L206 74C206 77 204 78 201 78L34 78C31 78 30 77 30 74Z',
    glass: 'M78 53C89 39 101 35 118 35L158 35C169 35 176 42 181 53Z',
    glassTop: 35, glassBottom: 53, pillar: 128, wheels: [70, 172], r: 13, front: 198, rear: 32,
  },
  MPV: {
    body: 'M14 74L14 52C14 46 18 42 26 41L48 39C60 24 72 20 92 20L198 20C212 20 220 26 222 38L224 50C228 52 230 56 230 62L230 74C230 77 228 78 225 78L18 78C15 78 14 77 14 74Z',
    glass: 'M56 39C65 28 75 25 92 25L196 25C205 25 211 30 213 39Z',
    glassTop: 25, glassBottom: 39, pillar: 142, wheels: [58, 190], r: 15, front: 222, rear: 16,
  },
};

/** 차종을 나타내는 그림 (실제 차 사진이 아님) */
export function CarArt({ type, color, className = '' }: { type: CarType; color: string; className?: string }) {
  const a = ART[type];
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 244 96" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.14" />
        </linearGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#dbeafe" stopOpacity="0.8" />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <path d={a.glass} />
        </clipPath>
      </defs>
      <ellipse cx="122" cy="88" rx="104" ry="5" fill="#0f172a" opacity="0.1" />
      <path d={a.body} fill={color} />
      <path d={a.body} fill={`url(#s${id})`} />
      <path d={a.glass} fill={`url(#g${id})`} />
      <rect x={a.pillar} y={a.glassTop} width="4" height={a.glassBottom - a.glassTop} fill={color} clipPath={`url(#c${id})`} />
      {/* 문 선 · 앞등 · 뒷등 */}
      <line x1={a.pillar + 2} y1={a.glassBottom + 2} x2={a.pillar + 2} y2="70" stroke="#000" strokeOpacity="0.15" strokeWidth="1.2" />
      <rect x={a.front - 9} y={a.glassBottom + 8} width="9" height="3" rx="1.5" fill="#fef9c3" />
      <rect x={a.rear} y={a.glassBottom + 8} width="7" height="3" rx="1.5" fill="#ef4444" opacity="0.9" />
      {a.wheels.map((x) => (
        <g key={x}>
          <circle cx={x} cy="78" r={a.r} fill="#111827" />
          <circle cx={x} cy="78" r={a.r * 0.5} fill="#e5e7eb" />
          <circle cx={x} cy="78" r={a.r * 0.16} fill="#6b7280" />
        </g>
      ))}
    </svg>
  );
}
