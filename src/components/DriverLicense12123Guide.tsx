// 12123 앱 사용 안내 — 벌금 납부 · 검사 표지 · 전자 면허증 · 전자 차량등록증을 화면 사진과 함께 단계별로 설명
// 화면 사진: public/driver-license/app12123 (정부·언론 공개 안내에서 가져와 이름·번호판·QR을 가림, 출처는 guide.source)
import { useEffect, useState, type ReactNode } from 'react';

const shot = (name: string) => `${import.meta.env.BASE_URL}driver-license/app12123/${name}.webp`;

type Step = {
  img: string;
  /** 가로로 넓은 사진: 자르지 않고 전체를 보여 줌 */
  wide?: boolean;
  title: string;
  /** 눌러야 할 중국어 버튼과 뜻 */
  keys?: [string, string][];
  desc?: string;
};

type Guide = {
  id: string;
  icon: string;
  color: string;
  title: string;
  zh: string;
  summary: string;
  steps: Step[];
  extra?: ReactNode;
  cautions: string[];
  source: { label: string; url: string }[];
};

const BEIJING = '베이징시 교통관리국';

const GUIDES: Guide[] = [
  {
    id: 'fine',
    icon: 'fa-money-bill-wave',
    color: '#e67e22',
    title: '벌금 내기',
    zh: '违法处理',
    summary: '카메라에 찍힌 교통 위반을 확인하고, 벌점 처리와 벌금 납부까지 앱에서 끝냅니다.',
    steps: [
      { img: 'fine-1', title: '홈에서 더보기', keys: [['更多', '더보기']], desc: '홈에 违法处理 아이콘이 보이면 바로 눌러도 됩니다.' },
      { img: 'fine-2', title: '위반 처리 메뉴', keys: [['违法处理', '위반 처리']] },
      { img: 'fine-3', title: '차량 선택', keys: [['查询', '조회']], desc: '주황색 违法未处理(미처리 위반)가 붙은 차를 고릅니다.' },
      { img: 'fine-4', title: '위반 고르기', keys: [['未处理', '미처리']], desc: '罚款은 벌금, 记分은 벌점입니다. 예: 罚款200元 记0分' },
      {
        img: 'fine-5',
        title: '사진과 내용 확인',
        keys: [
          ['加入处理清单', '처리 목록에 담기'],
          ['处理并缴款', '처리하고 납부'],
        ],
        desc: '내 차가 맞는지 보고 목록에 담은 뒤, 오른쪽 아래 버튼을 누릅니다.',
      },
      { img: 'fine-6', title: '안내문 동의', keys: [['阅读并同意', '읽고 동의']] },
      { img: 'fine-7', title: '벌점 확인', keys: [['确定', '확인']], desc: '이 위반을 더해도 12점이 되지 않는지 확인하라는 안내입니다.' },
      {
        img: 'fine-8',
        title: '결제',
        keys: [
          ['微信支付', '위챗페이'],
          ['支付宝支付', '알리페이'],
          ['去支付', '결제하기'],
        ],
      },
    ],
    extra: (
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-gray-700 leading-relaxed">
        <p className="font-semibold text-gray-900 mb-1">경찰에게 현장에서 처벌 결정서를 받았다면</p>
        <p>
          违法处理 대신 <Key zh="罚款缴纳" ko="벌금 납부" />를 누르고, 면허증이나 차량을 고르거나 결정서 번호(处罚决定书编号)를 입력해
          냅니다. <b>15일 안에</b> 내야 하고, 늦으면 하루에 벌금의 3%씩 더 붙습니다(원래 벌금액까지).
        </p>
      </div>
    ),
    cautions: [
      '앱에서는 벌금 200위안 이하인 카메라 단속만 처리할 수 있습니다. 나머지는 교통경찰 창구로 가야 합니다.',
      '벌점은 로그인한 사람의 면허에 쌓입니다. 처리하면 12점이 되는 위반은 앱에서 처리할 수 없습니다.',
      '결제가 안 끝났으면 网办进度(처리 현황)에서 이어서 내세요. 2시간 안에는 다른 곳에서 또 내지 마세요.',
      '强制措施凭证(강제 조치 증서)이나 违法行为处理通知书(위반 처리 통지서)를 받았다면 앱으로 처리할 수 없습니다.',
    ],
    source: [
      { label: BEIJING, url: 'https://jtgl.beijing.gov.cn/jgj/lszt/659722/10936724/10936727/543391608/index.html' },
      { label: '린펀시 교통경찰', url: 'https://www.thepaper.cn/newsDetail_forward_24531741' },
      { label: '선전시 교통경찰 안내', url: 'https://m.bendibao.com/show970573.html' },
    ],
  },
  {
    id: 'inspect',
    icon: 'fa-car-side',
    color: '#27ae60',
    title: '검사 표지 신청',
    zh: '免检车申领检验标志',
    summary: '검사소에 가지 않는 해에도 검사 표지는 신청해야 합니다. 보통 1영업일 안에 처리됩니다.',
    steps: [
      { img: 'inspect-1', title: '홈에서 더보기', keys: [['更多', '더보기']] },
      { img: 'inspect-2', title: '차량 업무 메뉴', keys: [['免检车申领检验标志', '면제 차량 검사 표지 신청']], desc: '机动车业务(차량 업무) 안에 있습니다.' },
      {
        img: 'inspect-3',
        title: '차량 선택',
        keys: [['阅读并同意', '읽고 동의']],
        desc: '내 차를 누르고 안내문에 동의합니다. 앱 버전에 따라 继续办理(계속하기)로 나옵니다.',
      },
      { img: 'inspect-4', title: '차량·보험 확인', keys: [['下一步', '다음']], desc: '보험 정보가 자동으로 안 뜨면 의무 보험(交强险)과 차선세(车船税) 사진을 올립니다.' },
      {
        img: 'inspect-5',
        title: '인증번호 입력',
        keys: [
          ['获取验证码', '인증번호 받기'],
          ['提交', '제출'],
        ],
      },
      {
        img: 'inspect-6',
        title: '신청 완료',
        keys: [['查看进度', '진행 상황 보기']],
        desc: '끝나면 홈 → 电子证件凭证 → 电子凭证에서 전자 표지를 볼 수 있습니다.',
      },
    ],
    extra: (
      <div>
        <p className="font-semibold text-gray-900 mb-2 text-sm">등록한 지 몇 년째인가요? (비영업용 소형 승용차)</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ['2·4·8년차', '앱으로 표지 신청'],
            ['6·10년차', '검사소 방문 검사'],
            ['10년 초과', '매년 검사소 검사'],
          ].map(([year, todo]) => (
            <div key={year} className="rounded-lg bg-gray-50 border border-gray-200 px-2 py-3">
              <div className="font-semibold text-gray-900 text-sm sm:text-base">{year}</div>
              <div className="text-xs sm:text-sm text-gray-600 mt-1">{todo}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    cautions: [
      '밀린 교통 위반과 사고를 먼저 처리해야 신청할 수 있습니다.',
      '기한 3개월 전부터 신청할 수 있습니다. 1~2개월 전에 미리 해 두세요. 기한을 넘기고 운전하다 단속되면 벌금 200위안과 벌점 1점입니다.',
      '승합차(面包车)이거나, 사람이 다친 사고나 불법 개조로 처벌받은 차는 앱으로 신청할 수 없고 검사소에서 검사받아야 합니다.',
    ],
    source: [
      { label: BEIJING, url: 'https://jtgl.beijing.gov.cn/jgj/lszt/659722/10936724/10936730/10937256/index.html' },
      { label: '후베이성 공안청', url: 'http://gat.hubei.gov.cn/bmdt/ztzl/2021n/jgywzl/aqxc/202112/t20211223_3928668.shtml' },
    ],
  },
  {
    id: 'license',
    icon: 'fa-id-card',
    color: '#3498db',
    title: '전자 운전면허증',
    zh: '电子驾驶证',
    summary: '종이 면허증과 효력이 같고 중국 어디서나 쓸 수 있습니다. 신청은 무료입니다.',
    steps: [
      { img: 'cert-home', wide: true, title: '전자 증명서 열기', keys: [['电子证件凭证', '전자 증명서']], desc: '로그인하면 홈 화면 위쪽에 있습니다.' },
      {
        img: 'license-2',
        title: '면허증 선택',
        keys: [
          ['电子驾驶证', '전자 운전면허증'],
          ['申领', '신청'],
        ],
        desc: '이미 신청했다면 사진처럼 点击查看(눌러서 보기)로 나옵니다.',
      },
      { img: 'license-3', title: '신청 완료', keys: [['查看进度', '진행 상황 보기']], desc: '1영업일 안에 앱으로 결과가 옵니다.' },
    ],
    cautions: [
      '면허가 압류·정지됐거나, 갱신·심사 기한이 지났거나, 벌점이 12점이면 신청할 수 없습니다.',
      'QR코드가 계속 바뀌기 때문에 캡처한 사진은 인정되지 않습니다. 앱을 켜서 보여 주세요.',
      '면허를 갱신하거나 차종이 바뀌면 다시 신청해야 합니다.',
    ],
    source: [
      { label: BEIJING, url: 'https://jtgl.beijing.gov.cn/jgj/lszt/659722/10936724/10936732/11073502/index.html' },
      { label: '선전시 공안국', url: 'https://www.sz.gov.cn/szzt2010/jjhlwzwfw/cgzs/content/post_10663383.html' },
      { label: '신화통신', url: 'https://www.xinhuanet.com/politics/20260917/5de59f964d8649619a8b0ee3e34cd81a/c.html' },
    ],
  },
  {
    id: 'vehicle',
    icon: 'fa-file-lines',
    color: '#8e44ad',
    title: '전자 차량등록증',
    zh: '电子行驶证',
    summary: '종이 行驶证(차량등록증)을 앱에 넣어 두는 것입니다. 중국 전국에서 쓸 수 있습니다.',
    steps: [
      { img: 'cert-home', wide: true, title: '전자 증명서 열기', keys: [['电子证件凭证', '전자 증명서']], desc: '로그인하면 홈 화면 위쪽에 있습니다.' },
      { img: 'vehicle-2', wide: true, title: '내 차 신청', keys: [['申领', '신청']], desc: '电子行驶证 줄에서 내 차 오른쪽의 버튼을 누르고 확인합니다.' },
      { img: 'vehicle-3', title: '등록증 보기', desc: '같은 줄을 누르면 전자 차량등록증이 열립니다.' },
    ],
    cautions: [
      '종이 차량등록증은 계속 차에 두고 다니세요.',
      '경찰이 확인할 때는 캡처한 사진 말고 앱 화면을 직접 보여 주세요.',
      '명의 이전 중, 압류, 도난 신고, 말소, 강제 폐차 대상인 차는 신청할 수 없습니다.',
    ],
    source: [{ label: '신화통신', url: 'https://www.news.cn/politics/20241201/165d33f58c6844aaa2bc5dbea3488fa7/c.html' }],
  },
];

function Key({ zh, ko }: { zh: string; ko: string }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[13px] font-medium text-white leading-snug">{zh}</span>
      <span className="text-[13px] text-gray-700">{ko}</span>
    </span>
  );
}

function ShotViewer({ guide, index, onMove, onClose }: { guide: Guide; index: number; onMove: (i: number) => void; onClose: () => void }) {
  const step = guide.steps[index];
  const last = guide.steps.length - 1;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && index > 0) onMove(index - 1);
      if (e.key === 'ArrowRight' && index < last) onMove(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, last, onMove, onClose]);
  const nav = 'px-4 py-2 rounded-full bg-white/90 text-gray-800 text-sm disabled:opacity-30';
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${guide.title} ${index + 1}단계 사진`}
      data-noswipe
      className="fixed inset-0 z-[60] bg-black/80 flex flex-col items-center justify-center p-4 gap-3"
      onClick={onClose}
    >
      <img
        src={shot(step.img)}
        alt={step.title}
        style={{ width: 'min(92vw, 520px)', height: 'min(76vh, 900px)', objectFit: 'contain' }}
        onClick={(e) => e.stopPropagation()}
      />
      <p className="text-sm text-white text-center">
        {index + 1}/{guide.steps.length} · {step.title}
      </p>
      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
        <button type="button" className={nav} disabled={index === 0} onClick={() => onMove(index - 1)}>
          이전
        </button>
        <button type="button" className={nav} onClick={onClose}>
          닫기
        </button>
        <button type="button" className={nav} disabled={index === last} onClick={() => onMove(index + 1)}>
          다음
        </button>
      </div>
    </div>
  );
}

export function App12123Guide() {
  const [activeId, setActiveId] = useState(GUIDES[0].id);
  const [zoom, setZoom] = useState<number | null>(null);
  const guide = GUIDES.find((g) => g.id === activeId) ?? GUIDES[0];

  return (
    <section className="mb-12">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 mb-5">
        {GUIDES.map((g) => {
          const on = g.id === guide.id;
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={on}
              onClick={() => setActiveId(g.id)}
              className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${on ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white hover:bg-gray-50'}`}
            >
              <i className={`fa-solid ${g.icon} text-xl shrink-0`} style={{ color: g.color }} aria-hidden="true"></i>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-gray-900 leading-snug">{g.title}</span>
                <span className="block text-xs text-gray-500 leading-snug">{g.zh}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
        <h3 className="text-xl font-semibold text-gray-900">
          {guide.title} <span className="text-base font-normal text-gray-500">{guide.zh}</span>
        </h3>
        <p className="text-sm sm:text-base text-gray-600 mt-1 mb-5">{guide.summary}</p>

        <ol className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-x-5">
          {guide.steps.map((step, i) => (
            <li key={`${guide.id}-${step.img}`} className="min-w-0">
              <button
                type="button"
                onClick={() => setZoom(i)}
                aria-label={`${i + 1}단계 사진 크게 보기`}
                className="block w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-100 cursor-zoom-in"
                style={{ aspectRatio: '9 / 16' }}
              >
                <img
                  src={shot(step.img)}
                  alt={`${guide.title} ${i + 1}단계: ${step.title}`}
                  loading="lazy"
                  className="block w-full h-full"
                  style={{ objectFit: step.wide ? 'contain' : 'cover', objectPosition: step.wide ? 'center' : 'top' }}
                />
              </button>
              <p className="mt-2 font-semibold text-[15px] text-gray-900 leading-snug">
                {i + 1}. {step.title}
              </p>
              {step.keys && (
                <div className="mt-1.5 flex flex-col items-start gap-1">
                  {step.keys.map(([zh, ko]) => (
                    <Key key={zh} zh={zh} ko={ko} />
                  ))}
                </div>
              )}
              {step.desc && <p className="mt-1.5 text-[13px] text-gray-600 leading-relaxed">{step.desc}</p>}
            </li>
          ))}
        </ol>

        {guide.extra && <div className="mt-6">{guide.extra}</div>}

        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="font-semibold text-sm text-gray-900 mb-1.5">주의할 점</p>
          <ul className="list-disc pl-5 space-y-1 text-sm text-gray-700 leading-relaxed">
            {guide.cautions.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>

        <p className="mt-4 text-xs text-gray-500 leading-relaxed">
          앱 버전과 지역에 따라 화면이 조금 다를 수 있습니다. 사진·내용 출처:{' '}
          {guide.source.map((s, i) => (
            <span key={s.url}>
              {i > 0 && ', '}
              <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                {s.label}
              </a>
            </span>
          ))}
        </p>
      </div>

      {zoom !== null && <ShotViewer guide={guide} index={zoom} onMove={setZoom} onClose={() => setZoom(null)} />}
    </section>
  );
}
