# 생활계산기 (가칭)

퇴직금·대출이자·주휴수당 등 생활·재테크 계산기 모음 사이트. 정적 사이트(Astro)로 만들고 Cloudflare Pages에 무료로 배포합니다.

## 구조

```
src/lib/          계산 로직 (순수 함수, 출처 주석 포함)  ← 계산이 맞는지는 여기서 결정
src/pages/        페이지 (파일 하나 = URL 하나)
src/layouts/      공통 레이아웃 (SEO 메타태그, 헤더/푸터, 색상)
tests/            계산 로직 테스트
```

## 자주 쓰는 명령

```bash
npm install      # 처음 한 번
npm test         # 계산 로직 테스트
npm run typecheck  # 타입 검사 (astro check)
npm run test:coverage  # 테스트 커버리지
npm run build    # dist/ 폴더에 사이트 생성
npm run dev      # 내 컴퓨터에서 미리보기 (http://localhost:4321)
```

## Cloudflare Pages 연결 (한 번만, 휴대폰으로 10분)

연결해 두면 GitHub에 올릴 때마다 자동 배포되고, 브랜치마다 미리보기 URL이 생깁니다.

1. https://dash.cloudflare.com 가입 (무료)
2. 왼쪽 메뉴 **Workers & Pages** → **Create application**
3. 화면 아래쪽 **Get started**(Pages 쪽) → **Import an existing Git repository**
4. **GitHub** 선택 → 계정 연결 → `calculater` 저장소 선택 → **Begin setup**
5. 설정:
   - Project name: `calculater`
   - Production branch: `claude/zealous-edison-6hcsse` (지금 유일한 브랜치. 나중에 `main`을 만들면 Settings → Build → Branch control에서 변경)
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
6. **Save and Deploy** → 1~2분 뒤 `https://<프로젝트명>.pages.dev` 주소가 생김
7. 운영 브랜치가 아닌 브랜치에 올린 작업은 `https://<브랜치명>.<프로젝트명>.pages.dev` 미리보기로 자동 배포됨 (`/`는 `-`로 바뀜)

- Node 버전은 저장소의 `.node-version`(22.23.5)을 Cloudflare가 읽어 맞춤 (Astro 7은 22.23.4 이상 필요)
- 프로젝트명이 이미 쓰여 주소가 `calculater-xxx.pages.dev`처럼 바뀌면: Settings → Variables and Secrets에 `SITE_URL` = 실제 주소 추가 후 재배포 (canonical·사이트맵·robots.txt 주소가 여기서 정해짐)
- 참고: Cloudflare는 새 Git 연결 프로젝트에 Workers Builds를 권장하지만, Pages도 계속 동작하고 브랜치 미리보기 주소가 더 단순해서 지금은 Pages를 씀. Pages 지원 중단 공지는 2026-12-05 기준 확인되지 않음

## 로드맵

### 1단계: 첫 버전 (~2027-01-13, 평일 저녁 짧게)
- [x] 퇴직금 계산기 (공식 출처, 예시, FAQ 포함)
- [ ] Cloudflare Pages 연결 (위 절차, 사용자가 대시보드에서 진행)
- [x] 대출이자 계산기: 원리금균등·원금균등·만기일시 + 상환 스케줄표 + 중도상환수수료 ([TDD 기록](docs/tdd/loan-calculator.tdd.md))
- [ ] 주휴수당 계산기: 2027년 최저임금 공식 고시값 확인 후 작성, 주 15시간 미만 안내
- [ ] 개인정보처리방침·소개·문의 페이지 (애드센스 심사 기본 요건)

### 2단계: 검색 등록 (첫 버전 직후)
- [ ] 도메인 구매 → Cloudflare Pages에 연결
  - 예상 비용: .com 연 약 1만 5천 원 내외 (Cloudflare Registrar 원가 판매, 2026년 기준 연 약 10달러대 — 구매 직전 가격 재확인)
  - 시점: 계산기 3개 완성 직후. 검색엔진이 도메인을 일찍 알수록 유리하고, 애드센스는 플랫폼 하위 주소(`*.pages.dev`)보다 본인 소유 도메인이 안전
- [ ] 네이버 서치어드바이저: 사이트 등록 → 소유 확인 → `sitemap-index.xml` 제출
- [ ] 구글 서치콘솔: 도메인 등록 → 사이트맵 제출
- [ ] 네이버 블로그 ETF 글에서 계산기로 링크

### 3단계: 계산기 확장
- [ ] 연봉 실수령액 (4대보험 요율·간이세액표 2027년 공식값 확인 필요 — 가장 손이 많이 감)
- [ ] 복리·적금 이자 계산기 (이자소득세율 공식 확인)
- [ ] 퇴직소득세 계산 (퇴직금 결과 화면에 연결)
- [ ] 차별화: 미국 ETF 세후·원화 적립식 시뮬레이션 (시세 데이터 상업 이용 약관 확인 후, 과거 데이터 시뮬레이션 고지 필수)
- [ ] 세부 검색어 대응 섹션: "퇴직금 1년 미만", "중도상환수수료 계산", "주휴수당 15시간 미만" 등

### 4단계: 애드센스
- [ ] 신청 조건(구글 공식): 만 18세 이상, 본인이 소유·관리하는 사이트, 고유하고 유용한 콘텐츠, 정책 준수
- [ ] 실무 권장: 본인 도메인, 개인정보처리방침(쿠키·광고 고지), 계산기 5개 이상 + 각 페이지 설명·FAQ, 서치콘솔에서 검색 유입 확인 후 신청
- [ ] 승인 후: 광고는 결과 영역을 가리지 않게 배치

## 법령·수치 관리 원칙
- 세율·요율·최저임금 등은 공식 출처(고용노동부, 국세청, 국민연금공단, 국가법령정보센터)에서 확인하고, 코드 주석과 페이지에 출처·확인일을 남긴다.
- 확인하지 못한 값은 페이지에 미확인 또는 미구현으로 표시한다.
- 매년 1월 1일 전후로 최저임금·세율·요율 갱신 점검.
