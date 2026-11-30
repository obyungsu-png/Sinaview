import { useEffect, useState } from 'react';
import { emptyRecords, type DLRecords } from '../supabase/functions/server/driver_license_records';

const STORE_KEY = 'dl-records';
const LEGACY_PROGRESS_PREFIX = 'dl-progress-';
const LEGACY_KEYS = ['dl-wrong', 'dl-favorites', 'dl-mock-results'];

function readJSON<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 공간을 쓸 수 없는 환경(사생활 보호 모드 등)에서는 이번 화면에서만 기억함
  }
}

function removeKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // 무시
  }
}

let cache: DLRecords | null = null;
let version = 0;
const listeners = new Set<() => void>();

function persist() {
  writeJSON(STORE_KEY, cache);
}

function saveLocal() {
  persist();
  version++;
  listeners.forEach((listener) => listener());
}

// 예전 방식(항목별 localStorage 키)으로 저장된 기록을 한 곳으로 옮긴다
function migrateLegacy(): DLRecords {
  const now = Date.now();
  const out = emptyRecords();
  for (const [id, s] of Object.entries(readJSON<Record<string, unknown>>('dl-wrong', {}))) {
    if (typeof s === 'number') out.wrong[id] = { s, t: now };
  }
  const favorites = readJSON<unknown>('dl-favorites', null);
  if (Array.isArray(favorites) && favorites.length) out.favorites = { v: favorites, t: now };
  for (const [key, v] of Object.entries(readJSON<Record<string, unknown>>('dl-mock-results', {}))) {
    out.mock[key] = { v, t: now };
  }
  const progressKeys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(LEGACY_PROGRESS_PREFIX)) progressKeys.push(key);
    }
  } catch {
    // 무시
  }
  for (const key of progressKeys) {
    const v = readJSON<unknown>(key, null);
    if (v) out.progress[key.slice(LEGACY_PROGRESS_PREFIX.length)] = { v, t: now };
  }
  cache = out;
  persist();
  if (readJSON(STORE_KEY, null)) [...LEGACY_KEYS, ...progressKeys].forEach(removeKey);
  return out;
}

function records(): DLRecords {
  if (!cache) {
    const saved = readJSON<DLRecords | null>(STORE_KEY, null);
    cache = saved ? { ...emptyRecords(), ...saved } : migrateLegacy();
  }
  return cache;
}

/** 지금 틀린 상태인 문제: 문제 id → 마지막으로 고른 답 */
export function getWrongMap(): Record<number, number> {
  const out: Record<number, number> = {};
  for (const [id, item] of Object.entries(records().wrong)) if (!item.ok) out[Number(id)] = item.s;
  return out;
}

/** 푼 결과 기록: 틀리면 틀린 문제에 넣고, 예전에 틀렸던 문제를 맞히면 뺀다 */
export function recordAnswers(results: { id: number; selected: number; correct: boolean }[]) {
  const wrong = records().wrong;
  const now = Date.now();
  let changed = false;
  for (const { id, selected, correct } of results) {
    const key = String(id);
    const prev = wrong[key];
    if (correct) {
      if (!prev || prev.ok) continue;
      wrong[key] = { s: prev.s, t: now, ok: 1 };
    } else {
      wrong[key] = { s: selected, t: now };
    }
    changed = true;
  }
  if (changed) saveLocal();
}

export function getProgress<T>(id: string): T | null {
  return (records().progress[id]?.v as T) ?? null;
}

export function setProgress(id: string, value: unknown) {
  const map = records().progress;
  if (map[id] && JSON.stringify(map[id].v) === JSON.stringify(value)) return;
  map[id] = { v: value, t: Date.now() };
  saveLocal();
}

export function getFavorites(): number[] {
  return records().favorites?.v ?? [];
}

export function setFavorites(ids: number[]) {
  records().favorites = { v: ids, t: Date.now() };
  saveLocal();
}

export function getMockResults<T>(): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [key, item] of Object.entries(records().mock)) out[key] = item.v as T;
  return out;
}

export function setMockResult(key: string, value: unknown) {
  records().mock[key] = { v: value, t: Date.now() };
  saveLocal();
}

export function useDriverLicenseRecords() {
  const [, rerender] = useState(0);
  useEffect(() => {
    const listener = () => rerender((n) => n + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return { version };
}
