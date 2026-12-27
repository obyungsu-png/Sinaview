// 안내 글 맨 위 "설명 영상"처럼 천천히 넘어가는 사진 슬라이드
// - 사진은 아주 천천히 확대되며(켄 번스) 6초마다 부드럽게 바뀜, 위에 진행 막대
// - 누르면 멈춤/재생, 좌우 화살표로 넘김
// - 배경 음악: 파일 없이 브라우저에서 만드는 잔잔한 소리 (처음엔 꺼짐, 버튼으로 켬)
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Music, Pause, Play } from 'lucide-react';

export interface StorySlide {
  img: string;
  step?: string; // 작은 글씨 (예: 1단계)
  title: string;
  text?: string;
}

const DURATION = 6000;

/** 잔잔한 배경음 (Web Audio): 화음 4개를 천천히 돌림 */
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
    lp.frequency.value = 1400;
    master.connect(lp).connect(ctx.destination);
    (ctx as AudioContext & { master?: GainNode }).master = master;
    ctxRef.current = ctx;

    // C maj7 → A m7 → F maj7 → G6 (MIDI 음 번호)
    const chords = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 53, 57, 64], [43, 50, 59, 64]];
    const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
    const LEN = 4;
    let i = 0;
    const play = () => {
      const c = ctxRef.current;
      if (!c) return;
      const t = c.currentTime + 0.05;
      const chord = chords[i++ % chords.length];
      chord.forEach((m, k) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = k === 0 ? 'sine' : 'triangle';
        o.frequency.value = hz(m);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(k === 0 ? 0.05 : 0.028, t + 1.4);
        g.gain.linearRampToValueAtTime(0, t + LEN + 1.2);
        o.connect(g).connect(master);
        o.start(t);
        o.stop(t + LEN + 1.3);
      });
      // 위에서 톡톡 떨어지는 작은 음 (화음 안의 음)
      [0, 1.5, 2.5].forEach((d, k) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'sine';
        o.frequency.value = hz(chord[(k + 1) % 4] + 12);
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.02, t + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.6);
        o.connect(g).connect(master);
        o.start(t + d);
        o.stop(t + d + 1.7);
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

  return (
    <div className="relative mt-4 w-full aspect-[4/5] sm:aspect-[16/9] overflow-hidden rounded-xl bg-gray-900 select-none">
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

      {/* 누르면 멈춤 */}
      <button onClick={() => setPaused((p) => !p)} aria-label={paused ? '재생' : '멈춤'} className="absolute inset-0" />

      {/* 글 */}
      <div key={i} className="pointer-events-none absolute left-5 right-5 bottom-14 sm:left-8 sm:bottom-16 text-white" style={{ animation: 'sv-up 700ms ease-out both' }}>
        {slides[i].step && <div className="text-[13px] font-semibold text-white/75">{slides[i].step}</div>}
        <div className="mt-1 text-[22px] sm:text-[30px] font-bold leading-snug tracking-[-0.02em] whitespace-pre-line">{slides[i].title}</div>
        {slides[i].text && <p className="mt-1.5 text-[14.5px] sm:text-[16px] text-white/85 leading-relaxed whitespace-pre-line">{slides[i].text}</p>}
      </div>

      {/* 아래 조작 줄 */}
      <div className="absolute left-3 right-3 bottom-3 flex items-center gap-1.5 text-white">
        <button onClick={() => go(-1)} aria-label="이전" className="w-8 h-8 rounded-full bg-black/35 flex items-center justify-center">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button onClick={() => setPaused((p) => !p)} aria-label={paused ? '재생' : '멈춤'} className="w-8 h-8 rounded-full bg-black/35 flex items-center justify-center">
          {paused ? <Play className="w-3.5 h-3.5 fill-white" /> : <Pause className="w-3.5 h-3.5 fill-white" />}
        </button>
        <button onClick={() => go(1)} aria-label="다음" className="w-8 h-8 rounded-full bg-black/35 flex items-center justify-center">
          <ChevronRight className="w-4 h-4" />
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
