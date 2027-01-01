import '@fontsource-variable/inter/opsz.css';
import '@fontsource-variable/mona-sans/wdth.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const title = 'iPhone 18 Pro Max | Konsept';
const description = 'iPhone 18 Pro Max için canlı liquid glass arayüzlü, kaydırdıkça ilerleyen 3D konsept site.';

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : 'http://localhost:3000'),
  title,
  description,
  openGraph: { title, description, type: 'website', locale: 'tr_TR' },
  twitter: { card: 'summary_large_image', title, description },
};

export const viewport: Viewport = { themeColor: '#000000', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" data-color="burgundy" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/model/iphone18promax.glb" as="fetch" crossOrigin="anonymous" />
        <link rel="preload" href="/wallpapers/burgundy.webp" as="image" />
      </head>
      <body>{children}</body>
    </html>
  );
}
