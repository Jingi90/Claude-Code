import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CardClip Studio",
  description: "Automatisierte Trading-Card-Kurzvideos",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        <div className="layout">
          <aside className="sidebar">
            <h1>🎴 CardClip Studio</h1>
            <nav>
              <a href="/">Übersicht</a>
              <a href="/ideas">Ideen-Backlog</a>
              <a href="/review">Review</a>
              <a href="/uploads">Uploads &amp; Kennzahlen</a>
              <a href="/channels">Kanäle</a>
            </nav>
          </aside>
          <main className="content">{children}</main>
        </div>
      </body>
    </html>
  );
}
