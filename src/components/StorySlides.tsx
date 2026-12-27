// 안내 글 맨 위 "설명 영상"처럼 천천히 넘어가는 사진 슬라이드
// - 사진은 아주 천천히 확대되며(켄 번스) 6초마다 부드럽게 바뀜, 위에 진행 막대
// - 누르면 멈춤/재생, 양옆 둥근 화살표(컴퓨터)·손가락 밀기(휴대폰)로 넘김
// - 배경 음악: 파일 없이 브라우저에서 만드는 중국풍 음악 (고쟁 가락 + 대북·목탁 리듬, 처음엔 꺼짐, 버튼으로 켬)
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

/** 중국풍 배경음 (Web Audio): 고쟁 가락 + 대북·목탁·셰이커 리듬, 기대감 도는 8마디 (파일 없음, 버튼으로 켬) */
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
      (ctx as AudioContext & { master?: GainNode }).master?.gain.linearRampToValueAtTime(0, end + 0.5);
      window.setTimeout(() => ctx.close(), 700);
    }
    setOn(false);
  };

  const start = () => {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 1.2);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6000;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 24;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    master.connect(lp).connect(comp).connect(ctx.destination);
    (ctx as AudioContext & { master?: GainNode }).master = master;
    ctxRef.current = ctx;

    // 공용 화이트노이즈 (북·목탁·셰이커·심벌·빌드업용)
    const noiseBuf = (() => {
      const len = Math.floor(ctx.sampleRate);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    })();

    const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

    // 고쟁처럼 뜯는 소리: 빠르게 커졌다 천천히 사라짐, 처음에 살짝 위에서 내려오는 음
    const pluck = (m: number, at: number, vol = 0.07, len = 2.0) => {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(3800, at);
      f.frequency.exponentialRampToValueAtTime(650, at + 0.7);
      o.type = 'triangle';
      o2.type = 'sawtooth';
      const p = hz(m);
      o.frequency.setValueAtTime(p * 1.014, at);
      o.frequency.exponentialRampToValueAtTime(p, at + 0.06);
      o2.frequency.setValueAtTime(p * 2, at);
      const g2 = ctx.createGain();
      g2.gain.value = 0.1;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vol, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g);
      o2.connect(g2).connect(g);
      g.connect(f).connect(master);
      o.start(at);
      o2.start(at);
      o.stop(at + len + 0.05);
      o2.stop(at + len + 0.05);
    };

    // 낮은 베이스 (통통 울림)
    const bass = (m: number, at: number, vol = 0.15, len = 0.5) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz(m), at);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vol, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, at + len);
      o.connect(g).connect(master);
      o.start(at);
      o.stop(at + len + 0.03);
    };

    // 대북(큰 북) — 낮게 울리는 타격
    const drum = (at: number, vol = 0.5, pitch = 92, len = 0.4) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(pitch * 1.9, at);
      o.frequency.exponentialRampToValueAtTime(pitch, at + 0.09);
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + len);
      o.connect(g).connect(master);
      o.start(at);
      o.stop(at + len + 0.02);
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      const nf = ctx.createBiquadFilter();
      nf.type = 'lowpass';
      nf.frequency.value = 380;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.5, at);
      ng.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
      n.connect(nf).connect(ng).connect(master);
      n.start(at);
      n.stop(at + 0.08);
    };

    // 목탁 — 짧고 또렷한 '딱'
    const wood = (at: number, vol = 0.05, freq = 2000) => {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = 8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.045);
      n.connect(f).connect(g).connect(master);
      n.start(at);
      n.stop(at + 0.06);
    };

    // 셰이커 — 고주파로 사르르
    const shaker = (at: number, vol = 0.03) => {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 6500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.035);
      n.connect(f).connect(g).connect(master);
      n.start(at);
      n.stop(at + 0.05);
    };

    // 심벌(찰랑) — 마디 시작 강조
    const splash = (at: number, vol = 0.045) => {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 5200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.85);
      n.connect(f).connect(g).connect(master);
      n.start(at);
      n.stop(at + 1.0);
    };

    // 빌드업 — 끝에서 사르르 올라가 다음 마디를 기대하게
    const riser = (at: number, dur = 0.45, vol = 0.035) => {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      n.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(1600, at);
      f.frequency.exponentialRampToValueAtTime(7000, at + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.05);
      n.connect(f).connect(g).connect(master);
      n.start(at);
      n.stop(at + dur + 0.1);
    };

    // ── 곡 구성: 120 BPM, 4/4, 8마디 = 16초 루프 ──
    const BEAT = 0.5;
    const BAR = BEAT * 4;
    const BARS = 8;
    const LOOP = BAR * BARS;
    // D 궁조 5음 (D E F# A B)
    const D4 = 62, E4 = 64, Fs4 = 66, A4 = 69, B4 = 71;
    const D5 = 74, E5 = 76, Fs5 = 78, A5 = 81;
    const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81];
    const up = (m: number) => scale.find((s) => s > m) ?? m + 2;
    // 마디별 베이스 근음: D-D-B-B-D-D-B-A  (A로 끝나 다음 D로 기대감)
    const roots = [50, 50, 47, 47, 50, 50, 47, 45];
    // 근음별 아르페지오 (8분음표 8개)
    const arpByRoot: Record<number, number[]> = {
      50: [62, 66, 69, 74, 69, 66, 69, 74],
      47: [59, 62, 66, 71, 66, 62, 66, 71],
      45: [57, 64, 69, 76, 69, 64, 69, 76],
    };
    // 멜로디: [박, 음, 길이(박)]
    const melody: [number, number, number][][] = [
      [[0, A4, 0.5], [0.5, B4, 0.5], [1, D5, 1], [2, B4, 0.5], [2.5, A4, 0.5], [3, Fs4, 1]],
      [[0, E4, 0.5], [0.5, Fs4, 0.5], [1, A4, 1], [2, B4, 0.5], [2.5, D5, 0.5], [3, E5, 1]],
      [[0, Fs5, 0.5], [0.5, E5, 0.5], [1, D5, 0.5], [1.5, B4, 0.5], [2, A4, 0.5], [2.5, B4, 0.5], [3, D5, 1]],
      [[0, E5, 0.5], [0.5, D5, 0.5], [1, B4, 0.5], [1.5, A4, 0.5], [2, Fs4, 1], [3, E4, 1]],
      [[0, A4, 0.5], [0.5, B4, 0.5], [1, D5, 0.5], [1.5, E5, 0.5], [2, Fs5, 1], [3, E5, 0.5], [3.5, D5, 0.5]],
      [[0, B4, 0.5], [0.5, D5, 0.5], [1, E5, 1], [2, D5, 0.5], [2.5, B4, 0.5], [3, A4, 1]],
      [[0, D5, 0.5], [0.5, E5, 0.5], [1, Fs5, 0.5], [1.5, A5, 0.5], [2, Fs5, 0.5], [2.5, E5, 0.5], [3, D5, 1]],
      [[0, B4, 0.5], [0.5, A4, 0.5], [1, Fs4, 1], [2, E4, 1], [3, D4, 1]],
    ];

    const scheduleLoop = (t0: number) => {
      for (let bar = 0; bar < BARS; bar++) {
        const tb = t0 + bar * BAR;
        const root = roots[bar];
        const arp = arpByRoot[root];

        // 베이스: 박마다 통통 (1·3박 강하게)
        for (let b = 0; b < 4; b++) {
          bass(root, tb + b * BEAT, b % 2 === 0 ? 0.16 : 0.11, b % 2 === 0 ? 0.5 : 0.38);
        }
        // 아르페지오: 8분음표로 흐르는 고쟁
        for (let k = 0; k < 8; k++) {
          pluck(arp[k], tb + k * 0.25, 0.032 + (k % 2 === 0 ? 0.008 : 0), 0.6);
        }
        // 멜로디 (+ 첫 박에 살짝 꾸밈음)
        for (const [beat, m, dur] of melody[bar]) {
          const at = tb + beat * BEAT;
          pluck(m, at, 0.085, 0.5 + dur * 0.8);
          if (beat === 0) pluck(up(m), at - 0.08, 0.028, 0.4);
        }
        // 대북: 기본 그루브 (1·3박 강, 사이에 약하게)
        drum(tb, 0.5, 88, 0.42);
        drum(tb + 1.5 * BEAT, 0.16, 96, 0.28);
        drum(tb + 2 * BEAT, 0.34, 88, 0.4);
        drum(tb + 3.5 * BEAT, 0.16, 96, 0.28);
        // 대북 롤: 4·8마디 끝에서 다음을 기대하게 (작게→크게)
        if (bar === 3 || bar === 7) {
          drum(tb + 3 * BEAT, 0.28, 92, 0.3);
          drum(tb + 3.25 * BEAT, 0.34, 92, 0.3);
          drum(tb + 3.5 * BEAT, 0.42, 96, 0.32);
          drum(tb + 3.75 * BEAT, 0.5, 100, 0.34);
        }
        // 목탁: 오프비트 '딱'
        for (let k = 0; k < 4; k++) wood(tb + k * BEAT + BEAT * 0.5, 0.042, k % 2 === 0 ? 2100 : 1800);
        // 셰이커: 8분음표로 사르르
        for (let k = 0; k < 8; k++) shaker(tb + k * 0.25, k % 2 === 0 ? 0.026 : 0.034);
        // 심벌: 1·5마디 시작 강조
        if (bar === 0 || bar === 4) splash(tb, 0.045);
        // 빌드업: 8마디 끝 → 루프 시작, 4마디 끝 → 후반부
        if (bar === 7) riser(tb + 3.25 * BEAT, 0.75, 0.045);
        else if (bar === 3) riser(tb + 3.4 * BEAT, 0.6, 0.03);
      }
    };

    // 미리 조금씩 예약해 박자를 정확하게 (루프 단위)
    let nextStart = ctx.currentTime + 0.12;
    const tick = () => {
      const c = ctxRef.current;
      if (!c) return;
      if (nextStart < c.currentTime - 0.5) nextStart = c.currentTime + 0.1;
      while (nextStart < c.currentTime + 0.8) {
        scheduleLoop(nextStart);
        nextStart += LOOP;
      }
    };
    tick();
    timer.current = window.setInterval(tick, 250);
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
