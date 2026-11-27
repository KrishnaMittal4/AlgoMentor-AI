import './globals.css';
import type { Metadata } from 'next';
import { SidebarNav } from '../components/SidebarNav';

export const metadata: Metadata = {
  title: 'AlgoMentor AI',
  description: 'Visual, Interactive, Voice-Guided & Adaptive DSA Learning Platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div className="app-shell">
          <SidebarNav />
          <main className="main-content bg-grid">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
