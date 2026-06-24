import "./globals.css";

export const metadata = {
  title: "US Stock Terminal — 미국 주식 실시간",
  description: "무료·무키 공개 API 기반 미국 주식 실시간 대시보드",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
