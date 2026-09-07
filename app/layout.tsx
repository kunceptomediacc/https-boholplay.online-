import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://boholplay.online'),
  title: 'BoholPlay | Pickleball court reservations in Bohol',
  description: 'Find and request pickleball court schedules in Tagbilaran City and nearby Bohol areas.',
  icons: { icon: [{ url: '/favicon.png', type: 'image/png', sizes: '512x512' }], apple: '/favicon.png' },
  openGraph: { title: 'BoholPlay', description: 'Pickleball court reservations in Bohol', images: ['/og.png'] },
  twitter: { card: 'summary_large_image', title: 'BoholPlay', description: 'Pickleball court reservations in Bohol', images: ['/og.png'] },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
