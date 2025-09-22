import type { Metadata } from 'next';
import { JetBrains_Mono, Noto_Sans_Thai } from 'next/font/google';
import '@/styles/globals.css';
import TopNav from '@/components/shared/TopNav';

const sans = Noto_Sans_Thai({ subsets: ['thai'], display: 'swap', variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-mono' });

export const metadata: Metadata = {
  title: { default: 'OX Game', template: '%s | OX Game' },
  description: 'เล่น OX กับบอทหรือเพื่อนแบบเรียลไทม์',
  openGraph: { title: 'OX Game', type: 'website' },
  twitter: { card: 'summary_large_image' },
  metadataBase: new URL('http://localhost:3000'),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`} suppressHydrationWarning>
      <body className="min-h-screen app-bg">
        <TopNav />
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
