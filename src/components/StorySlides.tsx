// 안내 글 맨 위 "설명 영상"처럼 천천히 넘어가는 사진 슬라이드
// - 사진은 아주 천천히 확대되며(켄 번스) 6초마다 부드럽게 바뀜, 위에 진행 막대
// - 누르면 멈춤/재생, 양옆 둥근 화살표(컴퓨터)·손가락 밀기(휴대폰)로 넘김
// - 배경 음악: 「风过中韩街」 (public/audio/story-bgm.mp3, 처음엔 꺼짐, 버튼으로 켬)
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Music, Pause, Play } from 'lucide-react';

export interface StorySlide {
  img: string;
  step?: string; // 작은 글씨 (예: 1단계)
  title: string;
  text?: string;
}

const DURATION = 6000;
const ARROW =
  'absolute top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/85 backdrop-blur shadow-md hidden sm:flex items-center justify-center text-gray-800 transition opacity-0 group-hover:opacity-100 hover:bg-white';

/** 배경 음악: 글마다 고를 수 있음 (기본 「风过中韩街」 public/audio/story-bgm.mp3), 글을 열면 바로 켜짐 · 버튼으로 끔 · 반복 재생 · 부드럽게 커지고 작아짐
 *  auto=true 면 화면이 열리자마자 재생 (브라우저가 막으면 꺼진 상태로 두고 버튼으로 켬) */
export const BGM = '/audio/story-bgm.mp3'; // 글에 음악을 따로 안 정하면 이 음악
// 사이트 전체에서 음악은 한 곡만: 새 곡이 켜지면 다른 곡은 멈추고, 다른 페이지로 넘어가면 이전 페이지 곡은 멈춤
type BgmPlayer = { halt: () => void; mountedAt: number };
const players = new Set<BgmPlayer>();
const haltOthers = (me: BgmPlayer) => players.forEach((p) => p !== me && p.halt());
if (typeof window !== 'undefined') {
  // 주소(#/...)가 바뀌면 = 다른 페이지: 방금(1.5초 안) 열린 새 페이지의 음악만 남기고 멈춤
  const onPageChange = () => {
    const now = Date.now();
    players.forEach((p) => now - p.mountedAt > 1500 && p.halt());
  };
  window.addEventListener('hashchange', onPageChange);
  window.addEventListener('popstate', onPageChange);
}

export function useBgm(src: string, auto = false) {
  const [on, setOn] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const fade = useRef<number>();
  const ramp = (to: number, done?: () => void) => {
    const a = audio.current;
    if (!a) return;
    window.clearInterval(fade.current);
    fade.current = window.setInterval(() => {
      const v = a.volume + (to > a.volume ? 0.05 : -0.05);
      if ((to > a.volume && v >= to) || (to <= a.volume && v <= to)) {
        a.volume = Math.max(0, Math.min(1, to));
        window.clearInterval(fade.current);
        done?.();
      } else a.volume = Math.max(0, Math.min(1, v));
    }, 60);
  };
  const disarm = useRef(() => {}); // 브라우저가 막았을 때 '첫 클릭에 켜기' 대기를 푸는 함수
  // 다른 곡이 켜지거나 페이지가 바뀌면 바로 멈춤 (첫 클릭 대기도 풀어서 나중에 갑자기 켜지지 않게)
  const me = useRef<BgmPlayer>({ halt: () => {}, mountedAt: Date.now() });
  me.current.halt = () => {
    disarm.current();
    window.clearInterval(fade.current);
    audio.current?.pause();
    setOn(false);
  };
  useEffect(() => {
    const player = me.current;
    players.add(player);
    return () => { players.delete(player); };
  }, []);
  const start = () => {
    disarm.current();
    haltOthers(me.current);
    if (!audio.current) {
      audio.current = new Audio(src);
      audio.current.loop = true;
    }
    const a = audio.current;
    a.volume = 0;
    a.play().then(() => ramp(0.6)).catch(() => setOn(false));
    setOn(true);
  };
  const stop = () => {
    disarm.current();
    setOn(false);
    ramp(0, () => audio.current?.pause());
  };
  useEffect(() => {
    if (!auto || !src) {
      return () => {
        window.clearInterval(fade.current);
        audio.current?.pause();
      };
    }
    // 바로 재생 시도 → 브라우저가 막으면 첫 클릭·터치·키 입력 때 켬 (음악 버튼은 버튼대로)
    let off = () => {};
    const arm = () => {
      const kick = (e: Event) => {
        if ((e.target as Element | null)?.closest?.('[data-sv-bgm]')) return;
        off();
        start();
      };
      window.addEventListener('pointerdown', kick);
      window.addEventListener('keydown', kick);
      off = () => {
        window.removeEventListener('pointerdown', kick);
        window.removeEventListener('keydown', kick);
      };
      disarm.current = off;
    };
    if (!audio.current) {
      audio.current = new Audio(src);
      audio.current.loop = true;
    }
    const a = audio.current;
    a.volume = 0;
    setOn(true);
    haltOthers(me.current);
    a.play().then(() => ramp(0.6)).catch(() => arm()); // 막혀도 켜진 상태로 두고 첫 클릭·터치 때 소리
    return () => {
      off();
      window.clearInterval(fade.current);
      audio.current?.pause();
    };
  }, []);
  return { on, toggle: () => (on ? stop() : start()) };
}

export function StorySlides({ slides, music: musicSrc = BGM, autoplay = true }: { slides: StorySlide[]; music?: string; autoplay?: boolean }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const music = useBgm(musicSrc, autoplay);
  const n = slides.length;

  useEffect(() => {
    if (paused) return;
    const t = window.setTimeout(() => setI((v) => (v + 1) % n), DURATION);
    return () => window.clearTimeout(t);
  }, [i, paused, n]);

  const go = (d: number) => setI((v) => (v + d + n) % n);
  // 휴대폰: 손가락으로 옆으로 밀어 넘기기
  const drag = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  return (
    <div
      className="group relative mt-4 w-full aspect-[4/5] sm:aspect-[16/9] overflow-hidden rounded-xl bg-gray-900 select-none touch-pan-y"
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse') drag.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
          swiped.current = true;
          go(dx < 0 ? 1 : -1);
        }
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      <style>{`@keyframes sv-kb{from{transform:scale(1)}to{transform:scale(1.09)}}@keyframes sv-bar{from{width:0}to{width:100%}}@keyframes sv-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}`}</style>
      {slides.map((s, k) => (
        <img
          key={s.img}
          src={s.img}
          alt=""
          loading={k === 0 ? 'eager' : 'lazy'}
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-[1200ms] motion-reduce:!animate-none"
          style={{
            opacity: k === i ? 1 : 0,
            animation: k === i ? `sv-kb ${DURATION + 1200}ms ease-out forwards ${paused ? 'paused' : 'running'}` : 'none',
          }}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/30" />

      {/* 진행 막대 */}
      <div className="absolute top-3 left-3 right-3 flex gap-1">
        {slides.map((_, k) => (
          <span key={k} className="flex-1 h-[3px] rounded-full bg-white/30 overflow-hidden">
            <span
              key={k === i ? `on-${i}` : k}
              className="block h-full bg-white"
              style={
                k < i
                  ? { width: '100%' }
                  : k === i
                    ? { animation: `sv-bar ${DURATION}ms linear forwards ${paused ? 'paused' : 'running'}` }
                    : { width: 0 }
              }
            />
          </span>
        ))}
      </div>

      {/* 누르면 멈춤 (밀어서 넘겼을 땐 멈추지 않음) */}
      <button
        onClick={() => {
          if (swiped.current) return void (swiped.current = false);
          setPaused((p) => !p);
        }}
        aria-label={paused ? '재생' : '멈춤'}
        className="absolute inset-0"
      />

      {/* 양옆 둥근 화살표 (게시판 사진과 같은 모양, 컴퓨터는 마우스 올리면 보임) */}
      <button onClick={() => go(-1)} aria-label="이전" className={`${ARROW} left-2.5`}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button onClick={() => go(1)} aria-label="다음" className={`${ARROW} right-2.5`}>
        <ChevronRight className="h-5 w-5" />
      </button>

      {/* 글 */}
      <div key={i} className="pointer-events-none absolute left-5 right-5 bottom-14 sm:left-8 sm:bottom-16 text-white" style={{ animation: 'sv-up 700ms ease-out both' }}>
        {slides[i].step && <div className="text-[13px] font-semibold text-white/75">{slides[i].step}</div>}
        <div className="mt-1 text-[22px] sm:text-[30px] font-bold leading-snug tracking-[-0.02em] whitespace-pre-line">{slides[i].title}</div>
        {slides[i].text && <p className="mt-1.5 text-[14.5px] sm:text-[16px] text-white/85 leading-relaxed whitespace-pre-line">{slides[i].text}</p>}
      </div>

      {/* 아래 조작 줄 */}
      <div className="absolute left-3 right-3 bottom-3 flex items-center gap-1.5 text-white">
        <button onClick={() => setPaused((p) => !p)} aria-label={paused ? '재생' : '멈춤'} className="w-8 h-8 rounded-full bg-black/35 flex items-center justify-center">
          {paused ? <Play className="w-3.5 h-3.5 fill-white" /> : <Pause className="w-3.5 h-3.5 fill-white" />}
        </button>
        <span className="ml-1 text-[12.5px] text-white/70 tabular-nums">
          {i + 1}/{n}
        </span>
        <button
          onClick={music.toggle}
          data-sv-bgm
          className={`ml-auto h-8 px-3 rounded-full flex items-center gap-1.5 text-[12.5px] font-medium ${music.on ? 'bg-white text-gray-900' : 'bg-black/35 text-white'}`}
        >
          <Music className="w-3.5 h-3.5" />
          {music.on ? '음악 끄기' : '음악 켜기'}
        </button>
      </div>
    </div>
  );
}
