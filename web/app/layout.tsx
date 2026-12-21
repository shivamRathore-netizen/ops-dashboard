import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Service health — morning check',
  description: 'Usage, errors, latency and spend for our services.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Light by default; dark only if the user picked it.
  const theme = (await cookies()).get('theme')?.value === 'dark' ? 'dark' : 'light';
  return (
    <html lang="en" data-theme={theme}>
      <body>{children}</body>
    </html>
  );
}
