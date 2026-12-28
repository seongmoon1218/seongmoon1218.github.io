import type { Metadata, Viewport } from 'next';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import './globals.css';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:4173';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'AI 추천 모의고사 — 이번 주 AI 6곳이 가장 많이 추천한 브랜드는? | 출처: GenRank.com',
    template: '%s | AI 추천 모의고사',
  },
  description:
    '이번 주 GenRank.com 한국 지수로 매주 새로 출제되는 5문항 90초 AI 눈치 모의고사. OMR 답안지에 마킹하고 빨간 펜 채점·성적표·해설을 받아 보세요. 측정 주·출처: GenRank.com.',
  applicationName: 'AI 추천 모의고사',
  keywords: ['AI 추천 모의고사', 'GenRank', 'AI 눈치', '모의고사', 'OMR 답안지', 'AI 추천 순위'],
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: 'AI 추천 모의고사',
    title: 'AI 추천 모의고사 — 이번 주 AI 6곳이 가장 많이 추천한 브랜드는?',
    description: '5문항 · 90초 · 4지선다. OMR 답안지에 마킹하고 빨간 펜 채점 성적표를 받아 보세요. 출처: GenRank.com',
    images: [{ url: '/og/og-cover.png', width: 1200, height: 630, alt: 'AI 추천 모의고사 — 수험표와 OMR 답안지' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AI 추천 모의고사 — 이번 주 AI 6곳이 가장 많이 추천한 브랜드는?',
    description: '5문항 · 90초 · 4지선다. 출처: GenRank.com',
    images: ['/og/og-cover.png'],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#e7dfca',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SiteHeader />
        <main className="site-main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
