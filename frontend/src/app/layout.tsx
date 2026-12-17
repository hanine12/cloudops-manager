import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import './theme.css';
import { Providers } from '@/components/providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CloudOps Manager',
  description: 'Manage projects, servers, applications and alerts.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The "dark" class switches shadcn to its dark variables (overridden in theme.css).
  return (
    <html lang="en" className={`dark ${inter.variable}`}>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}