// 홈 위쪽 가운데 배너 (컴퓨터): sinaview 학습센터 광고가 5초마다 넘어감
// - 누르면 sinaview 안에서 그 사이트가 열림 (page 이름은 Portal 의 EMBED_SITES 와 같음)
// - 마우스를 올려 두면 멈춤, 아래 점을 누르면 그 광고로
import { useState, useEffect } from 'react';
import { ChevronRight } from 'lucide-react';

interface Ad {
  page: string;
  badge: string;
  title: string;
  description: string;
  image: string;
}

const IMG = (id: string) => `https://images.unsplash.com/${id}?w=600&h=200&fit=crop`;

const ADS: Ad[] = [
  {
    page: 'sat',
    badge: 'SAT',
    title: 'SAT 실전 문제, 한국어 해설로 준비하세요',
    description: '실전 문제 풀이 · 한국어 해설 · sinaview에서 바로 시작',
    image: IMG('photo-1580582932707-520aed937b7b'),
  },
  {
    page: 'toefl',
    badge: 'TOEFL',
    title: 'TOEFL TPO · 스피킹, 한 곳에서 연습',
    description: 'TPO 문제 · 스피킹 자료로 실전처럼 준비',
    image: IMG('photo-1481627834876-b7833e8f5570'),
  },
  {
    page: 'hskstudy',
    badge: 'HSK',
    title: 'HSK 급수별 모의고사로 실력 확인',
    description: '중국어 능력 시험 준비 · 모의고사 · 학습 자료',
    image: IMG('photo-1517309230475-6736d926b979'),
  },
  {
    page: 'schools',
    badge: '입시상담',
    title: '특례 · 해외고 · 조기귀국 입시상담',
    description: '3년·12년 특례 자격 · 대학별 특례 정보 · 체류 일수 계산기',
    image: IMG('photo-1519406596751-0a3ccc4937fe'),
  },
];

export function CenterAdBanner({ onNavigate }: { onNavigate?: (page: string) => void }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);

  useEffect(() => {
    if (hold) return;
    const id = window.setTimeout(() => setI((n) => (n + 1) % ADS.length), 5000);
    return () => window.clearTimeout(id);
  }, [i, hold]);

  const ad = ADS[i];

  return (
    <div className="bg-white py-4">
      <div className="max-w-6xl mx-auto px-4">
        <div
          role="link"
          tabIndex={0}
          onClick={() => onNavigate?.(ad.page)}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate?.(ad.page)}
          onMouseEnter={() => setHold(true)}
          onMouseLeave={() => setHold(false)}
          className="bg-gray-100 border border-gray-200 rounded-lg p-4 cursor-pointer hover:shadow-lg transition-shadow"
        >
          <div className="flex items-center">
            <div className="w-1/4 pr-4">
              <img src={ad.image} alt={ad.title} className="w-full h-20 object-cover rounded" />
            </div>
            <div className="w-3/4 px-4">
              <div className="flex items-center space-x-2 mb-2">
                <span className="text-xs px-2 py-1 bg-green-600 text-white rounded-md font-semibold">{ad.badge}</span>
                <span className="text-xs text-gray-600 font-medium">sinaview 학습센터</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2 leading-tight">{ad.title}</h3>
              <p className="text-sm text-gray-700 leading-relaxed">{ad.description}</p>
            </div>
            <div className="w-auto pl-4">
              <ChevronRight className="w-6 h-6 text-gray-500" />
            </div>
          </div>
          <div className="flex justify-center gap-0.5 mt-3">
            {ADS.map((a, n) => (
              <button
                key={a.page}
                aria-label={`${a.badge} 광고 보기`}
                onClick={(e) => {
                  e.stopPropagation();
                  setI(n);
                }}
                className="p-1"
              >
                <span className={`block w-2 h-2 rounded-full transition-colors duration-300 ${n === i ? 'bg-green-600' : 'bg-gray-300'}`} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
