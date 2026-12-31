// 재중 한인사회 소식 (한국어 언론) → 도시별 '지역 소식'
// - 아주경제 연재 "[중국 옌타이를 알다]": 옌타이 현지·한인사회 소식
// - 재외동포신문(dongponews.net): 도시 이름으로 검색한 한인회·상공회·한국학교 소식
// 목록(검색 결과) 화면에서 기사 주소·제목·날짜만 읽고, 본문은 기사를 쓸 때 따로 읽는다.
// 순수 함수(목록 읽기·본문 읽기)만 두어 서버 밖에서도 시험할 수 있게 함.

export interface KoreanCitySource {
  city: string;      // 화면의 도시 대표 이름 (src/utils/region.ts 의 key)
  source: string;    // 언론사 이름
  url: string;       // 목록(검색 결과) 주소
  kind: "aju" | "ndsoft";
  must?: RegExp;     // 제목에 이 말이 있어야 함
}

const q = encodeURIComponent;
const dongpo = (city: string, word: string): KoreanCitySource => ({
  city,
  source: "재외동포신문",
  url: `https://www.dongponews.net/news/articleList.html?sc_area=A&view_type=sm&sc_word=${q(word)}`,
  kind: "ndsoft",
});

export const KOREAN_CITY_SOURCES: KoreanCitySource[] = [
  {
    city: "옌타이",
    source: "아주경제",
    url: `https://www.ajunews.com/search?q=${q("중국 옌타이를 알다")}`,
    kind: "aju",
    must: /옌타이를 알다/,
  },
  dongpo("옌타이", "연태"),
  dongpo("옌타이", "옌타이"),
  dongpo("칭다오", "칭다오"),
  dongpo("칭다오", "청도"),
  dongpo("웨이하이", "웨이하이"),
  dongpo("대련", "다롄"),
  dongpo("선양", "선양"),
  dongpo("베이징", "베이징"),
  dongpo("상하이", "상하이"),
  dongpo("톈진", "톈진"),
  dongpo("쑤저우", "쑤저우"),
  dongpo("광저우", "광저우"),
  dongpo("심천", "선전"),
];

// 도시를 부르는 한국어 이름 (제목·요약에 있어야 그 도시 소식으로 봄)
export const CITY_NAMES: Record<string, string[]> = {
  옌타이: ["옌타이", "연태"],
  칭다오: ["칭다오", "청도"],
  웨이하이: ["웨이하이", "위해시", "위해 한인"],
  대련: ["대련", "다롄"],
  선양: ["선양", "심양"],
  베이징: ["베이징", "북경"],
  상하이: ["상하이", "상해"],
  톈진: ["톈진", "천진"],
  쑤저우: ["쑤저우", "소주"],
  광저우: ["광저우"],
  심천: ["심천", "선전시", "선전 한인", "선전한국"],
};
const namesCity = (text: string, city: string) => (CITY_NAMES[city] || [city]).some((n) => text.includes(n));

// 한인사회 소식은 드물게 올라와서 중국 기사보다 오래된 것도 씀 (한 번 쓴 기사는 다시 안 씀)
export const KOREAN_NEWS_MAX_AGE_MS = 21 * 24 * 3600 * 1000;

const ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", middot: "·", hellip: "…",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", bull: "•",
};
const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[\u200b\s]+/g, " ").trim();

export interface KoreanRaw {
  title: string;
  intro: string;
  url: string;
  source: string;
  publishedAt: string;
  city: string;
  lang: "ko";
}

/**
 * 여러 목록을 합침: 같은 기사가 여러 도시 검색에 나오면 제목에 이름이 나온 도시로,
 * 제목·요약 어디에도 그 도시 이름이 없으면 버림 (본문에 이름만 스친 기사)
 */
export function mergeKoreanLists(lists: KoreanRaw[][]): KoreanRaw[] {
  const byUrl = new Map<string, KoreanRaw[]>();
  for (const r of lists.flat()) byUrl.set(r.url, [...(byUrl.get(r.url) || []), r]);
  const out: KoreanRaw[] = [];
  for (const group of byUrl.values()) {
    const pick = group.find((r) => namesCity(r.title, r.city)) || group.find((r) => namesCity(r.intro, r.city));
    if (pick) out.push(pick);
  }
  return out.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** 목록 화면 HTML → 기사 목록 */
export function parseKoreanList(s: KoreanCitySource, html: string, now = Date.now()): KoreanRaw[] {
  const out: KoreanRaw[] = [];
  const seen = new Set<string>();
  const push = (url: string, title: string, at: Date, intro = "") => {
    title = decode(title);
    if (!title || title.length < 6 || seen.has(url) || (s.must && !s.must.test(title))) return;
    if (!(at.getTime() <= now + 86400000) || now - at.getTime() > KOREAN_NEWS_MAX_AGE_MS) return;
    seen.add(url);
    out.push({ title, intro: decode(intro).slice(0, 300), url, source: s.source, publishedAt: at.toISOString(), city: s.city, lang: "ko" });
  };

  if (s.kind === "aju") {
    // 주소에 날짜가 있음: /view/20261221144314368
    for (const m of html.matchAll(/<a[^>]+href="(https?:\/\/www\.ajunews\.com\/view\/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})\d+)"[^>]*>([^<]{6,160})<\/a>/g)) {
      push(m[1], m[7], new Date(`${m[2]}-${m[3]}-${m[4]}T${m[5]}:${m[6]}:00+09:00`));
    }
  } else {
    // 뉴스 CMS(엔디소프트) 검색 목록: <li> 하나에 제목·요약·날짜
    const origin = new URL(s.url).origin;
    for (const li of html.split(/<li[\s>]/).slice(1)) {
      const link = li.match(/<(?:h2|h4)[^>]*class="titles"[^>]*>\s*<a[^>]+href="(\/news\/articleView\.html\?idxno=\d+)"[^>]*>([^<]+)<\/a>/i);
      const date = li.match(/(20\d\d)\.(\d\d)\.(\d\d)\s+(\d\d):(\d\d)/);
      if (!link || !date) continue;
      const lead = li.match(/<p class="lead">\s*<a[^>]*>([^<]*)<\/a>/i);
      push(origin + link[1], link[2], new Date(`${date[1]}-${date[2]}-${date[3]}T${date[4]}:${date[5]}:00+09:00`), lead?.[1] || "");
    }
  }
  return out;
}

// 기사 본문 끝·앞에 붙는 안내 문구
const BOILERPLATE = /무단\s*전재|재배포|저작권|로그인|댓글|Internet Explorer|브라우저|Google 검색에서|구독|기사제보|Copyright|ⓒ|©/i;

/** 한국어 기사 HTML → 본문 (한글이 든 문단만) */
export function koreanArticleText(html: string) {
  return [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => decode(m[1].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")))
    .filter((t) => t.length >= 20 && /[가-힣]/.test(t) && !BOILERPLATE.test(t))
    .join("\n")
    .slice(0, 3500);
}
