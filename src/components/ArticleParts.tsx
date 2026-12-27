// AI 기사 공통 부분: 핵심 요약 상자 · 출처 상자 (중국소식 상세, 증권 기사 창에서 같이 씀)
// 순서: 제목 → 핵심 요약 → 기사 내용 → 출처
import { ExternalLink } from 'lucide-react';

export interface KeyPoint {
  label: string;
  text: string;
}

// 예전 기사(핵심 요약 항목이 없는 것)는 요약 문장을 나눠 항목으로 씀
function pointsOf(keyPoints: KeyPoint[] | undefined, summary: string | undefined): KeyPoint[] {
  if (keyPoints?.length) return keyPoints;
  return (summary || '')
    .split(/(?<=[.!?다요])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 4)
    .map((text) => ({ label: '', text }));
}

export function KeyPointsBox({ keyPoints, summary }: { keyPoints?: KeyPoint[]; summary?: string }) {
  const points = pointsOf(keyPoints, summary);
  if (!points.length) return null;
  return (
    <section className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/60 px-5 py-4">
      <h2 className="text-[16px] font-bold text-slate-800">핵심 요약</h2>
      <ul className="mt-2.5 list-disc pl-5 space-y-1.5 text-[15px] text-slate-800 leading-relaxed marker:text-slate-500">
        {points.map((p, i) => (
          <li key={i}>
            {p.label && <b className="font-bold">{p.label}</b>}
            {p.label && ': '}
            {p.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

const fullDate = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  if (!d || !Number.isFinite(d.getTime())) return '';
  const c = new Date(d.getTime() + 8 * 3600 * 1000); // 중국 시간
  return `${c.getUTCFullYear()}.${c.getUTCMonth() + 1}.${c.getUTCDate()}`;
};

/** 출처: 언론사(원문 이름) · 원문 제목 · 날짜 · 원문 링크 + AI 작성 안내 */
export function SourceBox({
  source,
  sourceOriginal,
  originalTitle,
  url,
  date,
  note,
}: {
  source: string;
  sourceOriginal?: string;
  originalTitle?: string;
  url?: string;
  date?: string;
  note: string;
}) {
  const name = sourceOriginal && sourceOriginal !== source ? `${source} (${sourceOriginal})` : source;
  return (
    <div className="mt-6 rounded-xl bg-gray-50 px-4 py-3.5 text-[13px] text-gray-600 leading-relaxed">
      <div className="font-semibold text-gray-800">출처</div>
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-gray-400">언론사</dt>
        <dd className="text-gray-800">{name}</dd>
        {originalTitle && (
          <>
            <dt className="text-gray-400">원문 제목</dt>
            <dd className="text-gray-800 break-words">{originalTitle}</dd>
          </>
        )}
        {fullDate(date) && (
          <>
            <dt className="text-gray-400">보도일</dt>
            <dd className="text-gray-800">{fullDate(date)}</dd>
          </>
        )}
      </dl>
      {url && /^https?:\/\//.test(url) && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-blue-600 font-medium">
          원문 보기 <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
      <p className="mt-2 text-[12px] text-gray-400">{note}</p>
    </div>
  );
}
