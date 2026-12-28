import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './ui/dropdown-menu';
import { changeRegion } from '../utils/auth';
import { CITIES, sameCity } from '../utils/region';

// 머리말의 📍 지역 표시 — 누르면 사는 지역을 바꿀 수 있음 (이사했을 때)
// 바꾸면 홈 지역 소식·업소·부동산·병원 같은 화면이 바로 그 지역으로 바뀜
export function RegionPicker({ region, small = false }: { region: string; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');

  const pick = async (name: string) => {
    if (sameCity(name, region)) return setOpen(false);
    setSaving(name);
    setError('');
    try {
      await changeRegion(name);
      setOpen(false);
    } catch {
      setError('바꾸지 못했어요. 잠시 뒤 다시 해 주세요.');
    } finally {
      setSaving('');
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={(o) => { setOpen(o); setError(''); }}>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={`사는 지역: ${region} (눌러서 바꾸기)`}
          className={`flex items-center bg-gradient-to-r from-orange-50 to-red-50 border border-orange-200 hover:border-orange-300 transition-colors ${
            small ? 'gap-1 px-2 py-1 rounded-md' : 'gap-1.5 px-3 py-1.5 rounded-lg'
          }`}
        >
          <span className={`text-orange-600 ${small ? 'text-sm' : 'text-lg'}`}>📍</span>
          <span className={`font-semibold text-orange-700 ${small ? 'text-xs' : 'text-sm'}`}>{region}</span>
          <ChevronDown className={`text-orange-400 ${small ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[296px] p-3">
        <p className="text-[14px] font-bold text-gray-900">사는 지역 바꾸기</p>
        <p className="mt-0.5 text-[12px] leading-snug text-gray-500 break-keep">이사했으면 바꿔 주세요. 홈의 지역 소식·업소·부동산·병원이 그 지역으로 바뀌어요.</p>
        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          {CITIES.map((c) => {
            const on = sameCity(c.key, region);
            return (
              <button
                key={c.key}
                disabled={!!saving}
                onClick={() => pick(c.key)}
                className={`relative rounded-lg py-1.5 text-[13px] transition-colors disabled:opacity-60 ${
                  on ? 'bg-orange-500 font-bold text-white' : 'bg-gray-100 text-gray-700 hover:bg-orange-50 hover:text-orange-700'
                }`}
              >
                {saving === c.key ? '…' : c.key}
                {on && <Check className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-white text-orange-500 p-[1px] shadow" />}
              </button>
            );
          })}
        </div>
        {error && <p className="mt-2 text-[12px] text-red-500">{error}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
