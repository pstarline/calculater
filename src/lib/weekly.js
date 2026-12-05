// 주휴수당 계산 로직 (브라우저·테스트 공용, 순수 함수)
//
// 기준 (확인일 2026-12-05)
// - 최저임금: 2027년 시간급 10,700원, 2026년 10,320원 (고용노동부 2026-08-05 보도자료)
//   https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=19744
//   2027-01-01부터 적용 (정책브리핑 https://www.korea.kr/news/policyNewsView.do?newsId=148969730)
// - 지급 조건: 4주 평균 1주 소정근로시간 15시간 이상 + 그 주 소정근로일 개근 (근로기준법 제55조제1항,
//   제18조제3항). 5인 미만 사업장도 적용. 실제 근무시간이 아니라 계약한 소정근로시간 기준.
//   https://www.moel.go.kr/minwon/fastcounsel/fastcounselView.do?inetDcssMngId=202207201029410171000
//   https://1350.moel.go.kr/rtmview.do?id=1000059852
// - 1일 주휴시간 = 1주 소정근로시간 ÷ 40 × 8, 주휴수당 = 주휴시간 × 통상시급 (위 고용노동부 상담 예시)
// - 소정근로시간은 법정근로시간(1주 40시간) 이내에서 정하므로 40시간을 넘으면 40시간으로 본다 → 최대 8시간
//
// 미구현(안내만): 4주 평균 계산(주마다 시간이 다를 때), 월급제 근로자의 주휴 포함 여부

export const MIN_WAGE = /** @type {const} */ ({ 2026: 10_320, 2027: 10_700 });
const MAX_WAGE = 1e7;

/**
 * @param {{ weeklyHours: number, hourlyWage: number, perfectAttendance?: boolean }} p
 * @returns {{ hours: number, pay: number, monthly: number, eligible: boolean, reasons: string[], error?: undefined } | { error: string }}
 */
export function calcWeeklyPay(p) {
  const h = Number(p.weeklyHours), wage = Number(p.hourlyWage);
  if (!(h > 0) || h > 168) return { error: '1주 근무시간을 0~168시간 사이로 입력해 주세요.' };
  if (!(wage > 0) || wage > MAX_WAGE) return { error: '시급을 입력해 주세요.' };

  const reasons = [];
  if (h < 15) reasons.push('1주 소정근로시간이 15시간 미만이에요.');
  if (p.perfectAttendance === false) reasons.push('그 주 소정근로일을 개근하지 않았어요.');
  const eligible = reasons.length === 0;

  const hours = (Math.min(h, 40) / 40) * 8;
  // 6.4 × 10,700 같은 곱셈의 부동소수점 오차(68479.999…)로 1원 모자라지 않게 보정
  const pay = eligible ? Math.floor(hours * wage + 1e-6) : 0;
  return { hours, pay, monthly: Math.floor((pay * 365) / 7 / 12), eligible, reasons };
}
