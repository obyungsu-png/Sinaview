import { useState, type ReactNode } from 'react';

// 흐리게 가린 중국어: 가린 글자에는 pointer-events-none — 안쪽 단어(누르면 뜻 팝업)가 탭을 가로채면
// 모바일에서 눌러도 안 풀리던 문제. 탭은 항상 감싼 버튼이 받아서 한자를 보여 줌

const HAN_RUN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+/g;
const HAN_ONLY = /^[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+$/;
const HAN_ANY = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

export const hasChineseText = (text: string) => HAN_ANY.test(text);

export function ChineseParts({ text, open = false, onOpen }: { text: string; open?: boolean; onOpen?: () => void }) {
  if (open || !hasChineseText(text)) return <>{text}</>;
  return (
    <>
      {text.split(HAN_RUN).map((part, i) =>
        HAN_ONLY.test(part) ? (
          onOpen ? (
            <button key={i} type="button" onClick={onOpen} aria-label="한자 보기" className="inline text-inherit">
              <span className="blur-[4px] select-none pointer-events-none" aria-hidden>{part}</span>
            </button>
          ) : (
            <span key={i} className="blur-[4px] select-none pointer-events-none" aria-hidden>{part}</span>
          )
        ) : (
          part
        ),
      )}
    </>
  );
}

export function BlurredChinese({ children, className = '', inline = false }: { children: ReactNode; className?: string; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  if (open) return <span lang="zh-CN" className={className}>{children}</span>;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="한자 보기"
      className={`${inline ? 'inline-block max-w-full align-middle' : 'block w-full'} text-left`}
    >
      <span className={`${inline ? 'inline-block' : 'block'} blur-[5px] select-none pointer-events-none ${className}`} aria-hidden>
        {children}
      </span>
    </button>
  );
}

export function BlurredChineseParts({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (open || !hasChineseText(text)) return <>{text}</>;
  return <ChineseParts text={text} onOpen={() => setOpen(true)} />;
}
