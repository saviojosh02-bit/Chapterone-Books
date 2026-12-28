import type { Metadata } from 'next';
import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/600.css';
import '@fontsource/open-sans/700.css';
import '@fontsource/open-sans/800.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import './globals.css';
import { ThemeFab } from '@/components/ThemeToggle';

export const metadata: Metadata = {
  title: 'Chapterone Books',
  description: 'Private finance workspace for Chapterone Academy',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('theme')==='dark')document.documentElement.setAttribute('data-theme','dark')}catch(e){}" }} /></head>
      <body>{children}<ThemeFab /></body>
    </html>
  );
}
