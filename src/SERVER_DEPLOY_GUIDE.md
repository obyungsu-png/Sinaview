# 서버 함수 배포 안내 (make-server-c6687586)

서버 코드: `src/supabase/functions/server/index.tsx` (+ `kv_store.tsx`, 변경 없음)
데이터 저장: `kv_store_c6687586` 테이블

## 배포 방법
**방법 A — Supabase 대시보드**
1. Supabase → Edge Functions → `make-server-c6687586` → Code
2. `index.tsx` 내용을 이 저장소의 파일 내용으로 교체 → Deploy

**방법 B — Supabase CLI**
```bash
mkdir -p supabase/functions/make-server-c6687586
cp src/supabase/functions/server/* supabase/functions/make-server-c6687586/
mv supabase/functions/make-server-c6687586/index.tsx supabase/functions/make-server-c6687586/index.ts
supabase functions deploy make-server-c6687586 --project-ref rpxmiyieukfuyhldqdto
```

필요한 비밀값: `ADMIN_PASSWORD`(CSM > AI 콘텐츠 관리용 운영자 비밀번호, 길게), `GLM_API_KEY`(AI 채팅 + AI 자동화 기본), `SINAVIEW_CLAUDE_KEY`(GLM이 안 될 때 예비로 쓰는 Claude Sonnet 5, apiclaude.cc 중계 - 없으면 GLM만 사용), `SUPABASE_URL`·`SUPABASE_ANON_KEY`·`SUPABASE_SERVICE_ROLE_KEY`(Supabase가 자동 제공)

## 1. 증권 시세·뉴스 자동 갱신
- `GET /market/quotes`: 텐센트 증권 공개 시세 → 5분 캐시 (`market:quotes`)
  - 중국·홍콩만: 지수 6개(상하이종합·선전성분·CSI300·창업판·항셍·항셍테크) + 종목 10개(텐센트·알리바바·BYD·샤오미·메이퇀·징둥·바이두·마오타이·CATL·핑안)
- `GET /market/news`: 시나 재경 뉴스 → 원문 본문을 읽어 GLM(`glm-z1-flash`)이 **한국어 기사**(제목·요약·본문 4~6문단·분류)를 작성 + **AI 시장 브리핑**(3~5줄, 매수·매도 권유 없음) → 1시간마다 (`market:news`)
  - 1시간에 새 기사 최대 8건 검토, 최근 40건 보관. 중국·홍콩 증시와 무관하거나 한자·일본어가 남은 기사는 버림
  - 사이트에서는 링크 대신 기사 창으로 열림
- 방문자가 들어왔을 때 오래됐으면 서버가 새로 가져옵니다. 별도 cron 불필요.
- 실패하면 마지막 저장값을, 저장값도 없으면 화면은 예시 데이터를 보여 줍니다.
- 종목 변경: `QUOTE_SYMBOLS`, 뉴스 소스: `NEWS_SOURCES`, 주기: `QUOTES_TTL_MS`·`NEWS_TTL_MS`

## 2. 회원 로그인 (Supabase Auth)
- `POST /auth/signup`: 아이디(영문·숫자·_ 4~20자)·비밀번호(6자 이상)·지역
- `POST /auth/login`: 로그인 → 브라우저가 세션을 `supabase.auth.setSession()`으로 보관·자동 갱신
- 내부적으로 `아이디@users.example.com` 이메일로 Supabase Auth 계정을 만듭니다(메일은 보내지 않음).
  다른 도메인을 쓰려면 비밀값 `LOGIN_EMAIL_DOMAIN`을 설정하세요. **회원이 생긴 뒤에는 바꾸지 마세요.**
- 예전 방식(브라우저에만 저장)으로 가입한 계정은 사용할 수 없어 다시 가입해야 합니다.
- 가입한 회원은 Supabase → Authentication → Users 에서 볼 수 있습니다.

## 3. 커뮤니티 게시판 (글·댓글·좋아요·조회수)
- `GET /community/posts`: 회원 글 + 모든 글의 조회수·좋아요·댓글 수
- `POST /community/posts`: 글쓰기 (로그인 필요, 분류 필수, 제목 100자·내용 5000자, 30초 연속 등록 제한)
- `DELETE /community/posts/:id`: 본인 글 삭제
- `POST /community/posts/:id/view`: 조회수 +1 (브라우저 세션당 글마다 1회)
- `GET /community/posts/:id/detail`: 댓글 목록 + 내 좋아요 여부
- `POST /community/posts/:id/like`: 좋아요 누르기/취소 (회원당 1번)
- `POST /community/posts/:id/comments`, `DELETE .../comments/:commentId`: 댓글 쓰기·본인 댓글 삭제
- 작성자·본인 확인은 모두 서버가 로그인 토큰으로 합니다.

## 배포 후 확인
- `https://rpxmiyieukfuyhldqdto.supabase.co/functions/v1/make-server-c6687586/market/quotes`
- `.../community/posts` → `{"success":true,"posts":[],"stats":{}}`
- 사이트에서 회원가입 → 글쓰기 → 좋아요·댓글

## 4. AI 자동화 (매일 예약 실행, Supabase Cron)
| 작업 | 시간(중국) | UTC cron | 내용 | 결과 |
|---|---|---|---|---|
| `morning` | 매일 08:00 | `0 0 * * *` | 원/위안 환율 + 7개 도시 날씨 + 오늘의 소식 3줄 | 메인 맨 위 "아침 브리핑" |
| `market` | 월~금 09:30 | `30 1 * * 1-5` | 시세 + 새 증권 기사 + 개장 브리핑 | 증권 섹션·페이지 |
| `question` | (꺼 둠) | `0 2 * * *` | **오늘의 질문은 그만 올림.** 실행돼도 새 글은 만들지 않고 예전 "[오늘의 질문]" 글만 지움. 예약을 지우려면 `select cron.unschedule('sinaview-question');` (예약 이름은 아래 설정과 같게) | — |
| `china-news` | 매일 12:00 | `0 4 * * *` | 중국 생활·정책 뉴스 2건 + 연태·청도 원문이 있으면 도시별 1건씩 한국어 기사 (최근 100건 보관) | 중국소식 섹션 |
| `visa` | 매일 17:00 | `0 9 * * *` | 대사관·이민관리국 새 공지 요약 (새 공지 있을 때만, 최대 2건, 최근 100건 보관) | 비자/서류 섹션 "최신 공지" |
| `weekly-top` | 일요일 20:00 | `0 12 * * 0` | 지난 7일 회원 글 TOP 5 정리 (회원 글 3개 미만이면 건너뜀) | 게시판 맨 위 공지 |
| (weekly-top 다음) | 일요일 20:00 | — | **주간 이슈**: Claude 가 지난 7일 중국정부망 최신 정책 + 매일 모아 둔 뉴스 제목 중 재중 한국인·외국인의 눈길을 끌 것(중요·필수·화제) 최대 4건을 골라 씀. 7일이 안 지났으면 건너뜀. 따로 돌릴 때는 `weekly-issue` (7일 상관없이 실행) | 비자/서류 `주간 이슈` 탭 (`/news/weekly-issue`) |
| `ai-answer` | 매시간 15분 | `15 * * * *` | 1~7일 동안 댓글 없는 질문 글에 AI 참고 답변 (한 번에 최대 3건) | 해당 글 댓글 |

- 실행 주소: `POST /automation/run/<작업>` + 헤더 `x-cron-secret: <CRON_SECRET>`
- 상태 확인: `GET /automation/status` (작업별 마지막 실행 시각·성공 여부, `claude` 항목에 Claude 오류가 있으면 표시)
- AI: 자동화 글은 GLM으로 먼저 쓰고, GLM 오류·검열 거부·형식 깨짐·한자 남음이면 Claude Sonnet 5(`SINAVIEW_CLAUDE_KEY`)로 다시 씀
- 자료 출처: 환율 open.er-api.com, 날씨 open-meteo.com, 뉴스 시나 뉴스, 공지 주중국 대한민국 대사관·중국 국가이민관리국
  (사이트 구조가 바뀌거나 해외 서버 접속을 막으면 해당 작업만 실패하고 나머지는 계속 동작)

### 지역 소식 자료처 (중국소식 > 지역 소식, `china-news` 작업)
기사에 도시 이름이 붙어 그 도시 '지역 소식'으로 올라간다. 원문을 베끼지 않고 AI가 한국어로 새로 정리하며, 3일(한인사회 소식은 21일) 넘은 원문과 관계없는 기사(정치 행사 등)는 버린다.

| 도시 | 자료처 | 읽는 곳 | 비고 |
|---|---|---|---|
| 옌타이(연태) | 水母网 (연태일보) | `http://news.shm.com.cn/` | 연태 지명이 제목에 있는 것만 |
| 옌타이(연태) | 胶东在线 烟台新闻 | `http://www.jiaodong.net/news/yantai/` | 연태 소식 전용 칸, GB2312 글자 |
| 칭다오(청도) | 青岛新闻网 | `https://news.qingdaonews.com/` | |
| 옌타이 | 아주경제 [중국 옌타이를 알다] 연재 | 아주경제 검색 | 한인사회 소식 (한국어), 한 달 1~2건 · 한인사회 소식 중 옌타이가 먼저 |
| 여러 도시 | 재외동포신문 도시 검색 | dongponews.net 검색 (연태·칭다오·웨이하이·다롄·선양·베이징·상하이·톈진·쑤저우·광저우·선전) | 한인회·상공회·한국학교 소식 (한국어) |
| 전국 | 시나 뉴스 | 전국 목록에서 도시 이름이 나오면 그 도시로 | |
| 칭다오·옌타이·웨이하이 | 주칭다오 총영사관 | 일반 공지(`m_24477`)·안전 공지(`m_26553`) | 제목에 옌타이·웨이하이가 나오면 그 도시, 아니면 칭다오 |
| 선양·대련 | 주선양 총영사관 | 공지사항(`m_638`) | 제목에 대련(다롄)이 나오면 대련 |
| 전국 (도시 없음) | 주중국 대한민국 대사관 | 영사소식(`m_1237`)·공지사항(`m_23095`)·해외여행안전정보(`m_26911`) | 30일 이내, 공관 돌아가며 한 번에 최대 3건, 맨 앞 |

- 같은 소식이 두 사이트에 함께 실리면(제목이 거의 같으면) 하나만 쓴다.
- **살펴봤지만 아직 안 붙인 곳 (2027-01 확인)**
  - 연태시 정부 사이트 `yantai.gov.cn`: 첫 화면이 전국 정치 뉴스 위주이고 기사 주소에 날짜가 없음 → 연태 전용 칸을 찾으면 추가
  - 中国日报 산둥판 `shandong.chinadaily.com.cn`: 영어 기사 (지금 본문 읽기는 중국어만 받음)
  - 주상하이·광저우 등 다른 총영사관: 게시판 번호를 찾으면 `EMBASSY_BOARDS`에 한 줄
  - 新京报·界面新闻·澎湃新闻: 전국 매체라 연태 기사만 따로 모은 목록이 없음 (전국 목록으로 들어오면 도시 이름으로 분류됨)
  - 연태한인회·大小新闻(연태일보 앱)·胶东头条 앱: 위챗·앱 전용이라 자동으로 읽을 수 없음
- **대사관·총영사관 사이트**는 같은 사이트가 `cn.mofa.go.kr` · `www.mofa.go.kr` · `overseas.mofa.go.kr` 세 주소로 열린다. 서버는 열리는 주소부터 차례로 시도한다(쿠키를 받고 다시 들어가야 열림). 게시판은 `server/index.tsx`의 `EMBASSY_BOARDS`에 `{ mission(공관 칸: cn-ko, cn-qingdao-ko …), id(게시판 번호), name, source, city? }`. 대사관 **사증 관련 공지사항(`m_1248`)**은 비자/서류(`visa` 작업)로 간다.
- **자료처가 잘 읽히는지:** `GET /automation/status` 의 `china-news-sources`·`visa-sources` 에 게시판마다 읽은 글 수가 남는다 (-1 = 못 읽음).
- **자료처 더하기:** `server/index.tsx`의 `CITY_NEWS_SOURCES`에 `{ city, url(목록 주소), link(기사 주소 모양, 연·월·일 세 칸), must?(제목에 있어야 할 말), source }` 한 줄. 한국어 언론은 `server/korean_city_news.ts`의 `KOREAN_CITY_SOURCES`.

### 설정 (한 번만)
1. Edge Functions → Secrets 에 `CRON_SECRET` 추가 (아무도 모를 긴 문자열)
2. Database → Extensions 에서 `pg_cron`, `pg_net` 켜기
3. SQL Editor 에서 아래를 실행 (첫 줄의 `<CRON_SECRET 값>`만 바꿔 넣기)
```sql
-- 예약 실행에 쓸 값 저장
create or replace function public.sinaview_run(job text) returns void language sql as $$
  select net.http_post(
    url := 'https://rpxmiyieukfuyhldqdto.supabase.co/functions/v1/make-server-c6687586/automation/run/' || job,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJweG1peWlldWtmdXlobGRxZHRvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTcwMzkxMTksImV4cCI6MjA3MjYxNTExOX0.H3lyRcpK6d3z24Y_ZgOOCoZ5n6U3WiZF1qZY3LNlYjA',
      'x-cron-secret', '<CRON_SECRET 값>'
    ),
    body := '{}'::jsonb
  );
$$;

select cron.schedule('sinaview-morning',    '0 0 * * *',    $$ select public.sinaview_run('morning') $$);
select cron.schedule('sinaview-market-0930','30 1 * * 1-5', $$ select public.sinaview_run('market') $$);
-- 오늘의 질문은 꺼 둠 (예약하지 않음)
select cron.schedule('sinaview-china-news', '0 4 * * *',    $$ select public.sinaview_run('china-news') $$);
select cron.schedule('sinaview-visa',       '0 9 * * *',    $$ select public.sinaview_run('visa') $$);
select cron.schedule('sinaview-weekly-top', '0 12 * * 0',   $$ select public.sinaview_run('weekly-top') $$);
select cron.schedule('sinaview-ai-answer',  '15 * * * *',   $$ select public.sinaview_run('ai-answer') $$);
```
- 바로 한 번 실행해 보기: `select public.sinaview_run('morning');` (1~2분 뒤 메인에 아침 브리핑)
- 등록 확인: `select jobname, schedule from cron.job;`
- 하나 끄기: `select cron.unschedule('sinaview-question');`
- 4번 SQL을 이미 실행했다면 함수(create ...)와 앞의 5개는 건너뛰고 **마지막 2줄(weekly-top, ai-answer)만** 실행하세요.
- 예전에 `sinaview-market-0930`을 이미 등록했다면 먼저 `select cron.unschedule('sinaview-market-0930');` 후 실행

## 5. AI 콘텐츠 관리 (CSM > AI 콘텐츠 탭)
- 상단 CSM → "AI 콘텐츠" 탭 → 운영자 비밀번호(`ADMIN_PASSWORD`) 입력
- 증권 기사·중국소식·비자 공지: 제목·분류·요약·본문 수정, 삭제, 📌 고정
  - 보관 개수: 증권 40건, 중국소식·비자 공지 100건. 넘으면 오래된 것부터 지워지지만 **고정한 기사는 지워지지 않음**
  - 삭제한 기사는 같은 원문으로 다시 쓰지 않음
- 증권 개장 브리핑·아침 브리핑(오늘의 소식 줄) 문구 수정 → 다음 자동 실행 때 새로 써짐
- 서버 주소(모두 헤더 `x-admin-password` 필요): `GET /admin/ai-content`, `PUT|DELETE /admin/ai-content/:market|china|visa/:id`, `PUT /admin/briefing/market`, `PUT /admin/briefing/morning`
