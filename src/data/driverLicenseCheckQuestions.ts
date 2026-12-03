// 암기 카드·핵심 내용 인라인 체크 문제
// - 벌점 카드: 「위반 → 몇 점?」 숫자 4지선다
// - 벌금 카드: 「위반 → 벌금 범위?」 숫자 4지선다
// - 그 밖의 카드: 같은 주제의 다른 카드 내용을 오답으로 쓰는 '옳은 내용 고르기'
// - 핵심 내용(소주제): 이미 있는 기출 예시 문제를 그대로 씀 (정답·해설이 공식 정답 기준)
import { FAST_CARDS, type FastCard } from './driverLicenseFastCards';

export type CheckQuestion = {
  id: string;
  prompt: string;
  choices: string[];
  answer: number;
  explain?: string;
  img?: string[];
  kind?: 'choice' | 'judge';
};

// 과목1 문제 은행의 문제 구조(필요한 필드만)
export type BankQuestion = {
  id: number;
  t: 'j' | 's';
  q: string;
  o?: string[];
  a: number;
  e?: string;
  img?: string[];
};

const SCORE_CHOICES = ['1점', '3점', '6점', '9점', '12점'];
const FINE_CHOICES = ['20~200위안', '200위안', '200~500위안', '200~2000위안', '1000~2000위안', '1000~3000위안', '2000~5000위안'];

// 자동 생성으로는 뜻이 흐려지는 카드만 직접 만든 문제
const CURATED: Record<string, { prompt: string; choices: string[]; answer: number }[]> = {
  '헷갈리는 벌점 짝': [
    {
      prompt: '번호판 위조·도용 / 미부착·가림 / 규정대로 설치하지 않음의 벌점은?',
      choices: ['12점 · 9점 · 3점', '12점 · 6점 · 3점', '9점 · 6점 · 3점', '12점 · 9점 · 6점'],
      answer: 0,
    },
    {
      prompt: '사고 후 도주 — 경상 이상·사망 / 경미한 부상·재산 피해의 벌점은?',
      choices: ['12점 · 6점', '12점 · 3점', '9점 · 6점', '6점 · 3점'],
      answer: 0,
    },
  ],
  '형사처벌·교통사고죄': [
    {
      prompt: '사고를 내고 도주했을 때(사망이 도주 때문은 아님)의 형량은?',
      choices: ['3년 이상 7년 이하 징역', '3년 이하 징역 또는 단기 구금', '7년 이상 징역', '5년 이상 10년 이하 징역'],
      answer: 0,
    },
    {
      prompt: '도주 때문에 사람이 사망한 경우의 형량은?',
      choices: ['7년 이상 징역', '3년 이상 7년 이하 징역', '3년 이하 징역 또는 단기 구금', '10년 이상 징역'],
      answer: 0,
    },
  ],
};

// 같은 seed면 항상 같은 순서 — 화면을 다시 그려도 정답 위치가 바뀌지 않게 함
function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = (seed + 7) * 9301 + 49297;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function scoreQuestions(card: FastCard, index: number, score: string): CheckQuestion[] {
  const points = card.points
    .map((point) => point.replace(/\s*:\s*\d+점\s*$/, '').trim())
    .filter((point) => point && !/\d+점/.test(point));
  const target = `${score}점`;
  return points.map((point, i) => {
    const others = shuffle(
      SCORE_CHOICES.filter((value) => value !== target),
      index * 13 + i * 7,
    ).slice(0, 3);
    const choices = shuffle([target, ...others], index * 7 + i);
    return {
      id: `card:${index}:${i}`,
      prompt: `「${point}」의 벌점은?`,
      choices,
      answer: choices.indexOf(target),
      explain: card.memo,
    };
  });
}

function fineQuestions(card: FastCard, index: number): CheckQuestion[] {
  const titleAmount = card.title.match(/벌금\s*([^\s(]+)/)?.[1] ?? '';
  const points = card.points
    .map((point) => {
      const match = point.match(/^(\d+~\d+위안)\s*:\s*(.+)$/);
      if (match) return { amount: match[1], text: match[2].trim() };
      return { amount: titleAmount, text: point.trim() };
    })
    .filter(
      ({ amount, text }) =>
        FINE_CHOICES.includes(amount) && !!text && !text.includes('벌금은') && !text.includes('까지') && !/(구류|징역)/.test(text),
    );
  return points.map(({ amount, text }, i) => {
    const others = shuffle(
      FINE_CHOICES.filter((value) => value !== amount),
      index * 11 + i * 5,
    ).slice(0, 3);
    const choices = shuffle([amount, ...others], index * 7 + i);
    return {
      id: `card:${index}:${i}`,
      prompt: `「${text}」의 벌금은?`,
      choices,
      answer: choices.indexOf(amount),
      explain: card.memo,
    };
  });
}

function genericQuestions(card: FastCard, index: number): CheckQuestion[] {
  const pool = Array.from(
    new Set(
      FAST_CARDS.filter((_, i) => i !== index && FAST_CARDS[i].topic === card.topic)
        .flatMap((other) => other.points)
        .map((point) => point.trim()),
    ),
  ).filter((point) => point && !card.points.includes(point));
  const picks = card.points.filter((point, i, arr) => !!point && arr.indexOf(point) === i);
  return picks.map((point, i) => {
    const distractors = shuffle(pool, index * 17 + i * 31).slice(0, 3);
    const choices = shuffle([point, ...distractors], index * 7 + i);
    return {
      id: `card:${index}:${i}`,
      prompt: `「${card.title}」 내용으로 옳은 것은?`,
      choices,
      answer: choices.indexOf(point),
      explain: card.memo,
    };
  });
}

function build(card: FastCard, index: number): CheckQuestion[] {
  const curated = CURATED[card.title];
  if (curated) {
    return curated.map((q, i) => ({ ...q, id: `card:${index}:${i}`, explain: card.memo }));
  }
  const score = card.title.match(/^벌점 (\d+)점$/);
  if (score) return scoreQuestions(card, index, score[1]);
  if (card.title.startsWith('벌금')) return fineQuestions(card, index);
  return genericQuestions(card, index);
}

const cardCache = new Map<number, CheckQuestion[]>();

/** 암기 카드 한 장의 체크 문제 (카드의 모든 요점을 1문제씩) */
export function cardCheckQuestions(card: FastCard, index: number): CheckQuestion[] {
  const cached = cardCache.get(index);
  if (cached) return cached;
  const built = build(card, index);
  cardCache.set(index, built);
  return built;
}

/** 소주제의 기출 예시 문제 전체를 체크 문제로 변환 (기출 예시 대체) */
export function bankCheckQuestions(questions: BankQuestion[], itemKey: string): CheckQuestion[] {
  return [...questions]
    .sort((a, b) => (b.t === 's' ? 1 : 0) - (a.t === 's' ? 1 : 0))
    .map((q) => ({
      id: `${itemKey}#${q.id}`,
      prompt: q.q,
      choices: q.t === 'j' ? ['맞음', '틀림'] : q.o ?? [],
      answer: q.a,
      explain: q.e,
      img: q.img,
      kind: q.t === 'j' ? 'judge' : 'choice',
    }));
}

// ── 소주제(핵심 내용) 보강: 제목 키워드로 같은 영역 문제 은행에서 관련 기출을 찾아 설명 그림·체크 문제를 늘림 ──

const TITLE_STOPWORDS = new Set([
  '종류', '요령', '기본', '기초', '헷갈리는', '등', '및', '정리', '상식', '원칙', '방법', '구분', '관련', '문제', '내용',
  '사용', '규칙', '순서', '확인', '계획', '대응', '관리', '습관', '처리', '위치', '읽기', '조작', '표시', '거리', '상황',
]);

// 제목 키워드만으로는 놓치는 소주제를 위해 수동으로 보충하는 키워드 (문제 은행의 실제 표현에 맞춤)
const SECTION_EXTRA_KEYWORDS: Record<string, string[]> = {
  '빙설·진흙길·강풍과 미끄러짐': ['눈', '빙판', '결빙', '눈부심', '미끄러', '진흙', '악천후', '물 넘치', '안개'],
  '조치 순서': ['고장', '경고 표지', '행동', '처리', '위험'],
  '탑승자 대피': ['대피', '승객', '이탈', '구조'],
  '견인·구난': ['견인', '구난', '고장 차량'],
  '신고와 2차 사고 예방': ['신고', '2차 사고', '단독 교통사고'],
  '형사책임·면허 재취득 제한': ['형사', '구속', '도주', '사망', '범죄'],
  '벌금·구류·유치(행정처벌)': ['벌금', '구류', '유치', '행정 처벌'],
};

function titleKeywords(title: string): string[] {
  // '·'나 '/'로만 자른 구(띄어쓰기 포함, 예: "차간 거리")는 그대로 쓰고,
  // 그 안의 단어도 함께 쓴다. 구는 점수를 높게 줘서 더 구체적인 소주제가 그림을 가져가게 한다.
  const phrases = title
    .split(/[·/／、,，]+/)
    .map((p) => p.replace(/[()[\]]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((p) => p.length >= 2 && !TITLE_STOPWORDS.has(p));
  const words = phrases
    .flatMap((p) => p.split(' '))
    .filter((w) => w.length >= 2 && !TITLE_STOPWORDS.has(w));
  const extra = SECTION_EXTRA_KEYWORDS[title] ?? [];
  return Array.from(new Set([...phrases, ...words, ...extra]));
}

function matchScore(q: BankQuestion, keywords: string[]): number {
  const hay = `${q.q} ${q.e ?? ''}`;
  // 띄어쓰기가 들어간 구(예: "경고 표지")는 2점, 단어는 1점 — 구체적인 구가 우선
  return keywords.reduce((n, kw) => (hay.includes(kw) ? n + (kw.includes(' ') ? 2 : 1) : n), 0);
}

export type SectionLike = { title: string };

/**
 * 영역 안 모든 소주제의 설명 그림을 한 번에 배정.
 * 그림 문제 하나는 점수가 가장 높은 소주제에만 들어가므로 여러 소주제에 같은 그림이 중복되지 않는다.
 * 캡션은 확실한 문제(판단형 '맞음'·선택형 정답)만 사용.
 */
export function buildSectionGalleries(
  sections: SectionLike[],
  pool: BankQuestion[],
  max = 6,
): Map<string, { img: string; caption: string }[]> {
  const result = new Map<string, { img: string; caption: string }[]>(sections.map((s) => [s.title, []]));
  const targets = sections.map((s) => ({ title: s.title, kws: titleKeywords(s.title) }));
  const seen = new Set<string>();
  for (const q of pool) {
    if (!q.img) continue;
    if (q.t === 'j' && q.a !== 0) continue;
    const img = q.img[0];
    if (seen.has(img)) continue;
    let best = -1;
    let bestScore = 0;
    targets.forEach((t, i) => {
      if (!t.kws.length) return;
      const score = matchScore(q, t.kws);
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best < 0) continue;
    const arr = result.get(targets[best].title)!;
    if (arr.length >= max) continue;
    seen.add(img);
    arr.push({ img, caption: q.t === 'j' ? q.q.replace(/\.$/, '') : (q.o?.[q.a] ?? q.q) });
  }
  return result;
}

/** 소주제 체크 문제: 기출 예시 + 키워드로 찾은 같은 영역 기출(그림 문제 우선) */
export function sectionCheckQuestions(
  section: SectionLike,
  examples: BankQuestion[],
  pool: BankQuestion[],
  itemKey: string,
  max = 12,
): CheckQuestion[] {
  const exampleIds = new Set(examples.map((q) => q.id));
  const keywords = titleKeywords(section.title);
  const matched = keywords.length
    ? pool
        .filter((q) => !exampleIds.has(q.id) && matchScore(q, keywords) > 0)
        .sort((a, b) => Number(!!b.img) - Number(!!a.img) || matchScore(b, keywords) - matchScore(a, keywords))
        .slice(0, Math.max(0, max - examples.length))
    : [];
  return bankCheckQuestions([...examples, ...matched], itemKey);
}

// ── 그림 사전: 교통 표지·노면 표시·신호등·수신호·계기판·조작 장치 그림을 '빠짐없이' 소주제에 나눠 보여 줌 ──
// - 교통 신호(a4), 차량 기초 지식(a6), 그림 문제 집중 연습(k-sign·k-sig·k-pic의 차량 그림)에서 사용
// - 사람·차가 나오는 상황 그림(k-pic의 도로 상황)은 넣지 않음 — 규칙·경고·표지·신호·차량 기초 그림만
// - 그림 하나에 문제가 여럿이면 뜻이 가장 분명한 문제(선택형 정답 이름 > 판단형 '맞음')로 이름을 붙이고 해설로 설명
// - 그 그림이 나온 기출 전체는 소주제의 '이 내용 체크'에 함께 넣음

export type PictureBankQuestion = BankQuestion & { c?: number; k?: string };
export type GuidePicture = { img: string; name?: string; desc: string; ids: number[]; ask?: string }; // ask: 상황 그림의 질문 (name = 정답)
export type PictureGuide = { pictures: Map<string, GuidePicture[]>; questions: Map<string, PictureBankQuestion[]> };

type Cat =
  | 'rail' | 'police' | 'lanesig' | 'signal' | 'warn1' | 'warn2' | 'prohibit' | 'yield' | 'instruct'
  | 'guideHwy' | 'guide' | 'markLine' | 'markStop' | 'markOther' | 'scene'
  | 'lamp' | 'engine' | 'alert' | 'air' | 'gauge' | 'switch' | 'pedal' | 'safety' | 'care';

const has = (text: string, re: RegExp) => re.test(text);

// 정답 이름(예: '폭 3m 제한', '직진·좌회전 공용 차로')만 보고 바로 알 수 있는 분류
function nameCategory(name: string, q: PictureBankQuestion): Cat | null {
  const n = name.trim();
  if (q.k === 'sig') return null; // 신호등·수신호는 아래 신호 분류로
  if (/철도|건널목/.test(n)) return 'rail';
  if (/방향 화살표|화살표는/.test(q.q)) return 'markOther';
  if (/양보선|정지선|정차 후 양보선|감속 후 양보선/.test(n)) return 'markStop';
  if (/경계선|차로선|가장자리선|중앙선|도류선|유도선|대기 구역선|지시 표시선|금지 표시선|감속 표시선|폭 변화 표시선|출구 표시선|입구 표시선|접근 표시선|넘는 것|넘어 주행|넘을 수/.test(n)) return 'markLine';
  if (/주차면|정류장$|격자선|중심 원|횡단보도선|횡단보도 예고|확인선|노면 돌출|노면 움푹|울퉁불퉁한 노면|물 넘치는 노면|최고 속도 d|최저 속도 d|속도 제한 표시|트램|노면전차/.test(n)) return 'markOther';
  if (/주의$|주의 표지/.test(n)) return /어린이|학교|보행자|노인|장애인|자전거|비동력차|가축|동물/.test(n) ? 'warn2' : 'warn1';
  if (/우회$|공사 구간|사고 다발/.test(n)) return 'warn2';
  if (/신호가 잠시 해제|신호등 주의/.test(n)) return 'signal';
  if (/할 수 없음|만 가능$/.test(n)) return 'prohibit';
  if (/^횡단보도$/.test(n)) return 'instruct';
  if (/^차로 수 (감소|증가)$/.test(n)) return 'guide';
  if (/교차로$|양방향 통행|양쪽 통행/.test(n) && !/회전교차로|입체/.test(n)) return 'warn1';
  if (/최저|교행 우선|간선도로 우선|우선$/.test(n)) return 'instruct';
  if (/양보$|정지 후 양보|감속 후 양보|교행할 때|먼저 보냄|상대 차를 먼저/.test(n)) return 'yield';
  if (/제한$|제한 해제|해제$|금지|검문|세관|진입 금지|통행 금지|높이 초과|오른쪽 통행$|왼쪽 통행$/.test(n)) return 'prohibit';
  if (/ETC|요금|고속도로|통행권|나들목|인터체인지/.test(n)) return 'guideHwy';
  if (/차로 수/.test(n)) return 'warn1';
  if (/주차장|전망대|휴게|관광|거리$|까지 거리|예고$|번호$|출구|입구|대피|비상|전화|주유소|충전소|서비스|방송|기점|종점|막다른 길|지로|감시 장비|도시|마을 또는/.test(n)) return 'guide';
  if (/차로$|공용 차로|일방통행로|주행$|통행$|입체교차|회전교차로|전용|지시$|허용$|보행|경적을 울려|끌고 가시오|점등 지시/.test(n)) return 'instruct';
  if (/커브|좁아|오르막|내리막|교차로|낙석|옆바람|미끄러운|비탈|제방|터널|나루터|다리|서행$|위험|합류|선형 유도|조류|양방향 통행|양쪽 통행|구역$|갓길/.test(n)) return 'warn1';
  return null;
}

// 표지·표시·신호의 '뜻'을 묻는 문제가 아니라, 장면 속 차·사람이 어떻게 해야 하는지 묻는 문제
function isSceneQuestion(q: PictureBankQuestion): boolean {
  const answer = q.t === 's' ? q.o?.[q.a] ?? '' : '';
  const aboutSign = /표지|표시|선은|선이|신호|화살표|기호|뜻|의미|무엇|무슨/.test(q.q);
  const action = q.t === 's' && /기다린다|정차|통과한다|지나간 뒤|한다$|해야|않았다|때문|쉬워서|밖$|줄을|서서|살핀다|보낸다/.test(answer);
  const people = /행렬|보행자가|학생|사람이|어린이가|아이/.test(`${q.q} ${answer}`);
  return !aboutSign || action || people;
}

function signCategory(q: PictureBankQuestion): Cat {
  const answer = q.t === 's' ? q.o?.[q.a] ?? '' : '';
  const text = `${q.q} ${answer} ${q.e ?? ''}`;
  // 길가에 세운 차·교차로를 지나는 차·건너는 사람 같은 도로 장면 그림 (표지·신호 그림이 아님)
  if (isSceneQuestion(q)) return 'scene';
  const name = pictureName(q);
  const byName = name && q.t === 's' ? nameCategory(name, q) : null;
  if (byName) return byName;
  if (q.k === 'sig' || has(text, /신호등|빨간불|초록불|노란불|수신호|교통경찰/)) {
    if (has(text, /철도|건널목/)) return 'rail';
    if (has(text, /수신호|교통경찰|경찰의/)) return 'police';
    if (has(text, /차로 신호/)) return 'lanesig';
    return 'signal';
  }
  if (has(text, /[A-Z]차|그림에서|이 차|운전자는|차량이/) && !has(text, /표지는|표시는|표시선은|뜻인가|무슨 표지/)) return 'scene';
  if (has(text, /철도|건널목/)) return 'rail';
  if (has(text, /노면|표시선|중앙선|경계선|차로선|가장자리선|정지선|양보선|도류|안전섬|실선|점선|지그재그|톱니/)) {
    if (has(text, /정지선|양보선|감속 양보|정지 양보|일시 정지선/)) return 'markStop';
    if (has(text, /중앙선|경계선|차로선|가장자리선|실선|점선|지그재그|톱니|도류|안전섬/) && !has(text, /화살표|숫자|속도|전용|주차|글자|문자/)) return 'markLine';
    return 'markOther';
  }
  if (has(text, /경고 표지|노란 삼각|삼각형/)) {
    if (has(text, /어린이|학교|보행자|노인|장애인|자전거|가축|동물|우회|공사|시공|사고 다발|주의 대상|비보호/)) return 'warn2';
    return 'warn1';
  }
  if (has(text, /양보 표지|정지 표지|일시 정지|양보하|우선 통행|먼저 통행|교행/)) return 'yield';
  if (has(text, /금지|제한|해제|빨간 테두리|빨간 원|사선/)) return 'prohibit';
  if (has(text, /지시 표지|파란 원|파란 사각|파란 바탕|전용 차로|회전교차로|경적을 울려|최저 속도/)) return 'instruct';
  if (has(text, /고속도로|ETC|요금|출구|입구|휴게소|나들목|분기점|km|비상 전화|서비스 구역/)) return 'guideHwy';
  if (has(text, /안내|관광|전망대|주차장|방향|지명|거리|초록|갈색|위치|도시/)) return 'guide';
  if (has(text, /어린이|학교|보행자|자전거|가축|동물|우회|공사|노인/)) return 'warn2';
  if (has(text, /커브|좁아|합류|교차로|미끄러|낙석|오르막|내리막|비탈|터널|다리|강풍|안개|언덕|굽은|요철|노면 고르지/)) return 'warn1';
  return 'guide';
}

function vehicleCategory(q: PictureBankQuestion): Cat {
  const answer = q.t === 's' ? q.o?.[q.a] ?? '' : '';
  const text = `${q.q} ${answer} ${q.e ?? ''}`;
  const light = has(text, /표시등|경고등|기호|계기판에/);
  if (has(text, /송풍|김서림|성에|에어컨|내기|외기|환기|공기|난방|온풍|앞유리 열선|뒷유리 열선/)) return 'air';
  const name = q.t === 's' ? answer : '';
  if (has(name || text, /와이퍼|워셔|등화 주 스위치|복합 스위치|잠금|김 서림 제거 스위치|점화 스위치/)) return 'switch';
  if (light) {
    if (has(text, /안개등|전조등|상향|하향|차폭등|위치등|방향지시등|비상등|번호판등/)) return 'lamp';
    if (has(name || text, /열림|차 문|트렁크|보닛|연료|충전|에어백|안전벨트/)) return 'alert';
    if (has(text, /엔진|오일|냉각수|온도|제동|브레이크|ABS|배기|점검 엔진/)) return 'engine';
    return 'alert';
  }
  if (has(text, /계기|게이지|속도계|회전계|rpm|연료계|수온계|주행 거리|눈금|바늘/)) return 'gauge';
  if (has(text, /스위치|와이퍼|점화|시동 키|키를|버튼/)) return 'switch';
  if (has(text, /페달|레버|핸들|변속|기어|클러치|가속|수동 브레이크|주차 브레이크|손잡이|조작/)) return 'pedal';
  if (has(text, /헤드레스트|안전벨트|에어백|어린이 안전 좌석|카시트|ABS/)) return 'safety';
  if (has(text, /안개등|전조등|상향|하향|차폭등|방향지시등|비상등/)) return 'lamp';
  return 'care';
}

// 영역별: 그림 분류 → 소주제 제목 (분류가 없으면 마지막 값 = 기본 소주제)
// 1·2·5장: 도로 상황 그림 — 그림 속 상황(질문·정답·해설)으로 소주제를 고름. 위에서부터 처음 맞는 규칙
const TOPIC_PICTURE_RULES: Record<string, { rules: [string, RegExp][]; fallback: string }> = {
  a1: {
    rules: [
      ['고속도로 진입·진출·금지 행위', /고속도로.*(진입|진출|출구|입구|합류|가속 차로|감속 차로|비상 차로|갓길|요금소|연결로)|(진입|진출|출구|입구|합류|가속 차로|감속 차로|비상 차로|연결로).*고속도로|가속 차로|감속 차로|연결로|비상 차로/],
      ['고속도로 속도·차로·차간 거리', /고속도로/],
      ['추월 방법과 추월 금지', /추월/],
      ['등화·방향지시등 사용', /등을|등화|전조등|상향|하향|방향지시등|비상등|안개등|차폭등/],
      ['정차·주차 규칙', /정차|주차/],
      ['교차로 통행·양보 순서', /교차로|회전|우선 통행|통행권|좌회전|우회전/],
      ['양보·교행·위험 구간', /교행|양보|좁은|다리|철도|건널목|물 넘|산길|비탈|터널|보행자|학교|어린이/],
      ['일반 도로 제한 속도·견인', /제한 속도|최고 속도|시속|km|견인|속도/],
    ],
    fallback: '차로·후진·유턴과 운전자 기본 의무',
  },
  a2: {
    rules: [
      ['음주·약물 운전 처벌', /음주|술|약물|마약/],
      ['과속·정원 초과·과적 벌점', /과속|초과|정원|과적|적재/],
      ['교통사고 현장 처리', /사고.*(현장|대피|신고|경고 표지|삼각)|(현장|대피|신고).*사고/],
      ['형사책임·면허 재취득 제한', /형사|징역|도주|범죄/],
      ['벌금·구류·유치(행정처벌)', /벌금|구류|유치|위안/],
      ['벌점 12점 항목', /12점/],
      ['벌점 9점·6점 항목', /9점|6점/],
      ['벌점 3점·1점 항목', /3점|1점|벌점/],
    ],
    fallback: '사고 책임·보험·위반 처리',
  },
  a5: {
    rules: [
      ['안개·비·침수 구간', /안개|비 오|빗길|비가|침수|물 고|물 넘|폭우/],
      ['빙설·진흙길·강풍과 미끄러짐', /눈길|눈이|빙판|결빙|얼음|진흙|강풍|미끄러/],
      ['타이어 파열·철도 건널목·화재 등 긴급 상황', /타이어|펑크|파열|철도|건널목|화재|불이|브레이크.*(고장|안 듣)/],
      ['사고 현장 부상자 응급처치', /부상|응급|구조|출혈|다친/],
      ['야간 운전과 등화 사용', /야간|밤|등을|상향|하향|전조등/],
      ['산길·비탈길·교행', /산길|산간|비탈|오르막|내리막|교행|좁은|급커브|커브/],
      ['추월·추월당할 때·차로 변경', /추월|차로 변경|차로를 바꾸|끼어/],
      ['보행자·비동력차·특수 차량 양보', /보행자|자전거|비동력|어린이|학생|노인|구급차|소방|긴급 차량|특수 차량|버스|장애인|사람/],
    ],
    fallback: '운전 전 준비와 좋은 운전 습관',
  },
};

const STAGE_PICTURE_MAP: Record<string, { kind: 'sign' | 'vehicle'; map: Partial<Record<Cat, string>>; fallback: string }> = {
  a4: {
    kind: 'sign',
    map: {
      warn1: '경고 표지 ① 도로 모양·노면 상태',
      warn2: '경고 표지 ② 주의 대상·철도 건널목·우회',
      rail: '경고 표지 ② 주의 대상·철도 건널목·우회',
      guideHwy: '안내 표지 (파랑·초록·갈색 사각형)',
      guide: '안내 표지 (파랑·초록·갈색 사각형)',
      instruct: '지시 표지 (파란 원·사각형)',
      markLine: '노면 표시 ① 중앙선·경계선·정지선',
      markStop: '노면 표시 ① 중앙선·경계선·정지선',
      prohibit: '금지 표지 (빨간 원·정지·양보)',
      yield: '금지 표지 (빨간 원·정지·양보)',
      signal: '신호등·차로 신호등',
      lanesig: '신호등·차로 신호등',
      markOther: '노면 표시 ② 화살표·속도·전용 차로·주차',
      police: '교통신호 종류·교통경찰 수신호',
    },
    fallback: '안내 표지 (파랑·초록·갈색 사각형)',
  },
  'k-sign': {
    kind: 'sign',
    map: {
      warn1: '경고 표지(노란 삼각형)',
      warn2: '경고 표지(노란 삼각형)',
      rail: '경고 표지(노란 삼각형)',
      prohibit: '금지 표지(빨간 테두리 원)',
      yield: '양보·우선 표지(교차로·교행)',
      instruct: '지시 표지(파란 원·사각형)',
      markStop: '노면 표시: 정지·양보선, 화살표·숫자·기타',
      markOther: '노면 표시: 정지·양보선, 화살표·숫자·기타',
      markLine: '노면 표시: 중앙선·차로선·가장자리선',
      guideHwy: '고속도로 안내 표지(초록)',
      guide: '일반 도로·관광지 안내 표지',
      signal: '표지·표시가 있는 실제 도로 상황',
      lanesig: '표지·표시가 있는 실제 도로 상황',
      police: '표지·표시가 있는 실제 도로 상황',
    },
    fallback: '일반 도로·관광지 안내 표지',
  },
  'k-sig': {
    kind: 'sign',
    map: {
      rail: '철도 건널목 신호',
      police: '교통경찰 수신호',
      lanesig: '차로 신호등',
    },
    fallback: '빨간불·초록불·노란불의 뜻',
  },
  a6: {
    kind: 'vehicle',
    map: {
      lamp: '등화 표시등 (안개등·전조등·방향지시등·비상등)',
      engine: '엔진·제동 경고등',
      alert: '기타 경고·알림 표시등 (연료·충전·에어백·문·안전벨트)',
      air: '공조(송풍·환기) 표시',
      gauge: '계기(게이지) 읽기',
      switch: '조작 스위치 (등화·와이퍼·점화)',
      pedal: '페달·레버·핸들 조작',
      safety: 'ABS·에어백·안전벨트·헤드레스트',
      care: '차량 점검·관리 상식',
    },
    fallback: '차량 점검·관리 상식',
  },
  'k-pic': {
    kind: 'vehicle',
    map: {
      lamp: '등화 표시등과 상황별 등화 사용',
      engine: '계기판 경고등(이상·고장)',
      alert: '계기판 경고등(이상·고장)',
      air: '조작 장치·계기',
      gauge: '조작 장치·계기',
      switch: '조작 장치·계기',
      pedal: '조작 장치·계기',
      safety: '조작 장치·계기',
      care: '조작 장치·계기',
    },
    fallback: '조작 장치·계기',
  },
};

function sigCategoryTitle(q: PictureBankQuestion, cat: Cat): string | null {
  // k-sig 안의 세부 분류 (신호등 문제끼리)
  if (cat === 'rail' || cat === 'police' || cat === 'lanesig') return null;
  const text = `${q.q} ${q.t === 's' ? q.o?.[q.a] ?? '' : ''} ${q.e ?? ''}`;
  if (/점멸|깜박|주의 표지|신호등 표지/.test(text)) return '노란불 점멸·신호등 주의 표지';
  if (/우회전|좌회전 차|회전 차량|회전하는/.test(text)) return '빨간불 우회전과 회전 차량 양보';
  if (/교차로/.test(text) && /[A-Z]차|어떻게|해야/.test(text)) return '교차로 통행 판단';
  return null;
}

const isPlainName = (text: string) => !!text && !/^(그림\s*\d|\d+[a-z]?$|[A-D]$|①|②|③|④)/.test(text.trim());

function pictureName(q: PictureBankQuestion): string | undefined {
  if (q.t === 's') {
    const answer = q.o?.[q.a];
    if (answer && isPlainName(answer) && /뜻|무엇|무슨|어떤|의미|표지|표시|등은|기호/.test(q.q)) return answer;
    return undefined;
  }
  if (q.a === 0) return q.q.replace(/\.$/, '');
  return undefined;
}

const guideCache = new Map<string, PictureGuide | null>();

// 상황 그림: 그림마다 질문 → 정답 → 해설로 설명
function buildTopicGuide(topic: { rules: [string, RegExp][]; fallback: string }, sections: SectionLike[], pool: PictureBankQuestion[]): PictureGuide {
  const titles = new Set(sections.map((s) => s.title));
  const pictures = new Map<string, GuidePicture[]>(sections.map((s) => [s.title, []]));
  const questions = new Map<string, PictureBankQuestion[]>(sections.map((s) => [s.title, []]));
  const byImg = new Map<string, PictureBankQuestion[]>();
  for (const q of pool) {
    if (!q.img?.length) continue;
    const list = byImg.get(q.img[0]) ?? [];
    list.push(q);
    byImg.set(q.img[0], list);
  }
  for (const [img, list] of byImg) {
    const best = list.find((q) => q.t === 's') ?? list[0];
    const answer = best.t === 's' ? best.o?.[best.a] ?? '' : best.a === 0 ? '맞음' : '틀림';
    const text = `${best.q} ${answer} ${best.e ?? ''}`;
    let title = topic.rules.find(([, re]) => re.test(text))?.[0] ?? topic.fallback;
    if (!titles.has(title)) title = topic.fallback;
    if (!titles.has(title)) continue;
    pictures.get(title)!.push({ img, ask: best.q, name: answer, desc: best.e ?? '', ids: list.map((q) => q.id) });
    questions.get(title)!.push(...list);
  }
  return { pictures, questions };
}

/** 그림 사전 (해당 영역이 아니면 null → 예전처럼 소주제별 기출 그림 몇 장만) */
export function buildPictureGuide(
  stageKey: string,
  sections: SectionLike[],
  pool: PictureBankQuestion[],
  sizes?: Record<string, [number, number]>,
): PictureGuide | null {
  const cacheKey = `${stageKey}:${pool.length}`;
  if (guideCache.has(cacheKey)) return guideCache.get(cacheKey)!;
  const topic = TOPIC_PICTURE_RULES[stageKey];
  if (topic) {
    const guide = buildTopicGuide(topic, sections, pool);
    guideCache.set(cacheKey, guide);
    return guide;
  }
  const conf = STAGE_PICTURE_MAP[stageKey];
  if (!conf) return null;
  const titles = new Set(sections.map((s) => s.title));
  const pictures = new Map<string, GuidePicture[]>(sections.map((s) => [s.title, []]));
  const questions = new Map<string, PictureBankQuestion[]>(sections.map((s) => [s.title, []]));
  // 그림별로 문제 묶기
  const byImg = new Map<string, PictureBankQuestion[]>();
  for (const q of pool) {
    if (!q.img?.length) continue;
    if (conf.kind === 'vehicle' && q.c !== 6) continue; // k-pic: 차량 그림만 (도로 상황 그림은 제외)
    if (conf.kind === 'sign' && q.k && q.k !== 'sign' && q.k !== 'sig') continue;
    const list = byImg.get(q.img[0]) ?? [];
    list.push(q);
    byImg.set(q.img[0], list);
  }
  const rankOf = (q: PictureBankQuestion) => (pictureName(q) ? (q.t === 's' ? 3 : 2) : 1);
  for (const [img, list] of byImg) {
    const best = [...list].sort((x, y) => rankOf(y) - rankOf(x))[0];
    // 가로로 긴 작은 사진(운전석·도로 장면, 가로 290~360px·비율 1.75 이상)인데 표지 이름을 묻는 문제가 아니면 장면 그림
    const size = sizes?.[img];
    const photoScene = conf.kind === 'sign' && !!size && size[0] >= 290 && size[0] <= 360 && size[0] / size[1] >= 1.75 && (!pictureName(best) || best.t === 'j');
    const cat = photoScene ? 'scene' : conf.kind === 'sign' ? signCategory(best) : vehicleCategory(best);
    // 상황 그림(차·사람이 나오는 도로 장면)은 '실제 도로 상황' 소주제가 있는 곳에만
    if (cat === 'scene' && !conf.map.scene) continue;
    let title = (stageKey === 'k-sig' ? sigCategoryTitle(best, cat) : null) ?? conf.map[cat] ?? conf.fallback;
    if (!titles.has(title)) title = conf.fallback;
    if (!titles.has(title)) continue;
    pictures.get(title)!.push({ img, name: pictureName(best), desc: best.e ?? '', ids: list.map((q) => q.id) });
    questions.get(title)!.push(...list);
  }
  const guide = { pictures, questions };
  guideCache.set(cacheKey, guide);
  return guide;
}
