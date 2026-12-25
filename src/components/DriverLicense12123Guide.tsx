// 12123 앱 사용 안내 — 면허 신청 · 벌금 납부 · 학법 감점 · 만점 교육 · 검사 표지 · 전자 면허증 · 전자 차량등록증을 화면 사진과 함께 단계별로 설명
// 화면 사진: public/driver-license/app12123 (home-*·cert-*·license-4는 직접 캡처, 나머지는 정부·언론 공개 안내. 이름·번호판·QR은 가림, 출처는 guide.source)
import { useEffect, useState, type ReactNode } from 'react';
import { setAiTopic } from '../utils/aiAssistant';

const shot = (name: string) => `${import.meta.env.BASE_URL}driver-license/app12123/${name}.webp`;

type Step = {
  /** 화면 사진 이름. 사진이 없는 단계는 icon을 보여 줌 */
  img?: string;
  icon?: string;
  title: string;
  /** 눌러야 할 중국어 버튼과 뜻 */
  keys?: [string, string][];
  desc?: string;
  /** 꼭 봐야 할 한 줄 (빨간 상자로 강조) */
  warn?: string;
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
    id: 'apply',
    icon: 'fa-address-card',
    color: '#2c3e50',
    title: '운전면허 신청',
    zh: '申请驾驶证',
    summary: '서류 접수는 차량관리소(车管所) 창구에서 하고, 시험 예약과 시험비 납부를 앱에서 합니다.',
    steps: [
      {
        img: 'body-check',
        title: '신체검사 받기',
        keys: [
          ['体检室', '신체검사실'],
          ['驾驶人体检', '운전자 신체검사'],
        ],
        desc: '대부분 차량관리소 안에서 받고 바로 접수합니다. 몇 분이면 끝나고 비용은 30~50위안(칭다오 40위안)입니다.',
        warn: '자동 검사기는 중국 신분증만 되는 곳이 많아요. 외국인은 사람이 있는 검사실로 가세요.',
      },
      {
        img: 'home-office',
        title: '차량관리소에 접수',
        keys: [['线下网点', '오프라인 창구']],
        desc: '가까운 곳을 찾아 서류를 들고 가서 접수합니다. 도시마다 서류가 조금 다르니 먼저 전화로 확인하세요.',
      },
      { img: 'home-more', title: '접수 후 앱에서 더보기', keys: [['更多', '더보기']] },
      { img: 'exam-menu', title: '시험 예약 메뉴', keys: [['考试预约', '시험 예약']], desc: '驾驶证业务(면허 업무) 안에 있습니다.' },
      {
        img: 'exam-time',
        title: '시험장과 시간 고르기',
        keys: [
          ['自主预约', '직접 고르기'],
          ['服从安排', '자동 배정'],
          ['预约', '예약'],
        ],
        desc: '시험장을 고르고 날짜와 회차를 선택한 뒤, 문자 인증번호로 제출합니다.',
      },
      { img: 'exam-fee', title: '시험비 내기', keys: [['考试费缴纳', '시험비 납부']], desc: '예약 성공 문자를 받은 뒤 같은 메뉴에서 냅니다. 과목1 시험비는 약 80위안입니다(2026년, 지역마다 조금 다름).' },
      { icon: 'fa-pen-to-square', title: '필기시험(과목1) 보기', desc: '여권 원본을 가져가세요. 한국어로 볼 수 있고, 45분 동안 90점 이상이면 합격입니다. 떨어지면 그날 오후에 한 번 더 볼 수 있고, 추가 예약이나 비용은 없습니다.' },
      { icon: 'fa-id-card', title: '면허증 받기', desc: '한국 면허 교환은 여기서 끝납니다. 처음 따는 사람은 장내 기능(과목2)과 도로 주행·안전 상식(과목3)까지 봅니다.' },
    ],
    extra: (
      <div className="grid gap-3 md:grid-cols-2 text-sm text-gray-700 leading-relaxed">
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <p className="font-semibold text-gray-900 mb-1.5">준비할 서류</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>여권 원본과 사본</li>
            <li>거류증과 숙박 등기표(境外人员住宿登记表)</li>
            <li>운전자 신체검사서 (차량관리소 안이나 지정 병원에서 받음, 6개월 안에 받은 것, 약 30~50위안)</li>
            <li>한국 면허증 원본·사본과 중국어 번역본 (교환할 때만. 번역 회사 도장과 영업 허가증 사본 또는 공증 필요)</li>
            <li>흰 배경 증명사진 (장수는 도시마다 다름)</li>
          </ul>
        </div>
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <p className="font-semibold text-gray-900 mb-1.5">나는 어떤 방법일까?</p>
          <ul className="space-y-2">
            <li>
              <b>한국 면허가 있다면 — 교환</b>
              <br />
              승용차 면허는 필기시험(과목1)만 봅니다.
            </li>
            <li>
              <b>면허가 없다면 — 새로 따기</b>
              <br />
              보통 운전학원(驾校)에 등록하고, 학원이 접수를 도와줍니다.
            </li>
          </ul>
        </div>
      </div>
    ),
    cautions: [
      '중국에 머물 수 있는 기간이 3개월을 넘어야 신청할 수 있습니다.',
      '시험에 못 가면 하루 전까지 取消考试预约(예약 취소)를 하세요. 그냥 빠지면 불합격으로 처리됩니다.',
      '한 번 예약하면 같은 날 두 번까지 볼 수 있습니다. 두 번 다 떨어지면 보통 10일 뒤에 다시 예약하고 시험비도 다시 냅니다.',
      '앱에 시험 예약이 안 나오면 접수한 차량관리소 창구에서 예약할 수 있는지 물어보세요.',
    ],
    source: [
      { label: '국가이민관리국(랴오닝성 공안청)', url: 'https://gat.ln.gov.cn/gat/jffw_141458/gatjzfz/lngacrjzww/crjdt/2025071514394451313/index.shtml' },
      { label: '구이저우성 교통관리국(2026년 5월)', url: 'https://news.qq.com/rain/a/20260515A0651900' },
      { label: '푸저우시 공안국', url: 'https://gaj.fuzhou.gov.cn/jwxx/ztlm/rjzc/jgdt/202510/t20251017_5219481.htm' },
      { label: '칭다오 차량관리소 신체검사 사진·비용(관해신문)', url: 'https://m.guanhai.com.cn/p/290164.html' },
      { label: '칭다오 운전면허 시험비(2026)', url: 'https://tgnj.cn/news/335.html' },
    ],
  },
  {
    id: 'fine',
    icon: 'fa-money-bill-wave',
    color: '#e67e22',
    title: '벌금 내기',
    zh: '违法处理',
    summary: '카메라에 찍힌 교통 위반을 확인하고, 벌점 처리와 벌금 납부까지 앱에서 끝냅니다.',
    steps: [
      { img: 'home-fine', title: '홈에서 위반 처리', keys: [['违法处理', '위반 처리']], desc: '첫 화면에 바로 있습니다. 안 보이면 更多(더보기)를 누르세요.' },
      { img: 'fine-3', title: '차량 선택', keys: [['查询', '조회']], desc: '주황색 违法未处理(미처리 위반)가 붙은 차를 고릅니다.' },
      { img: 'fine-4', title: '위반 고르기', keys: [['未处理', '미처리']], desc: '罚款은 벌금, 记分은 벌점입니다. 예: 罚款200元 记0分' },
      {
        img: 'fine-5',
        title: '사진과 내용 확인',
        keys: [['加入处理清单', '처리 목록에 담기']],
        desc: '위반 줄을 누르면 사진이 나옵니다. 내 차가 맞는지 확인하세요.',
      },
      { img: 'fine-pay', title: '처리하고 납부', keys: [['处理并缴款', '처리하고 납부']], desc: '아래에 낼 벌금과 벌점이 표시됩니다.' },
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
          홈에서 <Key zh="更多" ko="더보기" /> → <Key zh="罚款缴纳" ko="벌금 납부" />를 누르고, 면허증이나 차량을 고르거나 결정서 번호(处罚决定书编号)를 입력해
          냅니다. <b>15일 안에</b> 내야 하고, 늦으면 하루에 벌금의 3%씩 더 붙습니다(원래 벌금액까지).
        </p>
      </div>
    ),
    cautions: [
      '앱에서는 벌금 200위안 이하인 카메라 단속만 처리할 수 있습니다. 나머지는 교통경찰 창구로 가야 합니다.',
      '벌점은 로그인한 사람의 면허에 쌓입니다. 처리하면 12점이 되는 위반은 앱에서 처리할 수 없습니다.',
      '결제가 안 끝났으면 홈 아래쪽 我的业务(내 업무, 예전 이름 网办进度)에서 이어서 내세요. 2시간 안에는 다른 곳에서 또 내지 마세요.',
      '强制措施凭证(강제 조치 증서)이나 违法行为处理通知书(위반 처리 통지서)를 받았다면 앱으로 처리할 수 없습니다.',
    ],
    source: [
      { label: BEIJING, url: 'https://jtgl.beijing.gov.cn/jgj/lszt/659722/10936724/10936727/543391608/index.html' },
      { label: '우한 번디바오', url: 'https://wh.bendibao.com/live/20231221/174051.shtm' },
      { label: '린펀시 교통경찰', url: 'https://www.thepaper.cn/newsDetail_forward_24531741' },
      { label: '선전시 교통경찰 안내', url: 'https://m.bendibao.com/show970573.html' },
    ],
  },
  {
    id: 'xuefa',
    icon: 'fa-book-open',
    color: '#f39c12',
    title: '학법 감점 신청',
    zh: '学法减分',
    summary: '30분 공부하고 시험에 합격하면 벌점 1점이 줄어듭니다. 벌점 주기(1년)마다 최대 6점까지 됩니다.',
    steps: [
      { img: 'home-xuefa', title: '홈에서 학법 감점', keys: [['学法减分', '학법 감점']], desc: '안 보이면 更多(더보기) → 学习教育业务(학습 교육) 안에 있습니다.' },
      {
        img: 'xf-apply',
        title: '온라인 학습 선택',
        keys: [
          ['网上学习', '온라인 학습'],
          ['提交申请', '신청하기'],
        ],
      },
      { img: 'xf-submit', title: '정보 확인 후 제출', keys: [['提交', '제출']], desc: '전화번호가 맞는지 보세요. 결과는 1영업일 안에 문자나 앱 알림으로 옵니다.' },
      { img: 'xf-go', title: '학습 시작', keys: [['前往学习', '학습하러 가기']], desc: '승인되면 같은 메뉴에 나옵니다. 안내문에 동의하고 얼굴 인증을 합니다.' },
      {
        img: 'xf-study',
        title: '30분 학습',
        keys: [
          ['视频学习', '동영상 학습'],
          ['文档学习', '문서 학습'],
        ],
        desc: '3일 안에 합쳐서 30분을 채웁니다. 중간에 얼굴 확인이 나옵니다.',
      },
      { img: 'xf-done', title: '학습 제출', keys: [['提交学习', '학습 제출']], desc: '진행률이 100%가 되면 누릅니다.' },
      { img: 'xf-exam', title: '시험 시작', keys: [['前往考试', '시험 보러 가기']], desc: '학습을 마치고 7영업일 안에 봐야 합니다.' },
      { img: 'xf-quiz', title: '20문제 풀기', keys: [['下一题', '다음 문제']], desc: '문제당 60초입니다. 3문제를 틀리면 바로 불합격입니다. 끝나면 얼굴 인증을 하고 결과가 나옵니다.' },
    ],
    cautions: [
      '밀린 교통 위반을 먼저 처리해야 신청할 수 있습니다. 벌금은 줄지 않고 벌점만 줄어듭니다.',
      '불합격하면 24시간 안에 다시 볼 수 있고, 재시험은 두 번까지입니다.',
      '벌점이 이미 12점이면 신청할 수 없습니다. 만점 교육을 받아야 합니다.',
      '면허가 수습 기간(实习期)이거나 정지 중일 때, 내 차의 검사 기한이 지났을 때도 신청할 수 없습니다.',
      '최근 세 번의 벌점 주기 안에 음주운전, 사고 후 도주, 가짜 번호판, 벌점 거래로 처벌받았다면 신청할 수 없습니다.',
    ],
    source: [
      { label: '류판수이시 교통경찰(2025년 12월)', url: 'https://www.gzlps.gov.cn/ywdt/bmzx/jt/202512/t20251223_89080821.html' },
      { label: '소후 안내(2026년 1월)', url: 'https://www.sohu.com/a/976501100_121106869' },
    ],
  },
  {
    id: 'fullscore',
    icon: 'fa-graduation-cap',
    color: '#c0392b',
    title: '만점 교육 신청',
    zh: '满分学习考试',
    summary: '벌점이 12점이 되면 받는 교육입니다. 승용차 면허는 7일 교육을 받고 시험에 합격해야 합니다.',
    steps: [
      { img: 'home-more', title: '홈에서 더보기', keys: [['更多', '더보기']] },
      { img: 'fs-menu', title: '만점 학습 메뉴', keys: [['满分学习考试', '만점 학습·시험']], desc: '学习教育业务(학습 교육) 안에 있습니다. 앱에 따라 满分学习으로 나옵니다.' },
      {
        icon: 'fa-location-dot',
        title: '도시와 일수 고르기',
        keys: [
          ['教育城市', '교육 도시'],
          ['教育天数', '교육 일수'],
          ['下一步', '다음'],
        ],
        desc: '면허를 받은 곳, 위반한 곳, 위반을 처리한 곳 중에서 고릅니다.',
      },
      {
        icon: 'fa-calendar-check',
        title: '현장 교육 예약 후 제출',
        keys: [
          ['教育地点', '교육 장소'],
          ['教育日期', '교육 날짜'],
          ['提交', '제출'],
        ],
        desc: '하루에 한 번만 고를 수 있습니다.',
      },
      {
        icon: 'fa-laptop',
        title: '온라인 학습',
        keys: [
          ['网络教育', '온라인 교육'],
          ['开始学习', '학습 시작'],
        ],
        desc: '현장 교육이 없는 날에 합니다. 하루 3시간을 그날 안에 채워야 1일로 인정됩니다.',
      },
      { icon: 'fa-school', title: '현장 교육', desc: '여권 등 신분증 원본을 들고 15분 전에 도착해, 들어갈 때와 나올 때 모두 출석 확인을 합니다.' },
      {
        img: 'exam-time',
        title: '시험 예약',
        keys: [['考试预约', '시험 예약']],
        desc: '교육을 마치면 만점 학습 메뉴에서 시험 업무를 제출하고, 접수되면 시험장과 시간을 고릅니다.',
      },
      { img: 'exam-fee', title: '시험비 내고 응시', keys: [['考试费缴纳', '시험비 납부']], desc: '예약된 날 필기시험을 봅니다. 떨어지면 10일 뒤에 다시 예약합니다.' },
    ],
    extra: (
      <div>
        <p className="font-semibold text-gray-900 mb-2 text-sm">7일 교육은 이렇게 채웁니다 (승용차 면허, 첫 번째 만점)</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ['현장 교육', '2일 이상'],
            ['현장 + 온라인', '합쳐서 5일 이상'],
            ['나머지', '자율 학습'],
          ].map(([name, days]) => (
            <div key={name} className="rounded-lg bg-gray-50 border border-gray-200 px-2 py-3">
              <div className="font-semibold text-gray-900 text-sm sm:text-base">{name}</div>
              <div className="text-xs sm:text-sm text-gray-600 mt-1">{days}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    cautions: [
      '밀린 교통 위반과 사고를 먼저 처리해야 신청할 수 있습니다.',
      '통지서를 받고 30일 안에 교육을 받지 않으면 면허 사용이 정지됩니다. 교육 기간에는 운전할 수 없습니다.',
      '벌점이 24점 이상이거나 같은 주기에 두 번째 만점이면 교육 기간이 늘고 도로 주행 시험도 봅니다.',
      '합격한 뒤 시험을 본 곳의 차량관리소에서 확인서를 받아야 벌점이 지워지는 도시도 있습니다. 시험장에서 꼭 물어보세요.',
    ],
    source: [
      { label: '광저우시 공안국', url: 'https://gaj.gz.gov.cn/zzzq/bsfw/jjyw/content/post_10270360.html' },
      { label: '선전 번디바오(차량관리소)', url: 'https://sz.bendibao.com/jt/202115/855386.htm' },
      { label: '난창시 교통관리국', url: 'https://ncjj.nc.gov.cn/ncjtglj/wnfw/202502/15c73eff37e14b2a9369a04195290b38.shtml' },
      { label: '구이저우성 교통관리국(시험 예약 화면)', url: 'https://news.qq.com/rain/a/20260515A0651900' },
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
      { img: 'home-more', title: '홈에서 더보기', keys: [['更多', '더보기']] },
      { img: 'inspect-2', title: '차량 업무 메뉴', keys: [['免检车申领检验标志', '면제 차량 검사 표지 신청']], desc: '机动车业务(차량 업무) 안에 있습니다.' },
      {
        img: 'inspect-3',
        title: '차량 선택',
        keys: [['阅读并同意', '읽고 동의']],
        desc: '내 차를 누르고 안내문에 동의합니다. 앱 버전에 따라 继续办理(계속하기)로 나옵니다.',
      },
      { img: 'inspect-4', title: '차량·보험 확인', keys: [['下一步', '다음']], desc: '보험 정보가 자동으로 안 뜨면 의무 보험(交强险)과 차선세(车船税) 사진을 올립니다. 종이 표지도 필요하면 此处申领을 누르세요.' },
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
      { label: '충칭시 교통경찰(2026년 11월)', url: 'https://www.sohu.com/a/1097546037_121123732' },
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
      { img: 'home-cert', title: '전자 증명서 열기', keys: [['电子证件凭证', '전자 증명서']], desc: '로그인하면 홈 화면 위쪽에 있습니다.' },
      {
        img: 'cert-license',
        title: '면허증 선택',
        keys: [
          ['电子驾驶证', '전자 운전면허증'],
          ['申领', '신청'],
        ],
        desc: '이미 신청했다면 사진처럼 已申领(신청 완료) 아래에 나옵니다.',
      },
      { img: 'license-3', title: '신청 완료', keys: [['查看进度', '진행 상황 보기']], desc: '1영업일 안에 앱으로 결과가 옵니다.' },
      { img: 'license-4', title: '면허증 보기', keys: [['点击查看', '눌러서 보기']], desc: '2번 화면에서 면허증을 누르면 열립니다. 사진은 개인정보를 가린 왼쪽 절반입니다.' },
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
      { img: 'home-cert', title: '전자 증명서 열기', keys: [['电子证件凭证', '전자 증명서']], desc: '로그인하면 홈 화면 위쪽에 있습니다.' },
      { img: 'vehicle-2', title: '내 차 신청', keys: [['申领', '신청']], desc: '电子行驶证 줄에서 내 차 오른쪽의 버튼을 누르고 확인합니다.' },
      { img: 'cert-vehicle', title: '신청한 등록증 찾기', keys: [['点击查看', '눌러서 보기']], desc: '신청이 끝나면 已申领(신청 완료) 아래에 나옵니다.' },
      { img: 'vehicle-3', title: '등록증 보기', desc: '줄을 누르면 전자 차량등록증이 열립니다.' },
    ],
    cautions: [
      '종이 차량등록증은 계속 차에 두고 다니세요.',
      '경찰이 확인할 때는 캡처한 사진 말고 앱 화면을 직접 보여 주세요.',
      '명의 이전 중, 압류, 도난 신고, 말소, 강제 폐차 대상인 차는 신청할 수 없습니다.',
    ],
    source: [{ label: '신화통신', url: 'https://www.news.cn/politics/20241201/165d33f58c6844aaa2bc5dbea3488fa7/c.html' }],
  },
];

// 오른쪽 아래 AI 로봇에게 보내는 참고 내용: 이 탭의 안내 전체를 짧은 글로 (안내를 고치면 AI도 같이 바뀜)
function app12123AiGuide(current: Guide) {
  const body = GUIDES.map((g) => {
    const steps = g.steps
      .map((step, i) => {
        const keys = step.keys?.map(([zh, ko]) => `${zh}(${ko})`).join(' → ');
        return `${i + 1}. ${step.title}${keys ? ` [누를 버튼: ${keys}]` : ''}${step.desc ? ` — ${step.desc}` : ''}${step.warn ? ` (중요: ${step.warn})` : ''}`;
      })
      .join('\n');
    const cautions = g.cautions.length ? `\n주의: ${g.cautions.join(' / ')}` : '';
    return `■ ${g.title} (${g.zh})\n${g.summary}\n${steps}${cautions}`;
  }).join('\n\n');
  return `[交管12123 앱 사용 안내 — 이 사이트의 '12123 앱' 탭 내용]
사용자는 지금 交管12123 앱 사용 안내 중 '${current.title}(${current.zh})'을 보고 있습니다.
아래 안내를 먼저 근거로 삼아 한국어로 단계별로 짧게 답하세요. 앱 메뉴·버튼 이름은 중국어 원문과 한국어 뜻을 함께 쓰세요 (예: 考试预约(시험 예약)).
안내에 없는 내용이나 지역마다 다른 내용은 추측하지 말고, 앱 안의 안내나 차량관리소(车管所)·교통경찰(交警) 창구에 확인하라고 말해 주세요.

${body}`;
}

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
  // 사진이 있는 단계끼리만 넘긴다
  const shots = guide.steps.flatMap((s, i) => (s.img ? [i] : []));
  const prev = shots.filter((i) => i < index).pop();
  const next = shots.find((i) => i > index);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && prev !== undefined) onMove(prev);
      if (e.key === 'ArrowRight' && next !== undefined) onMove(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, onMove, onClose]);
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
        src={shot(step.img ?? '')}
        alt={step.title}
        style={{ width: 'min(92vw, 520px)', height: 'min(76vh, 900px)', objectFit: 'contain' }}
        onClick={(e) => e.stopPropagation()}
      />
      <p className="text-sm text-white text-center">
        {index + 1}/{guide.steps.length} · {step.title}
      </p>
      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
        <button type="button" className={nav} disabled={prev === undefined} onClick={() => prev !== undefined && onMove(prev)}>
          이전
        </button>
        <button type="button" className={nav} onClick={onClose}>
          닫기
        </button>
        <button type="button" className={nav} disabled={next === undefined} onClick={() => next !== undefined && onMove(next)}>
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

  // 이 탭에서는 오른쪽 아래 AI 로봇이 보이고, 12123 앱에 대해 물어볼 수 있음 (탭을 떠나면 다시 숨김)
  useEffect(() => {
    setAiTopic({
      key: '12123',
      greeting: '12123 앱 도우미예요',
      sub: `지금 보는 '${guide.title}'을 포함해 交管12123 앱 사용법을 물어보세요`,
      questions: [
        `${guide.title}은 어떤 순서로 하나요?`,
        '앱에서 메뉴가 안 보이면 어디서 찾나요?',
        '필기시험 예약을 취소하려면 어떻게 하나요?',
        '벌금 납부와 벌점 처리는 어떻게 하나요?',
      ],
      guide: app12123AiGuide(guide),
    });
  }, [guide]);
  useEffect(() => () => setAiTopic(null), []);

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
            <li key={`${guide.id}-${step.title}`} className="min-w-0">
              {step.img ? (
                <button
                  type="button"
                  onClick={() => setZoom(i)}
                  aria-label={`${i + 1}단계 사진 크게 보기`}
                  className="block w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-100 cursor-zoom-in"
                  style={{ aspectRatio: '1 / 2' }}
                >
                  <img
                    src={shot(step.img)}
                    alt={`${guide.title} ${i + 1}단계: ${step.title}`}
                    loading="lazy"
                    className="block w-full h-full"
                    style={{ objectFit: 'contain' }}
                  />
                </button>
              ) : (
                <div
                  className="flex w-full items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50"
                  style={{ aspectRatio: '1 / 2' }}
                >
                  <i className={`fa-solid ${step.icon} text-5xl sm:text-6xl`} style={{ color: guide.color }} aria-hidden="true"></i>
                </div>
              )}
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
              {step.warn && (
                <p className="mt-2 flex gap-1.5 rounded-lg border border-[#f5c6c0] bg-[#fdf0ef] px-2.5 py-2 text-[13px] font-semibold text-[#c0392b] leading-snug">
                  <i className="fa-solid fa-triangle-exclamation mt-[2px] text-[12px]" aria-hidden="true"></i>
                  <span>{step.warn}</span>
                </p>
              )}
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
          앱 버전과 지역에 따라 화면이 조금 다를 수 있습니다. 사진 속 날짜는 예시로 바꾼 것입니다. 사진·내용 출처:{' '}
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
