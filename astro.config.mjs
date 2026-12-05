// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 도메인을 사면 SITE_URL 환경변수(또는 아래 기본값)를 바꾸면 됩니다.
export default defineConfig({
  site: process.env.SITE_URL || 'https://calculater.psh0069a.workers.dev',
  trailingSlash: 'always',
  integrations: [sitemap()],
  build: { inlineStylesheets: 'always' },
  // 페이지 스크립트가 작으므로 HTML에 넣어 요청 수를 줄인다 (첫 로딩 속도)
  vite: { build: { assetsInlineLimit: 16384 } },
});
