import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Service health — morning check',
  description: 'Usage, errors, latency and spend for our services.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
