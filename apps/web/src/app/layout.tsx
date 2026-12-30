import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { AppProviders } from '@/providers/app-providers';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans-app',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Taskmo — Focused Project Management',
  description: 'Minimal dark + lime green project and task management across web and Android.',
};

// Default to Minimal Dark identity unless the user explicitly selected light mode.
const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('taskflow-theme');
    if (t === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${plusJakarta.variable} dark`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body style={{ fontFamily: 'var(--font-sans-app), sans-serif' }} className="antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
