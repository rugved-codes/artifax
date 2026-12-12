import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ARTIFEX — See beyond the physical',
  description: 'An augmented art experience for public spaces.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
