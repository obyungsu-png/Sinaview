// 틀린 문제 · 즐겨찾기 모아 보기 (상단 메뉴 '틀린문제' / '즐겨찾기')
// - 필기시험 · 만점 교육(문제은행 + 실전 모의고사) · 학법 감점에서 틀리거나 별표한 문제를 한곳에 모음
// - 문제마다 어디서 왔는지(과정 · 장/주제/회차) 표시, 과정별로 골라 보기, 한 문제씩 또는 과정별로 지우기
// - 만점 교육·학법 감점 안의 '틀린 문제만' · '즐겨찾기' 버튼도 이 화면을 그 과정만 골라서 보여 줌
// - 기록은 utils/driverLicenseRecords 그대로 사용 (틀린 문제 지우기 = 맞힌 것으로 기록, 즐겨찾기 지우기 = 별표 해제)
import { useEffect, useMemo, useState } from 'react';
import {
  BackButton,
  ExplanationBox,
  LevelSwitch,
  LoadingState,
  PracticeQuiz,
  QuestionCard,
  registerImageSizes,
  shuffle,
  useDriverLicenseData,
  useMjLevel,
  type DLQuestion,
} from './DriverLicenseQuiz';
import { getFavorites, getWrongMap, recordAnswers, setFavorites, useDriverLicenseRecords } from '../utils/driverLicenseRecords';

export type ReviewKind = 'wrong' | 'fav';
export type ReviewSource = 'written' | 'mj' | 'xf';

const SOURCES: { key: ReviewSource; label: string; color: string; bg: string }[] = [
  { key: 'written', label: '필기시험', color: '#2a8bc9', bg: '#eef7fe' },
  { key: 'mj', label: '만점 교육', color: '#b9560e', bg: '#fff3e0' },
  { key: 'xf', label: '학법 감점', color: '#2e7d4f', bg: '#eaf7ef' },
];
const SOURCE_OF: Record<ReviewSource, (typeof SOURCES)[number]> = Object.fromEntries(SOURCES.map((s) => [s.key, s])) as never;

type Topic = { c: number; title: string };
type Entry = { q: DLQuestion; source: ReviewSource; where: string };

// 만점 교육 · 학법 감점 자료는 각 화면과 같은 파일을 불러옴 (이미 불러왔으면 바로 씀)
type ExtraData = { mj: Entry[]; xf: Entry[] };
let extraCache: ExtraData | null = null;
let extraPending: Promise<ExtraData> | null = null;

function loadExtra(): Promise<ExtraData> {
  if (extraCache) return Promise.resolve(extraCache);
  if (!extraPending) {
    extraPending = Promise.all([
      import('../data/driverLicenseManjeom.json'),
      import('../data/driverLicenseManjeomReal.json'),
      import('../data/driverLicenseXuefa.json'),
    ])
      .then(([m, r, x]) => {
        const mj = m.default as unknown as { topics: Topic[]; questions: DLQuestion[]; imgSize?: Record<string, [number, number]> };
        const real = r.default as unknown as { exams: { title: string; questions: DLQuestion[] }[]; imgSize?: Record<string, [number, number]> };
        const xf = x.default as unknown as { topics: Topic[]; questions: DLQuestion[]; imgSize?: Record<string, [number, number]> };
        if (mj.imgSize) registerImageSizes(mj.imgSize);
        if (real.imgSize) registerImageSizes(real.imgSize);
        if (xf.imgSize) registerImageSizes(xf.imgSize);
        const mjTopic = new Map(mj.topics.map((t) => [t.c, t.title]));
        const xfTopic = new Map(xf.topics.map((t) => [t.c, t.title]));
        extraCache = {
          mj: [
            ...real.exams.flatMap((e) => e.questions.map((q) => ({ q, source: 'mj' as const, where: e.title }))),
            ...mj.questions.map((q) => ({ q, source: 'mj' as const, where: `문제은행 · ${mjTopic.get(q.c) ?? '기타'}` })),
          ],
          xf: xf.questions.map((q) => ({ q, source: 'xf' as const, where: xfTopic.get(q.c) ?? '법규학습은행' })),
        };
        return extraCache;
      })
      .catch((err) => {
        extraPending = null;
        throw err;
      });
  }
  return extraPending;
}

function useAllEntries() {
  const { data, failed: writtenFailed } = useDriverLicenseData();
  const [extra, setExtra] = useState<ExtraData | null>(extraCache);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (extra) return;
    let alive = true;
    loadExtra()
      .then((d) => alive && setExtra(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [extra]);
  const entries = useMemo(() => {
    if (!data || !extra) return null;
    const chapter = new Map(data.chapters.map((c) => [c.id, c.title]));
    const written: Entry[] = data.questions.map((q) => ({ q, source: 'written', where: `제${q.c}장 ${chapter.get(q.c) ?? ''}`.trim() }));
    return [...written, ...extra.mj, ...extra.xf];
  }, [data, extra]);
  return { entries, failed: failed || writtenFailed };
}

const PAGE = 20;

export function ReviewHub({
  kind,
  source: fixedSource,
  onBack,
  backLabel,
  breadcrumb,
  onVocabTest,
  includeWritten = false,
}: {
  kind: ReviewKind;
  /** 만점 교육·학법 감점 안에서 열 때: 그 과정만 보여 줌 */
  source?: ReviewSource;
  includeWritten?: boolean;
  onBack?: () => void;
  backLabel?: string;
  breadcrumb?: string;
  onVocabTest?: (questions: DLQuestion[]) => void;
}) {
  const { entries, failed } = useAllEntries();
  const records = useDriverLicenseRecords();
  const [version, setVersion] = useState(0);
  const [filter, setFilter] = useState<ReviewSource | 'all'>(fixedSource ?? 'all');
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);
  const [retry, setRetry] = useState<{ questions: DLQuestion[]; key: number } | null>(null);
  const [level, setLevel] = useMjLevel();
  const isWrong = kind === 'wrong';

  const wrong = useMemo(() => getWrongMap(), [version, records.version, retry]);
  const favorites = useMemo(() => getFavorites(), [version, records.version, retry]);

  // 이 화면에 모인 문제 (즐겨찾기는 최근에 별표한 문제부터)
  const all = useMemo(() => {
    if (!entries) return [];
    if (isWrong) return entries.filter((e) => e.q.id in wrong);
    const byId = new Map(entries.map((e) => [e.q.id, e]));
    return [...favorites].reverse().map((id) => byId.get(id)).filter((e): e is Entry => !!e);
  }, [entries, isWrong, wrong, favorites]);

  const counts = useMemo(() => {
    const out: Record<ReviewSource, number> = { written: 0, mj: 0, xf: 0 };
    for (const e of all) out[e.source] += 1;
    return out;
  }, [all]);

  const items = filter === 'all' ? all : all.filter((e) => e.source === filter || (includeWritten && filter === 'mj' && e.source === 'written'));
  useEffect(() => setLimit(PAGE), [filter]);

  const title = isWrong ? '틀린 문제' : '즐겨찾기';
  const crumb = breadcrumb ?? `홈 > ${isWrong ? '틀린문제' : '즐겨찾기'}`;
  const filterLabel = filter === 'all' ? '전체' : SOURCE_OF[filter].label;

  if (!entries) return <LoadingState failed={failed} onBack={onBack ?? (() => window.location.reload())} />;

  if (retry) {
    return (
      <PracticeQuiz
        key={retry.key}
        questions={retry.questions}
        title={`${filterLabel} · ${title} 다시 풀기`}
        breadcrumb={crumb}
        onBack={() => setRetry(null)}
        backLabel={`${title} 목록으로 돌아가기`}
      />
    );
  }

  const removeOne = (q: DLQuestion) => {
    if (isWrong) recordAnswers([{ id: q.id, selected: q.a, correct: true }]);
    else setFavorites(getFavorites().filter((id) => id !== q.id));
    setVersion((v) => v + 1);
  };
  const clearList = () => {
    if (!items.length) return;
    const where = filter === 'all' ? '모든 과정의' : `${filterLabel}의`;
    if (!window.confirm(`${where} ${title} ${items.length}개를 모두 지울까요?\n지운 기록은 되돌릴 수 없어요.`)) return;
    if (isWrong) recordAnswers(items.map(({ q }) => ({ id: q.id, selected: q.a, correct: true })));
    else {
      const drop = new Set(items.map((e) => e.q.id));
      setFavorites(getFavorites().filter((id) => !drop.has(id)));
    }
    setVersion((v) => v + 1);
  };

  const questions = items.map((e) => e.q);
  const hasChinese = items.some((e) => e.q.ko);
  const reviewLevel = level === 1 ? 1 : 2;
  const chips: { key: ReviewSource | 'all'; label: string; count: number }[] = fixedSource
    ? []
    : [{ key: 'all', label: '전체', count: all.length }, ...SOURCES.map((s) => ({ key: s.key, label: s.label, count: counts[s.key] }))];

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-5 py-8 sm:py-12">
      {onBack && <BackButton onClick={onBack} label={backLabel ?? '돌아가기'} />}
      <div className="text-sm text-gray-400 mb-6">
        현재위치: {crumb}
        {fixedSource && (
          <>
            <span className="mx-1">&gt;</span>
            <strong className="text-gray-700">{title}</strong>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-2">
        <h1 className="text-2xl font-bold text-[#2c3e50] mr-auto">
          {isWrong ? <i className="fa-solid fa-circle-xmark mr-2 text-[#e74c3c]"></i> : <i className="fa-solid fa-star mr-2 text-[#f1b10f]"></i>}
          {fixedSource ? `${SOURCE_OF[fixedSource].label} ` : ''}
          {title} {items.length}개
        </h1>
        {hasChinese && <LevelSwitch level={level} onChange={setLevel} size="sm" />}
      </div>
      <p className="text-sm text-gray-500 mb-5">
        {isWrong
          ? '필기시험 · 만점 교육 · 학법 감점에서 틀린 문제가 모두 모여요. 다시 풀어서 맞혀도 목록에 남으니 반복해서 풀고, 다 익힌 문제는 [지우기]로 빼 주세요.'
          : '풀이 화면에서 별표(★)를 누른 문제가 모두 모여요. 별표를 다시 누르면 목록에서 빠져요.'}
      </p>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-5">
          {chips.map((c) => {
            const active = filter === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setFilter(c.key)}
                className={`px-3.5 py-1.5 rounded-full border text-sm ${
                  active ? 'bg-[#37a7f0] border-[#37a7f0] text-white' : 'bg-white border-gray-300 text-gray-600 hover:border-[#37a7f0] hover:text-[#2a8bc9]'
                }`}
              >
                {c.label} <span className={active ? 'text-white/80' : 'text-gray-400'}>{c.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {items.length > 0 && (
        <div className="mb-6 p-4 rounded-xl border border-[#bfe2fa] bg-[#eef7fe] flex flex-wrap items-center gap-2">
          <span className="mr-auto text-[15px] text-gray-700">
            {filterLabel} <b>{items.length}문제</b>를 다시 풀어 보세요.
          </span>
          <button onClick={() => setRetry({ questions, key: Date.now() })} className="px-4 py-2 rounded-lg text-[15px] text-white bg-[#37a7f0] hover:bg-[#2a8bc9]">
            {isWrong ? '틀린 문제 다시 풀기' : '전체 풀기'}
          </button>
          <button
            onClick={() => setRetry({ questions: shuffle(questions), key: Date.now() })}
            className="px-4 py-2 rounded-lg text-[15px] border border-gray-300 bg-white text-gray-700 hover:border-[#37a7f0] hover:text-[#2a8bc9]"
          >
            랜덤으로 풀기
          </button>
          {onVocabTest && (
            <button
              onClick={() => onVocabTest(questions)}
              className="px-4 py-2 rounded-lg text-[15px] border border-[#37a7f0] text-[#2a8bc9] bg-white hover:bg-[#eef7fe]"
            >
              📘 단어 시험
            </button>
          )}
          <button onClick={clearList} className="px-2 py-2 text-sm text-gray-500 hover:text-[#e74c3c]">
            <i className="fa-regular fa-trash-can mr-1"></i>
            {filter === 'all' ? '모두 지우기' : `${filterLabel} 모두 지우기`}
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-5 py-12 text-center text-gray-500">
          {isWrong ? (
            '틀린 문제가 없어요. 잘하고 있어요!'
          ) : (
            <>
              아직 즐겨찾기한 문제가 없어요. 풀이 화면 오른쪽 위의
              <i className="fa-regular fa-star mx-1 text-[#f1b10f]"></i>
              (별표)를 누르면 여기에 모여요.
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {items.slice(0, limit).map((e, i) => {
            const s = SOURCE_OF[e.source];
            const expanded = isWrong || open === e.q.id;
            return (
              <article key={e.q.id} className="p-4 sm:p-5 border border-gray-200 rounded-xl bg-white">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ color: s.color, background: s.bg }}>
                    {s.label}
                  </span>
                  <span className="text-xs text-gray-500 truncate mr-auto">{e.where}</span>
                  {isWrong ? (
                    <button
                      type="button"
                      onClick={() => removeOne(e.q)}
                      className="shrink-0 text-xs px-2.5 py-1 rounded-full border border-gray-200 text-gray-500 hover:border-[#e74c3c] hover:text-[#e74c3c]"
                    >
                      <i className="fa-solid fa-xmark mr-1"></i>지우기
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => removeOne(e.q)}
                      aria-label="즐겨찾기 해제"
                      title="즐겨찾기 해제"
                      className="shrink-0 w-8 h-8 rounded-full text-[#f1b10f] hover:bg-[#fff8e1]"
                    >
                      <i className="fa-solid fa-star"></i>
                    </button>
                  )}
                </div>
                {expanded ? (
                  <>
                    <QuestionCard q={e.q} label={`${i + 1}.`} selected={isWrong ? [wrong[e.q.id]] : []} reveal level={e.q.ko ? reviewLevel : undefined} />
                    <ExplanationBox q={e.q} selected={isWrong ? wrong[e.q.id] : undefined} level={e.q.ko ? reviewLevel : undefined} />
                    {!isWrong && (
                      <button type="button" onClick={() => setOpen(null)} className="mt-3 text-sm text-gray-500 hover:text-[#2a8bc9]">
                        접기 <i className="fa-solid fa-chevron-up ml-1"></i>
                      </button>
                    )}
                  </>
                ) : (
                  <button type="button" onClick={() => setOpen(e.q.id)} className="w-full text-left group">
                    <p className="text-[15px] text-gray-800 leading-relaxed">
                      {i + 1}. {e.q.ko?.q ?? e.q.q}
                    </p>
                    <span className="mt-1 inline-block text-sm text-[#2a8bc9] group-hover:underline">
                      정답·해설 보기 <i className="fa-solid fa-chevron-down ml-1"></i>
                    </span>
                  </button>
                )}
              </article>
            );
          })}
          {items.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((n) => n + PAGE)}
              className="py-3 rounded-xl border border-gray-300 text-gray-600 hover:border-[#37a7f0] hover:text-[#2a8bc9]"
            >
              더 보기 ({items.length - limit}문제 남음)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
