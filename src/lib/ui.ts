// 계산기 페이지 공용 브라우저 유틸 (DOM 전용 — 계산 로직은 넣지 않는다)

/** id로 요소를 찾고, 없으면 바로 오류를 낸다 (조용한 null 방지). */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} 요소가 없습니다`);
  return el as T;
}

/** 금액 입력의 최대 자릿수 */
const MAX_DIGITS = 13;

/**
 * "3,000,000원" → 3000000. 소수점 이하는 버리고, 너무 긴 숫자는 앞 13자리만 쓴다.
 * 붙여넣은 "1500000.5"가 15000005로 10배 커지는 문제를 막는다.
 */
export function parseMoney(s: string): number {
  const intPart = (s || '').split('.')[0];
  const digits = intPart.replace(/\D/g, '').slice(0, MAX_DIGITS);
  return digits ? Number(digits) : 0;
}

export const fmtWon = (v: number) => Math.floor(v).toLocaleString('ko-KR');

/** 입력 중 천 단위 쉼표를 넣되, 커서 위치(앞쪽 숫자 개수 기준)는 유지한다. */
export function bindMoneyInput(el: HTMLInputElement): void {
  el.addEventListener('input', () => {
    const caret = el.selectionStart ?? el.value.length;
    const digitsBefore = el.value.slice(0, caret).replace(/\D/g, '').length;
    const n = parseMoney(el.value);
    el.value = n ? n.toLocaleString('ko-KR') : '';
    let pos = 0, seen = 0;
    while (pos < el.value.length && seen < digitsBefore) {
      if (/\d/.test(el.value[pos])) seen++;
      pos++;
    }
    if (document.activeElement === el) el.setSelectionRange(pos, pos);
  });
}

/** [라벨, 값] 목록으로 표의 tbody를 다시 그린다. textContent만 써서 XSS 안전. */
export function renderRows(tbody: HTMLElement, rows: [string, string][]): void {
  tbody.replaceChildren(
    ...rows.map(([k, v]) => {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.textContent = k;
      const td = document.createElement('td');
      td.textContent = v;
      tr.append(th, td);
      return tr;
    }),
  );
}

/** 휴대폰 하단 결과 바: 결과 카드가 화면에 보이면 숨기고, 안 보이면 표시. */
export function bindResultBar(bar: HTMLElement, target: HTMLElement): IntersectionObserver {
  const observer = new IntersectionObserver((entries) => {
    const last = entries[entries.length - 1];
    if (last) bar.hidden = last.isIntersecting;
  });
  observer.observe(target);
  return observer;
}

/** localStorage 안전 래퍼: 막혀 있거나(사파리 비공개 모드 등) 깨진 값이면 null. */
export const store = {
  load(key: string): Record<string, unknown> | null {
    let raw: string | null = null;
    try { raw = localStorage.getItem(key); } catch { return null; }
    if (!raw || raw.length > 5000) return null;
    try {
      const v: unknown = JSON.parse(raw);
      return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch { return null; }
  },
  save(key: string, data: Record<string, unknown>): void {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* 저장 불가 환경: 무시 */ }
  },
  clear(key: string): void {
    try { localStorage.removeItem(key); } catch { /* 무시 */ }
  },
};

/** 저장된 값 검증용 */
export const isDateStr = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const isMoneyStr = (v: unknown): v is string => typeof v === 'string' && /^[\d,]{0,20}$/.test(v);
