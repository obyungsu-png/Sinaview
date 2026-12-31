// AI 도우미(오른쪽 아래 동그란 버튼)와 다른 화면을 잇는 작은 연결 고리
// - 화면이 "지금 보고 있는 내용"을 알려 두면, AI 창을 열었을 때 바로 물어볼 수 있는 버튼이 보인다
// - askAi() 는 AI 창을 열고 질문을 바로 보낸다

export type AiContext = {
  title: string; // AI 창 위에 보일 이름 (예: '운전면허 12번 문제')
  label: string; // 사용자 말풍선에 보일 짧은 질문
  prompt: string; // 실제로 AI 에게 보내는 질문 (문제·보기·정답 포함)
  // 있으면 AI 질문 대신 이 버튼 (예: 만점 교육 '요점 포인트')
  // - reply: 누르면 AI 창 안에 준비된 정리(ask = 사용자 말풍선)를 바로 보여 줌 (AI를 기다리지 않음)
  // - run: 누르면 AI 창을 닫고 다른 화면을 엶
  action?: { label: string; run?: () => void; ask?: string; reply?: string };
};

const CONTEXT_EVENT = 'ai-assistant:context';
const ASK_EVENT = 'ai-assistant:ask';

let current: AiContext | null = null;

export function setAiContext(context: AiContext | null) {
  current = context;
  window.dispatchEvent(new Event(CONTEXT_EVENT));
}

export function getAiContext() {
  return current;
}

export type AiAsk = Pick<AiContext, 'label' | 'prompt'> & { fresh?: boolean };

export function askAi(context: AiAsk) {
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: context }));
}

export function onAiContextChange(listener: () => void) {
  window.addEventListener(CONTEXT_EVENT, listener);
  return () => window.removeEventListener(CONTEXT_EVENT, listener);
}

export function onAiAsk(listener: (context: AiAsk) => void) {
  const handler = (e: Event) => listener((e as CustomEvent).detail);
  window.addEventListener(ASK_EVENT, handler);
  return () => window.removeEventListener(ASK_EVENT, handler);
}

// 화면이 AI 도우미에게 "이 주제로 도와줘"를 알려 둠 (예: 운전면허 12123 앱 탭)
// - 평소 로봇 버튼을 숨기는 화면에서도 주제가 있으면 오른쪽 아래 로봇이 보임
// - guide: AI 에게 함께 보내는 참고 내용 (그 화면의 안내 글)
export type AiTopic = { key: string; greeting: string; sub: string; questions: string[]; guide: string };

const TOPIC_EVENT = 'ai-assistant:topic';
let topic: AiTopic | null = null;

export function setAiTopic(next: AiTopic | null) {
  topic = next;
  window.dispatchEvent(new Event(TOPIC_EVENT));
}

export function getAiTopic() {
  return topic;
}

export function onAiTopicChange(listener: () => void) {
  window.addEventListener(TOPIC_EVENT, listener);
  return () => window.removeEventListener(TOPIC_EVENT, listener);
}

// AI 창만 열기 (휴대폰 검색창의 AI 버튼)
const OPEN_EVENT = 'ai-assistant:open';
export function openAi() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}
export function onAiOpen(listener: () => void) {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
