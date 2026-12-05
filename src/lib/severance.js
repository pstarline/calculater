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
// - 미구현(안내만): 미산입기간(육아휴직 등), 근무제외기간(개인휴직 등), 퇴직소득세

const DAY = 86400000;

/** 'YYYY-MM-DD' → UTC 자정 기준 Date (시간대 영향 제거) */
export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCDate() === +m[3] ? d : null;
}

export function daysBetween(a, b) {
  return Math.round((b - a) / DAY);
}

/** n개월 전후 같은 날 (그 달에 같은 날이 없으면 말일) */
export function addMonths(d, n) {
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last)));
}

/**
 * @param {object} p
 * @param {string} p.start   입사일 YYYY-MM-DD
 * @param {string} p.end     퇴직일 YYYY-MM-DD (마지막 근무일의 다음 날)
 * @param {number[]} p.wages 퇴직일 이전 3개월 동안 받은 세전 임금 (월별, 상여금 제외)
 * @param {number} [p.annualBonus]  퇴직 전 12개월 동안 받은 상여금 총액
 * @param {number} [p.annualLeavePay] 퇴직 전 12개월 동안 받은 연차수당
 * @param {number} [p.ordinaryDaily] 1일 통상임금 (모르면 0)
 * @param {boolean} [p.under15h] 4주 평균 주 15시간 미만 근무 여부
 */
export function calcSeverance(p) {
  const start = parseDate(p.start), end = parseDate(p.end);
  if (!start || !end) return { error: '입사일과 퇴직일을 입력해 주세요.' };
  if (end <= start) return { error: '퇴직일은 입사일보다 뒤여야 해요.' };

  const serviceDays = daysBetween(start, end);
  const periodStart = addMonths(end, -3);
  const periodDays = daysBetween(periodStart, end);

  const n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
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
  if (end < addMonths(start, 12)) reasons.push('계속근로기간이 1년 미만이에요.');
  if (p.under15h) reasons.push('4주 평균 주 소정근로시간이 15시간 미만이에요.');

  return {
    serviceDays,
    periodStart: periodStart.toISOString().slice(0, 10),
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
