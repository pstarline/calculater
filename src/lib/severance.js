// 퇴직금 계산 로직 (브라우저·테스트 공용, 순수 함수)
//
// 법적 근거 (확인일 2026-12-05)
// - 근로자퇴직급여 보장법 제8조제1항: 계속근로기간 1년에 대하여 30일분 이상의 평균임금
//   (현행: 법률 제21475호, 2026-09-18 시행 — 국가법령정보센터 법령 헤더 기준)
// - 같은 법 제4조제1항 단서: 계속근로기간 1년 미만, 4주 평균 1주 소정근로시간 15시간 미만 근로자는 제외
// - 근로기준법 제2조제1항제6호·제2항: 평균임금 = 산정사유 발생일 이전 3개월 임금총액 ÷ 그 기간 총일수,
//   평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 함 (현행: 법률 제21533호, 2026-10-08 시행)
// - 고용노동부 FAQ: 퇴직금 = 평균임금 × 30일 × 계속근로일수 / 365
//   https://www.moel.go.kr/faq/faqView.do?seqRepeat=89
// - 고용노동부 퇴직금 계산기 https://www.moel.go.kr/retirementpayCal.do
//   · "퇴직일자는 마지막으로 근무한 날의 1일 후 날짜를 기재"
//   · 예시: 상여금 가산액 = 연간 상여금 × 3/12, 연차수당 가산액 = 연차수당 × 3/12
//   · "1일 통상임금이 1일 평균임금보다 클 경우 1일 통상임금을 기준으로 퇴직금이 계산됩니다"
//
// 해석상 가정 (공식 자료에 명시 없음, 페이지에도 표시)
// - "1년 이상"은 달력 기준(민법 기간 계산)으로 판단: 입사일의 1년 뒤 같은 날 이후가 퇴직일이면 1년 이상.
//   2월 29일 입사자는 다음 해 3월 1일부터 1년 이상으로 본다.
// - 평균임금 산정기간 시작일은 퇴직일의 3개월 전 같은 날(그 달에 없으면 말일).
//
// 미구현(안내만): 미산입기간(육아휴직 등), 근무제외기간(개인휴직 등), 퇴직소득세

const DAY = 86400000;
/** 입력 1건당 상한 (1조 원). 이보다 크면 오류로 처리해 Infinity·정밀도 손실을 막는다. */
export const MAX_AMOUNT = 1e12;

/**
 * 'YYYY-MM-DD' → UTC 자정 Date. 형식·월·일이 맞지 않거나 1900년 이전이면 null.
 * @param {string} s
 * @returns {Date | null}
 */
export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const y = +m[1], mo = +m[2] - 1, day = +m[3];
  if (y < 1900) return null;
  const d = new Date(Date.UTC(y, mo, day));
  return d.getUTCFullYear() === y && d.getUTCMonth() === mo && d.getUTCDate() === day ? d : null;
}

/** @param {Date} d */
const iso = (d) => d.toISOString().slice(0, 10);

/** @param {Date} a @param {Date} b */
export function daysBetween(a, b) {
  return Math.round((b.getTime() - a.getTime()) / DAY);
}

/**
 * n개월 전후 같은 날 (그 달에 같은 날이 없으면 말일)
 * @param {Date} d @param {number} n
 */
export function addMonths(d, n) {
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last)));
}

/**
 * 입사일로부터 1년이 채워진 다음 날 (이 날 이후가 퇴직일이면 1년 이상).
 * 2/29 입사자는 Date.UTC 넘김으로 다음 해 3/1이 된다.
 * @param {Date} start
 */
export function oneYearAfter(start) {
  return new Date(Date.UTC(start.getUTCFullYear() + 1, start.getUTCMonth(), start.getUTCDate()));
}

/**
 * @typedef {object} SeveranceInput
 * @property {string} start   입사일 YYYY-MM-DD
 * @property {string} end     퇴직일 YYYY-MM-DD (마지막 근무일의 다음 날)
 * @property {number[]} [wages] 퇴직일 이전 3개월 동안 받은 세전 임금 (월별, 상여금 제외)
 * @property {number} [annualBonus]  퇴직 전 12개월 동안 받은 상여금 총액
 * @property {number} [annualLeavePay] 퇴직 전 12개월 동안 받은 연차수당
 * @property {number} [ordinaryDaily] - 1일 통상임금 (모르면 0)
 * @property {boolean} [under15h] - 4주 평균 주 15시간 미만 근무 여부
 *
 * @typedef {object} SeveranceResult
 * @property {undefined} [error]
 * @property {number} serviceDays  재직일수
 * @property {string} periodStart  평균임금 산정기간 첫날
 * @property {string} periodEnd    평균임금 산정기간 마지막 날 (= 마지막 근무일)
 * @property {number} periodDays
 * @property {number} wageSum
 * @property {number} bonusAdd
 * @property {number} leaveAdd
 * @property {number} wageTotal
 * @property {number} avgDaily
 * @property {number} baseDaily   실제 계산에 쓴 1일 임금 (평균임금 또는 통상임금)
 * @property {boolean} usedOrdinary
 * @property {number} severance   원 단위 미만 버림
 * @property {boolean} eligible
 * @property {string[]} reasons
 *
 * @typedef {{ error: string }} SeveranceError
 */

/**
 * @param {SeveranceInput} p
 * @returns {SeveranceResult | SeveranceError}
 */
export function calcSeverance(p) {
  const start = parseDate(p.start), end = parseDate(p.end);
  if (!start || !end) return { error: '입사일과 퇴직일을 올바르게 입력해 주세요.' };
  if (end <= start) return { error: '퇴직일은 입사일보다 뒤여야 해요.' };

  const amounts = [...(p.wages || []), p.annualBonus, p.annualLeavePay, p.ordinaryDaily];
  if (amounts.some((v) => Number(v) > MAX_AMOUNT || Number.isNaN(Number(v ?? 0)))) {
    return { error: '금액이 너무 크거나 숫자가 아니에요.' };
  }

  const serviceDays = daysBetween(start, end);
  const periodStartDate = addMonths(end, -3);
  const periodDays = daysBetween(periodStartDate, end);

  /** @param {unknown} v */
  const n = (v) => (Number(v) > 0 ? Number(v) : 0);
  const wageSum = (p.wages || []).reduce((s, w) => s + n(w), 0);
  const bonusAdd = (n(p.annualBonus) * 3) / 12;
  const leaveAdd = (n(p.annualLeavePay) * 3) / 12;
  const wageTotal = wageSum + bonusAdd + leaveAdd;

  const avgDaily = wageTotal / periodDays;
  const ordinaryDaily = n(p.ordinaryDaily);
  const usedOrdinary = ordinaryDaily > avgDaily;
  const baseDaily = usedOrdinary ? ordinaryDaily : avgDaily;

  const severance = Math.floor((baseDaily * 30 * serviceDays) / 365);

  const reasons = [];
  if (end < oneYearAfter(start)) reasons.push('계속근로기간이 1년 미만이에요.');
  if (p.under15h) reasons.push('4주 평균 주 소정근로시간이 15시간 미만이에요.');

  return {
    serviceDays,
    periodStart: iso(periodStartDate),
    periodEnd: iso(new Date(end.getTime() - DAY)),
    periodDays,
    wageSum,
    bonusAdd,
    leaveAdd,
    wageTotal,
    avgDaily,
    baseDaily,
    usedOrdinary,
    severance,
    eligible: reasons.length === 0,
    reasons,
  };
}
