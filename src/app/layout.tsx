import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "WarmDuck 暖鸭 · 雅思口语爆改与专属闪卡",
  description:
    "免登录开练，支持中英夹杂输入，一键把你的雅思口语表达升级到 7.5+ 并沉淀专属记忆闪卡。",
};

const UMAMI_WEBSITE_ID = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim() || "";
const UMAMI_SRC =
  process.env.NEXT_PUBLIC_UMAMI_SRC?.trim() || "https://cloud.umami.is/script.js";
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID?.trim() || "";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        {CLARITY_ID && (
          <script
            id="ms-clarity"
            dangerouslySetInnerHTML={{
              __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${CLARITY_ID}");`,
            }}
          />
        )}
      </head>
      <body className="min-h-screen">
        {children}

        {UMAMI_WEBSITE_ID && (
          <Script
            src={UMAMI_SRC}
            data-website-id={UMAMI_WEBSITE_ID}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
