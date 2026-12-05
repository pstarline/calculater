import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcSeverance, addMonths, parseDate } from '../src/lib/severance.js';

test('3년 근무, 월 300만 원', () => {
  // 입사 2023-12-01, 퇴직일 2026-12-01 → 1096일 (2024 윤년 포함)
  // 산정기간 2026-09-01 ~ 2026-11-30 → 91일
  const r = calcSeverance({ start: '2023-12-01', end: '2026-12-01', wages: [3e6, 3e6, 3e6] });
  assert.equal(r.serviceDays, 1096);
  assert.equal(r.periodDays, 91);
  assert.equal(r.severance, Math.floor(((9e6 / 91) * 30 * 1096) / 365));
  assert.equal(r.eligible, true);
});

test('상여금·연차수당 3/12 가산', () => {
  const r = calcSeverance({
    start: '2020-01-01', end: '2026-01-01', wages: [1e6, 1e6, 1e6],
    annualBonus: 1_200_000, annualLeavePay: 400_000,
  });
  assert.equal(r.bonusAdd, 300_000);
  assert.equal(r.leaveAdd, 100_000);
  assert.equal(r.wageTotal, 3_400_000);
});

test('통상임금이 더 크면 통상임금 사용', () => {
  const r = calcSeverance({ start: '2024-01-01', end: '2026-01-01', wages: [1, 1, 1], ordinaryDaily: 80_000 });
  assert.equal(r.usedOrdinary, true);
  assert.equal(r.baseDaily, 80_000);
});

test('1년 미만이면 대상 아님 (윤년 경계)', () => {
  assert.equal(calcSeverance({ start: '2024-01-01', end: '2024-12-31', wages: [1, 1, 1] }).eligible, false);
  assert.equal(calcSeverance({ start: '2024-01-01', end: '2025-01-01', wages: [1, 1, 1] }).eligible, true);
});

test('15시간 미만이면 대상 아님', () => {
  const r = calcSeverance({ start: '2020-01-01', end: '2026-01-01', wages: [1, 1, 1], under15h: true });
  assert.equal(r.eligible, false);
});

test('잘못된 입력', () => {
  assert.ok(calcSeverance({ start: '2026-01-01', end: '2025-01-01' }).error);
  assert.ok(calcSeverance({ start: '', end: '' }).error);
  assert.equal(parseDate('2026-02-30'), null);
});

test('말일 처리 (윤년 2월 포함)', () => {
  assert.equal(addMonths(parseDate('2026-05-31'), -3).toISOString().slice(0, 10), '2026-02-28');
  assert.equal(addMonths(parseDate('2024-05-31'), -3).toISOString().slice(0, 10), '2024-02-29');
});

test('잘못된 날짜는 null', () => {
  assert.equal(parseDate('2026-13-05'), null);
  assert.equal(parseDate('2026-00-05'), null);
  assert.equal(parseDate('0050-01-01'), null);
  assert.equal(parseDate('2026-12-5'), null);
});

test('같은 날 입사·퇴직은 오류', () => {
  assert.ok(calcSeverance({ start: '2026-01-01', end: '2026-01-01' }).error);
});

test('2/29 입사자는 다음 해 3/1부터 1년 이상', () => {
  assert.equal(calcSeverance({ start: '2024-02-29', end: '2025-02-28', wages: [1, 1, 1] }).eligible, false);
  assert.equal(calcSeverance({ start: '2024-02-29', end: '2025-03-01', wages: [1, 1, 1] }).eligible, true);
});

test('윤일을 낀 365일 근무는 1년 미만 (달력 기준)', () => {
  // 2023-03-01 ~ 2024-02-28 근무(퇴직일 02-29): 재직 365일이지만 달력상 하루 모자람
  const r = calcSeverance({ start: '2023-03-01', end: '2024-02-29', wages: [1, 1, 1] });
  assert.equal(r.serviceDays, 365);
  assert.equal(r.eligible, false);
});

test('너무 큰 금액은 오류', () => {
  assert.ok(calcSeverance({ start: '2020-01-01', end: '2026-01-01', wages: [1e13, 1, 1] }).error);
  assert.ok(calcSeverance({ start: '2020-01-01', end: '2026-01-01', wages: [Infinity, 1, 1] }).error);
});

test('통상임금 = 평균임금이면 평균임금 사용', () => {
  const r = calcSeverance({ start: '2020-01-01', end: '2026-01-01', wages: [900_000, 900_000, 900_000], ordinaryDaily: 2_700_000 / 92 });
  assert.equal(r.usedOrdinary, false);
});

test('산정기간 마지막 날 = 마지막 근무일', () => {
  assert.equal(calcSeverance({ start: '2020-01-01', end: '2026-03-01', wages: [1, 1, 1] }).periodEnd, '2026-02-28');
});
