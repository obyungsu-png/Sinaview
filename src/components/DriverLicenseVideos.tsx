// 운전면허 동영상 강의: 강의 페이지 · 영상 재생 창 · 문제 해설의 '▶ 해설 영상' 버튼
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LICENSE_VIDEOS, LICENSE_VIDEO_CATEGORIES, bilibiliPlayerUrl, videoForQuestion, type LicenseVideo } from '../data/driverLicenseVideos';

type Playing = { video: LicenseVideo; t: number } | null;

function VideoModal({ playing, onClose }: { playing: NonNullable<Playing>; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  const { video, t } = playing;
  return createPortal(
    <div className="fixed inset-0 z-[1000] bg-black/80 flex items-center justify-center p-3" onClick={onClose} role="dialog" aria-modal="true" aria-label={video.title}>
      <div className="w-full max-w-[960px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 mb-2 text-white">
          <h3 className="flex-1 text-[15px] sm:text-base font-medium leading-snug">{video.title}</h3>
          <button type="button" onClick={onClose} aria-label="닫기" className="w-10 h-10 rounded-full hover:bg-white/15 flex-none">
            <i className="fa-solid fa-xmark text-xl"></i>
          </button>
        </div>
        <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden">
          <iframe
            src={bilibiliPlayerUrl(video.bvid, t)}
            title={video.title}
            className="absolute inset-0 w-full h-full"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
          ></iframe>
        </div>
        <p className="mt-2 text-xs text-white/70">
          {t > 0 && `${Math.floor(t / 60)}분 ${t % 60}초부터 재생 · `}영상이 안 나오면{' '}
          <a href={`https://www.bilibili.com/video/${video.bvid}${t > 0 ? `?t=${t}` : ''}`} target="_blank" rel="noopener noreferrer" className="underline">
            Bilibili에서 보기
          </a>
        </p>
      </div>
    </div>,
    document.body,
  );
}

/** 문제 해설 안의 '▶ 해설 영상' 버튼 (그 장 설명이 나오는 지점부터 재생). 올린 영상이 없으면 안 보임 */
export function QuestionVideoButton({ q }: { q: { c: number; k?: 'pic' | 'sign' | 'sig' } }) {
  const [playing, setPlaying] = useState<Playing>(null);
  const match = videoForQuestion(q);
  if (!match) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setPlaying(match)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#fbcfd0] bg-white text-sm text-[#e0464b] hover:bg-[#fff1f1]"
      >
        <i className="fa-solid fa-circle-play"></i> 해설 영상
      </button>
      {playing && <VideoModal playing={playing} onClose={() => setPlaying(null)} />}
    </>
  );
}

/** 동영상 강의 페이지 */
export function LicenseVideoPage() {
  const [category, setCategory] = useState<(typeof LICENSE_VIDEO_CATEGORIES)[number]>('전체');
  const [playing, setPlaying] = useState<Playing>(null);
  const list = LICENSE_VIDEOS.filter((v) => category === '전체' || v.category === category);
  return (
    <div className="max-w-[1200px] mx-auto px-4 py-8">
      <div className="py-4 text-sm text-gray-500 border-b mb-6">현재 위치: 홈 &gt; 동영상 강의</div>

      <div className="mb-6">
        <h2 className="text-3xl mb-2">동영상 강의</h2>
        <p className="text-gray-600">과목1 핵심을 4개 영상으로 정리했어요. 문제를 풀다가 해설의 ▶ 해설 영상 버튼을 누르면 그 부분부터 바로 볼 수 있어요.</p>
      </div>

      <div className="flex gap-2.5 mb-8 overflow-x-auto pb-2">
        {LICENSE_VIDEO_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            aria-pressed={category === c}
            className={`px-5 py-2 border rounded-full whitespace-nowrap transition-colors ${
              category === c ? 'bg-[#37a7f0] border-[#37a7f0] text-white' : 'bg-white border-gray-300 hover:bg-blue-50 hover:border-blue-400'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {list.map((video) => {
          const ready = !!video.bvid;
          return (
            <button
              key={video.id}
              type="button"
              disabled={!ready}
              onClick={() => setPlaying({ video, t: 0 })}
              className={`text-left bg-white border border-gray-200 rounded-lg overflow-hidden transition-shadow group ${ready ? 'hover:shadow-lg cursor-pointer' : 'cursor-default'}`}
            >
              <div className="relative aspect-video bg-gray-200">
                <img src={video.thumb} alt="" loading="lazy" className={`w-full h-full object-cover ${ready ? 'group-hover:scale-105 transition-transform duration-300' : 'opacity-60'}`} />
                <span className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">{LICENSE_VIDEOS.indexOf(video) + 1}강</span>
                {ready ? (
                  <>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-14 h-14 bg-white/90 rounded-full flex items-center justify-center shadow">
                        <i className="fa-solid fa-play text-xl ml-1" style={{ color: '#37a7f0' }}></i>
                      </div>
                    </div>
                    {video.duration && <div className="absolute bottom-2 right-2 bg-black/75 text-white text-xs px-2 py-1 rounded">{video.duration}</div>}
                  </>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="px-3 py-1.5 rounded-full bg-white/90 text-sm text-gray-600">
                      <i className="fa-regular fa-clock mr-1.5"></i>영상 준비 중
                    </span>
                  </div>
                )}
              </div>
              <div className="p-4">
                <span className="inline-block text-xs px-2 py-1 rounded mb-2" style={{ backgroundColor: '#e3f2fd', color: '#37a7f0' }}>
                  {video.category}
                </span>
                <h3 className={`font-medium text-gray-800 mb-1.5 leading-snug ${ready ? 'group-hover:text-blue-600' : ''}`}>{video.title}</h3>
                <p className="text-sm text-gray-500 leading-snug">{video.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-12 grid md:grid-cols-3 gap-5">
        <div className="p-6 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg border border-blue-200">
          <div className="w-12 h-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: '#37a7f0' }}>
            <i className="fa-solid fa-lightbulb text-white text-xl"></i>
          </div>
          <h4 className="font-medium mb-2">문제 풀이와 함께</h4>
          <p className="text-sm text-gray-600">틀린 문제의 해설에서 ▶ 해설 영상을 누르면 그 장 설명부터 재생돼요.</p>
        </div>
        <div className="p-6 bg-gradient-to-br from-green-50 to-green-100 rounded-lg border border-green-200">
          <div className="w-12 h-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: '#27ae60' }}>
            <i className="fa-solid fa-list-ol text-white text-xl"></i>
          </div>
          <h4 className="font-medium mb-2">처음이라면 순서대로</h4>
          <p className="text-sm text-gray-600">1강 → 2강 → 3강으로 과목1 범위를 한 번 보고, 4강으로 시험을 준비하세요.</p>
        </div>
        <div className="p-6 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg border border-purple-200">
          <div className="w-12 h-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: '#9b59b6' }}>
            <i className="fa-solid fa-mobile-screen text-white text-xl"></i>
          </div>
          <h4 className="font-medium mb-2">중국에서도 휴대폰으로</h4>
          <p className="text-sm text-gray-600">영상은 Bilibili로 재생돼서 중국에서도 끊기지 않고 볼 수 있어요.</p>
        </div>
      </div>

      {playing && <VideoModal playing={playing} onClose={() => setPlaying(null)} />}
    </div>
  );
}
