// 운전면허 동영상 강의 (Bilibili에 올리고 사이트에 넣어 보여 줌)
//
// 영상 넣는 법
// 1. Bilibili에 영상을 올리면 주소가 https://www.bilibili.com/video/BV1xx411c7mD 처럼 나옵니다.
//    BV로 시작하는 부분(BV1xx411c7mD)을 아래 bvid 에 넣으면 강의 페이지에 바로 나옵니다.
// 2. duration 에 영상 길이(예: '18:30')를 적습니다.
// 3. starts 에는 "이 장의 설명이 영상 몇 초부터 시작하는지"를 적습니다. (분×60 + 초, 예: 3분 20초 → 200)
//    문제 해설의 '▶ 해설 영상' 버튼을 누르면 그 장의 시작 지점부터 재생됩니다. 적지 않으면 처음부터 재생.
//    장 번호: 1 도로 통행 규정 · 2 위반 및 처벌 · 3 면허·차량 관리 · 4 교통 신호
//             5 안전·문명 운전 · 6 차량 기초 · 7 신에너지차 · 8 스마트 보조주행 · 9 고속도로 응급처치
//    교통 표지판 영상은 sign(표지판·노면 표시), sig(신호등·수신호) 로 적습니다.
// bvid 가 비어 있으면 '영상 준비 중'으로 보이고, 문제 해설에도 버튼이 나오지 않습니다.

export type LicenseVideoCategory = '과목1 이론' | '교통 표지판' | '시험 팁';

export type LicenseVideo = {
  id: string;
  category: LicenseVideoCategory;
  title: string;
  desc: string;
  bvid: string;
  duration?: string;
  thumb: string;
  starts?: Partial<Record<number | 'sign' | 'sig', number>>;
};

export const LICENSE_VIDEO_CATEGORIES: ('전체' | LicenseVideoCategory)[] = ['전체', '과목1 이론', '교통 표지판', '시험 팁'];

export const LICENSE_VIDEOS: LicenseVideo[] = [
  {
    id: 'rules',
    category: '과목1 이론',
    title: '과목1 핵심 ① 통행 규정·벌점·면허 관리',
    desc: '1~3장: 속도·차로·우선 통행, 위반 벌점과 처벌, 면허·차량 관리',
    bvid: '',
    thumb: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=640&h=360&fit=crop',
    starts: {},
  },
  {
    id: 'safety',
    category: '과목1 이론',
    title: '과목1 핵심 ② 안전 운전·차량 지식·고속도로',
    desc: '5~9장: 안전·문명 운전, 차량 기초, 신에너지차, 보조주행, 고속도로 응급처치',
    bvid: '',
    thumb: 'https://images.unsplash.com/photo-1485463611174-f302f6a5c1c9?w=640&h=360&fit=crop',
    starts: {},
  },
  {
    id: 'signs',
    category: '교통 표지판',
    title: '교통 표지판·노면 표시·신호등 한 번에 정리',
    desc: '4장과 그림 문제: 표지판 모양·색 구분, 노면 표시, 신호등, 교통경찰 수신호',
    bvid: '',
    thumb: 'https://images.unsplash.com/photo-1502764613149-7f1d229e2300?w=640&h=360&fit=crop',
    starts: {},
  },
  {
    id: 'tips',
    category: '시험 팁',
    title: '자주 틀리는 문제와 시험 당일 준비',
    desc: '헷갈리는 숫자·함정 문제, 12123 예약, 시험장 순서, 떨어졌을 때 재시험',
    bvid: '',
    thumb: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=640&h=360&fit=crop',
    starts: {},
  },
];

/** Bilibili 플레이어 주소 (t = 시작 초) */
export function bilibiliPlayerUrl(bvid: string, t = 0) {
  const p = new URLSearchParams({ bvid, page: '1', autoplay: '1', high_quality: '1', danmaku: '0' });
  if (t > 0) p.set('t', String(t));
  return `https://player.bilibili.com/player.html?${p.toString()}`;
}

/** 문제(장 번호·문제 종류)에 맞는 해설 영상과 시작 초. 올린 영상이 없으면 null */
export function videoForQuestion(q: { c: number; k?: 'pic' | 'sign' | 'sig' }): { video: LicenseVideo; t: number } | null {
  const id = q.k === 'sign' || q.k === 'sig' || q.c === 4 ? 'signs' : q.c <= 3 ? 'rules' : 'safety';
  const video = LICENSE_VIDEOS.find((v) => v.id === id);
  if (!video?.bvid) return null;
  const key = id === 'signs' && (q.k === 'sign' || q.k === 'sig') ? q.k : q.c;
  return { video, t: video.starts?.[key] ?? 0 };
}
