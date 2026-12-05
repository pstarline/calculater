import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcWeeklyPay, MIN_WAGE } from '../src/lib/weekly.js';

const base = { hourlyWage: 10_700, perfectAttendance: true };

test('최저임금 공식값: 2026년 10,320원, 2027년 10,700원', () => {
  assert.equal(MIN_WAGE[2026], 10_320);
  assert.equal(MIN_WAGE[2027], 10_700);
});

test('주 40시간: 8시간분 = 85,600원 (2027 최저임금)', () => {
  const r = calcWeeklyPay({ ...base, weeklyHours: 40 });
  assert.equal(r.hours, 8);
  assert.equal(r.pay, 85_600);
});

test('주 32시간: 32 ÷ 40 × 8 = 6.4시간 (고용노동부 상담 예시)', () => {
  const r = calcWeeklyPay({ ...base, weeklyHours: 32 });
  assert.equal(r.hours, 6.4);
  assert.equal(r.pay, 68_480);
});

test('주 15시간: 대상, 3시간분', () => {
  const r = calcWeeklyPay({ ...base, weeklyHours: 15 });
  assert.equal(r.eligible, true);
  assert.equal(r.pay, 32_100);
});

test('주 15시간 미만: 대상 아님, 0원', () => {
  const r = calcWeeklyPay({ ...base, weeklyHours: 14.5 });
  assert.equal(r.eligible, false);
  assert.equal(r.pay, 0);
});

test('주 40시간 초과: 소정근로시간은 법정 40시간 이내라 8시간으로 상한', () => {
  assert.equal(calcWeeklyPay({ ...base, weeklyHours: 52 }).hours, 8);
});

test('개근하지 않은 주: 0원', () => {
  const r = calcWeeklyPay({ ...base, weeklyHours: 40, perfectAttendance: false });
  assert.equal(r.eligible, false);
  assert.equal(r.pay, 0);
});

test('한 달 환산: 주휴수당 × 365 ÷ 7 ÷ 12 (원 미만 버림)', () => {
  assert.equal(calcWeeklyPay({ ...base, weeklyHours: 40 }).monthly, Math.floor((85_600 * 365) / 7 / 12));
});

test('잘못된 입력은 오류', () => {
  assert.ok(calcWeeklyPay({ ...base, weeklyHours: 0 }).error);
  assert.ok(calcWeeklyPay({ ...base, weeklyHours: 169 }).error);
  assert.ok(calcWeeklyPay({ ...base, weeklyHours: NaN }).error);
  assert.ok(calcWeeklyPay({ ...base, hourlyWage: 0 }).error);
  assert.ok(calcWeeklyPay({ ...base, hourlyWage: 2e7 }).error);
});
