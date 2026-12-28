import { useState } from 'react';
import { BOARD_CATEGORIES, BoardCategory, Post } from '../data/chinaLifePosts';
import { CITY_ROOMS } from '../config/communityLinks';
import { createPost } from '../utils/community';
import { LOCAL_TAGS } from '../utils/localNews';

interface WritePostFormProps {
  defaultCategory?: string;
  defaultCity?: string;
  onDone: (post: Post) => void;
  onCancel: () => void;
}

const field: React.CSSProperties = {
  width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '14px', outline: 'none',
};
const label: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#333', marginBottom: '6px' };

/** 게시판 글쓰기 - 분류(필수)·지역(선택)·제목·내용 */
export function WritePostForm({ defaultCategory, defaultCity, onDone, onCancel }: WritePostFormProps) {
  const [category, setCategory] = useState<BoardCategory | ''>(
    (BOARD_CATEGORIES as readonly string[]).includes(defaultCategory || '') ? defaultCategory as BoardCategory : ''
  );
  const [city, setCity] = useState(defaultCity && defaultCity !== '전체' ? defaultCity : '');
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState(''); // 지역 소식 말머리 (고르면 홈 '지역 소식'에 나옴)
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!category) return setError('분류를 선택해 주세요.');
    if (!title.trim()) return setError('제목을 입력해 주세요.');
    if (tag && !city) return setError('지역 소식으로 올리려면 지역을 골라 주세요.');
    if (!content.trim()) return setError('내용을 입력해 주세요.');
    setSaving(true);
    setError('');
    try {
      const post = await createPost({ title: (tag ? `[${tag}] ` : '') + title.trim(), content: content.trim(), category, city: city || undefined });
      onDone(post);
    } catch (e: any) {
      setError(e.message || '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      setSaving(false);
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: '19px', fontWeight: 600, marginBottom: '16px', paddingBottom: '12px', borderBottom: '2px solid #667eea' }}>글쓰기</h2>

      <div style={{ marginBottom: '14px' }}>
        <span style={label}>분류 <span style={{ color: '#e53e3e' }}>*</span></span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {BOARD_CATEGORIES.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              style={{
                padding: '6px 12px', borderRadius: '999px', fontSize: '13px', cursor: 'pointer',
                border: category === cat ? '1px solid #667eea' : '1px solid #ddd',
                background: category === cat ? '#667eea' : 'white',
                color: category === cat ? 'white' : '#555',
              }}
            >{cat}</button>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: '14px' }}>
        <label style={label} htmlFor="post-city">지역 (선택)</label>
        <select id="post-city" value={city} onChange={e => setCity(e.target.value)} style={{ ...field, background: 'white' }}>
          <option value="">지역 없음</option>
          {CITY_ROOMS.map(room => <option key={room.name} value={room.name}>{room.name}</option>)}
        </select>
      </div>

      {/* 지역 소식 말머리: 고르면 제목 앞에 [행사]처럼 붙고, 홈 '지역 소식'의 그 지역 맨 위에 나옴 */}
      <div style={{ marginBottom: '14px' }}>
        <span style={label}>홈 '지역 소식'에 올리기 (선택)</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {['', ...LOCAL_TAGS].map(t => (
            <button
              key={t || 'none'}
              type="button"
              onClick={() => setTag(t)}
              style={{
                padding: '5px 11px', borderRadius: '999px', fontSize: '13px', cursor: 'pointer',
                border: tag === t ? '1px solid #0d9488' : '1px solid #ddd',
                background: tag === t ? '#0d9488' : 'white',
                color: tag === t ? 'white' : '#555',
              }}
            >{t ? `[${t}]` : '안 올림'}</button>
          ))}
        </div>
        {tag && (
          <p style={{ marginTop: '6px', fontSize: '12px', color: city ? '#0f766e' : '#e53e3e' }}>
            {city ? `홈 '지역 소식'의 ${city} 맨 위에 나와요. 제목 앞에 [${tag}]가 붙어요.` : '위에서 지역을 골라 주세요.'}
          </p>
        )}
      </div>

      <div style={{ marginBottom: '14px' }}>
        <label style={label} htmlFor="post-title">제목</label>
        <input id="post-title" value={title} maxLength={tag ? 100 - tag.length - 3 : 100} onChange={e => setTitle(e.target.value)} placeholder="제목을 입력하세요" style={field} />
      </div>

      <div style={{ marginBottom: '14px' }}>
        <label style={label} htmlFor="post-content">내용</label>
        <textarea
          id="post-content"
          value={content}
          maxLength={5000}
          onChange={e => setContent(e.target.value)}
          placeholder="내용을 입력하세요"
          rows={12}
          style={{ ...field, resize: 'vertical', lineHeight: 1.6 }}
        />
        <div style={{ textAlign: 'right', fontSize: '11px', color: '#999' }}>{content.length}/5000</div>
      </div>

      {error && <p style={{ color: '#e53e3e', fontSize: '13px', marginBottom: '12px' }}>{error}</p>}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
        <button type="button" onClick={onCancel} disabled={saving}
          style={{ padding: '10px 20px', border: '1px solid #ddd', borderRadius: '6px', background: 'white', cursor: 'pointer', fontSize: '14px' }}>
          취소
        </button>
        <button type="button" onClick={submit} disabled={saving} className="btn-write-blue" style={{ opacity: saving ? 0.6 : 1 }}>
          {saving ? '등록 중…' : '등록'}
        </button>
      </div>
    </div>
  );
}
