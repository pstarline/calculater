import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcLoan, calcPrepaymentFee } from '../src/lib/loan.js';

/** 성공 결과만 꺼낸다 (오류면 테스트 실패) */
function ok(r) {
  assert.ok(!('error' in r && r.error), `예상치 못한 오류: ${r.error}`);
  return r;
}
const sum = (arr, k) => arr.reduce((s, x) => s + x[k], 0);

test('원리금균등: 1억, 연 4.5%, 30년 → 월 506,685원 (널리 쓰이는 기준값)', () => {
  const r = ok(calcLoan({ principal: 100_000_000, annualRate: 4.5, months: 360, method: 'equal-payment' }));
  assert.equal(r.schedule.length, 360);
  assert.equal(r.firstPayment, 506_685);
});

test('원금균등: 1,200만, 연 6%, 12개월 → 총이자 390,000원 (손계산 값)', () => {
  // 매달 원금 100만, k회차 이자 = (13-k) × 100만 × 0.5% → 합계 5,000 × 78
  const r = ok(calcLoan({ principal: 12_000_000, annualRate: 6, months: 12, method: 'equal-principal' }));
  assert.equal(r.schedule[0].principal, 1_000_000);
  assert.equal(r.schedule[0].interest, 60_000);
  assert.equal(r.schedule[11].interest, 5_000);
  assert.equal(r.totalInterest, 390_000);
});

test('만기일시: 매달 이자만, 마지막 달에 원금', () => {
  const r = ok(calcLoan({ principal: 12_000_000, annualRate: 6, months: 12, method: 'bullet' }));
  assert.equal(r.schedule[0].payment, 60_000);
  assert.equal(r.schedule[0].principal, 0);
  assert.equal(r.schedule[11].payment, 12_060_000);
  assert.equal(r.totalInterest, 720_000);
});

test('금리 0%: 원금을 나눠 갚기만 함', () => {
  const r = ok(calcLoan({ principal: 1_200_000, annualRate: 0, months: 12, method: 'equal-payment' }));
  assert.equal(r.firstPayment, 100_000);
  assert.equal(r.totalInterest, 0);
});

test('총이자 크기: 원금균등 < 원리금균등 < 만기일시', () => {
  const base = { principal: 50_000_000, annualRate: 5, months: 60 };
  const ep = ok(calcLoan({ ...base, method: 'equal-principal' })).totalInterest;
  const eq = ok(calcLoan({ ...base, method: 'equal-payment' })).totalInterest;
  const bu = ok(calcLoan({ ...base, method: 'bullet' })).totalInterest;
  assert.ok(ep < eq && eq < bu, `${ep} < ${eq} < ${bu}`);
});

test('모든 방식: 마지막 잔액 0, 원금 합계 = 대출금, 상환액 = 원금 + 이자 (끝수 있는 금액)', () => {
  for (const method of ['equal-payment', 'equal-principal', 'bullet']) {
    const r = ok(calcLoan({ principal: 10_000_007, annualRate: 3.7, months: 37, graceMonths: method === 'bullet' ? 0 : 5, method }));
    assert.equal(r.schedule.at(-1).balance, 0, method);
    assert.equal(sum(r.schedule, 'principal'), 10_000_007, method);
    for (const row of r.schedule) assert.equal(row.payment, row.principal + row.interest, method);
    assert.equal(r.totalPayment, 10_000_007 + r.totalInterest, method);
  }
});

test('거치기간: 거치 동안은 이자만 내고 잔액 그대로, 이후 남은 기간에 나눠 갚음', () => {
  const r = ok(calcLoan({ principal: 12_000_000, annualRate: 6, months: 24, graceMonths: 12, method: 'equal-principal' }));
  for (let i = 0; i < 12; i++) {
    assert.equal(r.schedule[i].principal, 0);
    assert.equal(r.schedule[i].interest, 60_000);
    assert.equal(r.schedule[i].balance, 12_000_000);
  }
  assert.equal(r.schedule[12].principal, 1_000_000);
});

test('잘못된 입력은 오류', () => {
  const base = { principal: 1_000_000, annualRate: 5, months: 12, method: 'equal-payment' };
  assert.ok(calcLoan({ ...base, principal: 0 }).error);
  assert.ok(calcLoan({ ...base, principal: 2e12 }).error);
  assert.ok(calcLoan({ ...base, months: 0 }).error);
  assert.ok(calcLoan({ ...base, months: 12.5 }).error);
  assert.ok(calcLoan({ ...base, months: 601 }).error);
  assert.ok(calcLoan({ ...base, annualRate: -1 }).error);
  assert.ok(calcLoan({ ...base, annualRate: 101 }).error);
  assert.ok(calcLoan({ ...base, graceMonths: 12 }).error);
  assert.ok(calcLoan({ ...base, method: 'unknown' }).error);
});

test('중도상환수수료: 30년 대출 1년 경과 → 3년 기준 잔존 24개월', () => {
  // 1억 × 1.2% × 24/36 = 800,000
  const r = ok(calcPrepaymentFee({ amount: 100_000_000, feeRate: 1.2, loanMonths: 360, elapsedMonths: 12 }));
  assert.equal(r.baseMonths, 36);
  assert.equal(r.remainingMonths, 24);
  assert.equal(r.fee, 800_000);
});

test('중도상환수수료: 3년 미만 대출은 대출기간 기준', () => {
  // 1억 × 1.2% × 18/24 = 900,000
  const r = ok(calcPrepaymentFee({ amount: 100_000_000, feeRate: 1.2, loanMonths: 24, elapsedMonths: 6 }));
  assert.equal(r.fee, 900_000);
});

test('중도상환수수료: 3년 지나면 0원', () => {
  assert.equal(ok(calcPrepaymentFee({ amount: 1e8, feeRate: 1.2, loanMonths: 360, elapsedMonths: 36 })).fee, 0);
  assert.equal(ok(calcPrepaymentFee({ amount: 1e8, feeRate: 1.2, loanMonths: 360, elapsedMonths: 100 })).fee, 0);
});

test('중도상환수수료: 잘못된 입력은 오류', () => {
  const base = { amount: 1e8, feeRate: 1.2, loanMonths: 360, elapsedMonths: 12 };
  assert.ok(calcPrepaymentFee({ ...base, amount: 0 }).error);
  assert.ok(calcPrepaymentFee({ ...base, feeRate: -0.1 }).error);
  assert.ok(calcPrepaymentFee({ ...base, feeRate: 11 }).error);
  assert.ok(calcPrepaymentFee({ ...base, loanMonths: 0 }).error);
  assert.ok(calcPrepaymentFee({ ...base, elapsedMonths: -1 }).error);
});

test('원리금균등: 고금리·장기·소액이어도 마지막 달에 원금이 몰리지 않음 (반올림 누적 방지)', () => {
  // 예전 버그: 100만, 연 20%, 50년 → 매달 원금 0원, 마지막 달 1,016,667원
  for (const [principal, annualRate] of [[1_000_000, 20], [10_000_000, 15], [10_000, 30]]) {
    const r = ok(calcLoan({ principal, annualRate, months: 600, method: 'equal-payment' }));
    const first = r.schedule[0].payment, last = r.schedule.at(-1).payment;
    assert.ok(Math.abs(last - first) <= 2, `${principal}/${annualRate}%: 첫 달 ${first}, 마지막 달 ${last}`);
    assert.equal(sum(r.schedule, 'principal'), principal);
    for (const row of r.schedule) assert.ok(row.interest >= 0 && row.principal >= 0, `${row.n}회차 음수`);
  }
});

test('원리금균등: 마지막 달 전까지 매달 상환액이 같음', () => {
  const r = ok(calcLoan({ principal: 300_000_000, annualRate: 4.5, months: 480, method: 'equal-payment' }));
  const pays = new Set(r.schedule.slice(0, -1).map((x) => x.payment));
  assert.equal(pays.size, 1);
});
