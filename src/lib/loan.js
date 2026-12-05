// 대출이자 · 중도상환수수료 계산 로직 (브라우저·테스트 공용, 순수 함수)
//
// 계산 기준 (확인일 2026-12-05)
// - 월 이자 = 남은 원금 × (연이율 ÷ 12). 은행은 실제 일수(일할)로 계산하는 경우가 많아
//   몇 원~몇십 원 차이가 날 수 있음 → 페이지에 명시.
// - 남은 원금은 소수점까지 계산하고 표시 값만 원 단위로 반올림, 원리금균등은 정확한 월 상환액으로 원금을 줄이고 표시만 반올림.
//   마지막 회차에서 끝수를 정리해 잔액을 정확히 0으로 맞춘다.
// - 원리금균등 월 상환액 = P × r × (1+r)^n ÷ ((1+r)^n − 1)  (r = 월 이율, n = 상환 개월 수)
// - 중도상환수수료 = 상환금액 × 수수료율 × 잔존기간 ÷ 대출기간,
//   대출기간이 3년을 넘으면 대출일로부터 3년째 되는 날을 만기로 간주 (우리은행 안내)
//   https://spot.wooribank.com/pot/Dream?withyou=POLON0018
// - 대출일로부터 3년이 지나면 중도상환수수료 부과 금지 (금융소비자보호법 제20조제1항제4호나목),
//   2025-01-13 이후 신규 계약은 실비용 범위 내 수수료율 (금융위원회)
//   https://www.fsc.go.kr/edu/news/83839
// - 수수료 계산은 월 단위 근사 (은행은 일 단위로 계산).

export const METHODS = /** @type {const} */ (['equal-payment', 'equal-principal', 'bullet']);
export const MAX_PRINCIPAL = 1e12;
export const MAX_MONTHS = 600;
export const FEE_FREE_MONTHS = 36;

/**
 * @typedef {'equal-payment' | 'equal-principal' | 'bullet'} Method
 * @typedef {object} LoanInput
 * @property {number} principal  - 대출금 (원)
 * @property {number} annualRate - 연이율 (%), 예: 4.5
 * @property {number} months     - 전체 대출 기간 (개월, 거치기간 포함)
 * @property {number} [graceMonths] - 거치기간 (개월). 이 기간에는 이자만 낸다
 * @property {string} method     - Method 중 하나
 *
 * @typedef {object} ScheduleRow
 * @property {number} n         - 회차
 * @property {number} payment   - 이번 달 낼 돈
 * @property {number} principal - 그중 원금
 * @property {number} interest  - 그중 이자
 * @property {number} balance   - 상환 후 남은 원금
 *
 * @typedef {object} LoanResult
 * @property {undefined} [error]
 * @property {ScheduleRow[]} schedule
 * @property {number} firstPayment  - 원금 상환이 시작되는 첫 회차의 상환액
 * @property {number} maxPayment
 * @property {number} totalInterest
 * @property {number} totalPayment
 *
 * @typedef {{ error: string }} CalcError
 */

const isInt = (/** @type {number} */ v) => Number.isInteger(v);

/**
 * @param {LoanInput} p
 * @returns {LoanResult | CalcError}
 */
export function calcLoan(p) {
  const principal = Number(p.principal);
  const rate = Number(p.annualRate);
  const months = Number(p.months);
  const grace = Number(p.graceMonths ?? 0);

  if (!(principal > 0) || principal > MAX_PRINCIPAL) return { error: '대출금을 1원 이상 1조 원 이하로 입력해 주세요.' };
  if (!isInt(months) || months < 1 || months > MAX_MONTHS) return { error: '대출 기간은 1개월부터 최대 50년(600개월)까지 입력할 수 있어요.' };
  if (!(rate >= 0) || rate > 100) return { error: '연 이자율은 0~100% 사이로 입력해 주세요.' };
  if (!isInt(grace) || grace < 0 || grace >= months) return { error: '거치기간은 대출 기간보다 짧아야 해요.' };
  if (!(/** @type {readonly string[]} */ (METHODS)).includes(p.method)) return { error: '상환 방식을 선택해 주세요.' };

  const r = rate / 100 / 12;
  const amortMonths = months - grace;
  /** @type {ScheduleRow[]} */
  const schedule = [];

  // 원 단위로 반올림하기 전 정확한 월 상환액. 반올림한 값으로 원금을 줄이면 0.5원 차이에도
  // 이자가 붙어 고금리·장기 대출에서 마지막 달에 원금이 크게 몰린다.
  const exactPayment =
    p.method !== 'equal-payment' ? 0
    : r === 0 ? principal / amortMonths
    : (principal * r * (1 + r) ** amortMonths) / ((1 + r) ** amortMonths - 1);
  const fixedPayment = Math.round(exactPayment);

  // 남은 원금은 소수점까지 그대로 들고 가고(exact), 표에 보일 값만 원 단위로 반올림한다(shown).
  let exact = principal;
  let shown = principal;
  for (let n = 1; n <= months; n++) {
    const interestExact = exact * r;
    let paid = 0;
    if (n === months) paid = exact; // 마지막 회차: 남은 원금 전부 (끝수 정리)
    else if (n > grace && p.method === 'equal-payment') paid = Math.max(0, exactPayment - interestExact);
    else if (n > grace && p.method === 'equal-principal') paid = principal / amortMonths;
    exact = Math.max(0, exact - paid);
    const balance = n === months ? 0 : Math.round(exact);
    const pay = shown - balance;
    // 원리금균등은 매달 같은 금액이 보이도록 이자를 상환액 − 원금으로 맞춘다 (반올림 차이 1원 이내)
    const interest = n > grace && n < months && p.method === 'equal-payment' ? fixedPayment - pay : Math.round(interestExact);
    shown = balance;
    schedule.push({ n, payment: pay + interest, principal: pay, interest, balance });
  }

  const totalInterest = schedule.reduce((s, x) => s + x.interest, 0);
  return {
    schedule,
    firstPayment: schedule[grace].payment,
    maxPayment: Math.max(...schedule.map((x) => x.payment)),
    totalInterest,
    totalPayment: principal + totalInterest,
  };
}

/**
 * @typedef {object} FeeInput
 * @property {number} amount        - 중도상환할 금액 (원)
 * @property {number} feeRate       - 중도상환수수료율 (%), 예: 1.2
 * @property {number} loanMonths    - 대출 기간 (개월)
 * @property {number} elapsedMonths - 대출일로부터 지난 기간 (개월)
 *
 * @typedef {object} FeeResult
 * @property {undefined} [error]
 * @property {number} fee
 * @property {number} baseMonths      - 수수료 계산의 기준 기간 (대출기간, 최대 36개월)
 * @property {number} remainingMonths - 기준 기간 중 남은 기간
 */

/**
 * @param {FeeInput} p
 * @returns {FeeResult | CalcError}
 */
export function calcPrepaymentFee(p) {
  const amount = Number(p.amount), feeRate = Number(p.feeRate);
  const loanMonths = Number(p.loanMonths), elapsed = Number(p.elapsedMonths);
  if (!(amount > 0) || amount > MAX_PRINCIPAL) return { error: '상환 금액을 입력해 주세요.' };
  if (!(feeRate >= 0) || feeRate > 10) return { error: '수수료율은 0~10% 사이로 입력해 주세요.' };
  if (!isInt(loanMonths) || loanMonths < 1 || loanMonths > MAX_MONTHS) return { error: '대출 기간을 확인해 주세요.' };
  if (!isInt(elapsed) || elapsed < 0) return { error: '경과 기간을 0개월 이상 정수로 입력해 주세요.' };

  const baseMonths = Math.min(loanMonths, FEE_FREE_MONTHS);
  const remainingMonths = Math.max(0, baseMonths - elapsed);
  // 나눗셈을 마지막에 해서 부동소수점 오차로 1원 모자라는 일을 줄인다
  const fee = Math.floor((amount * feeRate * remainingMonths) / (100 * baseMonths) + 1e-6);
  return { fee, baseMonths, remainingMonths };
}
