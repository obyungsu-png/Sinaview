// 학습센터 가로 배너 (홈 맨 위): 시험·입시 사이트를 한 줄로 보여 주고, 누르면 sinaview 안에서 그 사이트를 엶
// - 컴퓨터: 6칸이 한 줄 / 휴대폰: 옆으로 밀어서 보기
// - 페이지 이름(page)은 Portal 의 EMBED_SITES 와 같음
import { ArrowRight } from 'lucide-react';

const ITEMS: { page?: string; kicker: string; name: string; sub: string; color: string; tint: string }[] = [
  { page: 'hskstudy', kicker: '중국어', name: 'HSK', sub: '급수별 모의고사 · 단어', color: '#138a52', tint: '#eaf6f0' },
  { page: 'sat', kicker: '미국 대학', name: 'SAT', sub: '실전 문제 · 한국어 해설', color: '#2f6fd6', tint: '#ebf2fd' },
  { page: 'toefl', kicker: '영어', name: 'TOEFL', sub: 'TPO · 스피킹 자료', color: '#5b4fd6', tint: '#efeefd' },
  { page: 'schools', kicker: '한국 대학 입시', name: '특례/해외고/조기귀국', sub: '입시상담 · 대학별 특례 정보', color: '#d0690b', tint: '#fdf2e6' },
  { page: 'schoolgrades', kicker: '학교 성적', name: '한국학교/국제학교 내신', sub: '내신 · AP · IB 준비', color: '#8a4fc9', tint: '#f4effc' },
  { kicker: '국제 과정', name: 'AP/IB/A-Level', sub: '작업중', color: '#8a94a3', tint: '#f3f4f6' },
];

export function StudyCenterBanner({ onNavigate }: { onNavigate?: (page: string) => void }) {
  return (
    <section className="rounded-2xl bg-white border border-gray-100 shadow-sm px-3 pt-3.5 pb-3 lg:px-5 lg:pt-4 lg:pb-4">
      <div className="flex items-baseline gap-2 px-1">
        <h2 className="text-[16px] lg:text-[18px] font-extrabold text-gray-900 tracking-[-0.02em]">학습센터</h2>
        <span className="text-[12px] lg:text-[13px] text-gray-400">시험 · 입시 준비를 sinaview 안에서</span>
      </div>
      <div className="mt-2.5 lg:mt-3 -mx-3 px-3 lg:mx-0 lg:px-0 flex lg:grid lg:grid-cols-6 gap-2 lg:gap-3 overflow-x-auto lg:overflow-visible snap-x snap-mandatory scroll-px-3 lg:scroll-px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {ITEMS.map((it) => {
          const soon = !it.page;
          return (
            <button
              key={it.name}
              type="button"
              disabled={soon}
              onClick={() => it.page && onNavigate?.(it.page)}
              className={`group relative snap-start shrink-0 w-[40%] min-w-[146px] lg:w-auto lg:min-w-0 min-h-[108px] lg:min-h-[124px] flex flex-col items-start text-left [word-break:keep-all] rounded-2xl px-3.5 pt-3 pb-3 lg:px-4 lg:pt-3.5 transition ${
                soon ? 'cursor-default' : 'hover:brightness-[0.97] active:scale-[0.98]'
              }`}
              style={{ background: it.tint }}
            >
              <span className="text-[11.5px] lg:text-[12px] font-semibold" style={{ color: it.color }}>{it.kicker}</span>
              <span className={`mt-1 text-[15.5px] lg:text-[16.5px] font-extrabold leading-tight tracking-[-0.02em] ${soon ? 'text-gray-500' : 'text-gray-900'}`}>{it.name}</span>
              <span className="mt-auto pt-2 pr-6 text-[11.5px] lg:text-[12.5px] text-gray-500 leading-snug">
                {soon ? <span className="rounded-full bg-white/80 px-2 py-0.5 font-medium text-gray-500">작업중</span> : it.sub}
              </span>
              {!soon && (
                <ArrowRight className="absolute right-3 bottom-3 w-4 h-4 transition group-hover:translate-x-0.5" style={{ color: it.color }} />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
