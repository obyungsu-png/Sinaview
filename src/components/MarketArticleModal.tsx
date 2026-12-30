import { useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';
import { MarketNewsItem, timeAgo } from '../utils/market';
import { KeyPointsBox, HighlightedText, SourceBox } from './ArticleParts';
import { topicNewsPhoto } from '../utils/newsPhoto';

/** AI가 한국어로 다시 쓴 증권 기사 - 사이트 안에서 바로 읽기 */
export function MarketArticleModal({ article, onClose }: { article: MarketNewsItem; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  const topicText = [article.title, article.summary, article.content, ...(article.keyPoints ?? []).map((k) => `${k.label} ${k.text}`)].filter(Boolean).join(' ');

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <article
        className="bg-white w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-3 flex items-center justify-between">
          <span className="text-xs font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded">{article.category}</span>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100" aria-label="닫기">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        <div className="px-5 py-5">
          <h2 className="text-[19px] sm:text-2xl font-bold text-gray-900 leading-snug">{article.title}</h2>
          <div className="mt-2 text-xs text-gray-500 flex flex-wrap items-center gap-x-2">
            {article.isSample ? (
              <span className="text-orange-600">예시 기사</span>
            ) : (
              <>
                <span className="flex items-center gap-1 text-teal-700"><Sparkles className="w-3.5 h-3.5" /> AI 기사</span>
                <span>·</span>
                <span>{timeAgo(article.publishedAt)}</span>
              </>
            )}
          </div>
          <KeyPointsBox keyPoints={article.keyPoints} summary={article.summary} image={topicNewsPhoto(topicText)} tag={article.category} />
          <HighlightedText className="mt-5 text-[15px] text-gray-800 leading-[1.8]" text={article.content || article.summary} keyPoints={article.keyPoints} />
          {article.isSample ? (
            <p className="mt-6 pt-4 border-t border-gray-100 text-xs text-gray-400 leading-relaxed">
              화면 구성을 보여 주기 위한 예시 기사입니다. AI 기사가 준비되면 실제 뉴스로 자동으로 바뀝니다.
            </p>
          ) : (
            <SourceBox
              source={article.source}
              sourceOriginal={article.sourceOriginal}
              originalTitle={article.originalTitle}
              url={article.url}
              date={article.publishedAt}
              note="AI가 위 원문을 바탕으로 한국어로 요약·재구성한 기사입니다. 투자 권유가 아닙니다."
            />
          )}
        </div>
      </article>
    </div>
  );
}
