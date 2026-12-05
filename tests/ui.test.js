import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMoney } from '../src/lib/ui.ts';

test('parseMoney: 쉼표·원 글자 제거, 소수점 이하 버림 (붙여넣기 10배 버그 방지)', () => {
  assert.equal(parseMoney('3,000,000원'), 3_000_000);
  assert.equal(parseMoney('1500000.5'), 1_500_000);
  assert.equal(parseMoney('1,500,000.99'), 1_500_000);
  assert.equal(parseMoney(''), 0);
  assert.equal(parseMoney('abc'), 0);
  assert.equal(parseMoney('12345678901234567'), 1_234_567_890_123); // 앞 13자리만
});
