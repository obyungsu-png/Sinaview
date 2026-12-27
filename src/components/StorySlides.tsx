// 안내 글 맨 위 "설명 영상"처럼 천천히 넘어가는 사진 슬라이드
// - 사진은 아주 천천히 확대되며(켄 번스) 6초마다 부드럽게 바뀜, 위에 진행 막대
// - 누르면 멈춤/재생, 양옆 둥근 화살표(컴퓨터)·손가락 밀기(휴대폰)로 넘김
// - 배경 음악: 파일 없이 브라우저에서 만드는 중국풍 고쟁 가락 (5음 음계, 처음엔 꺼짐, 버튼으로 켬)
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

/** 중국풍 배경음 (Web Audio): 고쟁처럼 뜯는 5음 음계 가락 */
function useAmbient() {
  const ctxRef = useRef<AudioContext | null>(null);
  const timer = useRef<number>();
  const [on, setOn] = useState(false);

  const stop = () => {
    window.clearInterval(timer.current);
    const ctx = ctxRef.current;
    ctxRef.current = null;
    if (ctx) {
      const end = ctx.currentTime;
      (ctx as AudioContext & { master?: GainNode }).master?.gain.linearRampToValueAtTime(0, end + 0.6);
      window.setTimeout(() => ctx.close(), 800);
    }
    setOn(false);
  };

  const start = () => {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 1.5);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4500;
    master.connect(lp).connect(ctx.destination);
    (ctx as AudioContext & { master?: GainNode }).master = master;
    ctxRef.current = ctx;

    // 중국풍: 5음 음계(D 궁조: D E F# A B) 가야금·고쟁 같은 뜯는 소리 + 낮은 지속음
    const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
    // 고쟁처럼 뜯는 소리: 빠르게 커졌다 천천히 사라짐, 처음에 살짝 위에서 내려오는 음
    const pluck = (c: AudioContext, m: number, at: number, vol = 0.07, len = 2.2) => {
      const o = c.createOscillator();
      const o2 = c.createOscillator();
      const g = c.createGain();
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(3200, at);
      f.frequency.exponentialRampToValueAtTime(700, at + 0.8);
      o.type = 'triangle';
      o2.type = 'sawtooth';
      const p = hz(m);
      o.frequency.setValueAtTime(p * 1.012, at);
      o.frequency.exponentialRampToValueAtTime(p, at + 0.08);
      o2.frequency.setValueAtTime(p * 2, at);
      const g2 = c.createGain();
      g2.gain.value = 0.12;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vol, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g);
      o2.connect(g2).connect(g);
      g.connect(f).connect(master);
      o.start(at);
      o2.start(at);
      o.stop(at + len + 0.05);
      o2.stop(at + len + 0.05);
    };
    // 한 마디 8박 (박당 0.5초) 가락 4마디를 돌림. 0 = 쉼
    const D = 62, E = 64, Fs = 66, A = 69, B = 71, D2 = 74, E2 = 76;
    const phrases = [
      [A, 0, B, A, Fs, 0, E, 0],
      [D, 0, E, Fs, A, 0, 0, 0],
      [B, 0, D2, B, A, 0, Fs, A],
      [E, 0, Fs, E, D, 0, 0, 0],
      [A, 0, B, D2, E2, 0, D2, 0],
      [B, A, Fs, 0, E, 0, D, 0],
    ];
    const bass = [D - 24, D - 24, B - 36, A - 36, D - 24, D - 24];
    const BEAT = 0.5;
    const LEN = BEAT * 8;
    let i = 0;
    const play = () => {
      const c = ctxRef.current;
      if (!c) return;
      const t = c.currentTime + 0.2;
      const k = i++ % phrases.length;
      // 낮은 음 (마디 처음에 한 번, 길게)
      pluck(c, bass[k], t, 0.06, 3.8);
      pluck(c, bass[k] + 7, t + 0.02, 0.03, 3.5);
      phrases[k].forEach((m, n) => {
        if (!m) return;
        const at = t + n * BEAT;
        pluck(c, m, at, 0.065);
        // 가끔 꾸밈음 (바로 위 음을 살짝)
        if (n === 0 && k % 2 === 0) pluck(c, m + 2, at - 0.09, 0.025, 0.4);
      });
    };
    play();
    timer.current = window.setInterval(play, LEN * 1000);
    setOn(true);
  };

  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return { on, toggle: () => (on ? stop() : start()) };
}

export function StorySlides({ slides }: { slides: StorySlide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const music = useAmbient();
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
          className={`ml-auto h-8 px-3 rounded-full flex items-center gap-1.5 text-[12.5px] font-medium ${music.on ? 'bg-white text-gray-900' : 'bg-black/35 text-white'}`}
        >
          <Music className="w-3.5 h-3.5" />
          {music.on ? '음악 끄기' : '음악 켜기'}
        </button>
      </div>
    </div>
  );
}
