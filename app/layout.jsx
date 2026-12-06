import { Bricolage_Grotesque, Inter, JetBrains_Mono } from 'next/font/google';
import Header from '../src/components/site/Header.jsx';
import Footer from '../src/components/site/Footer.jsx';
import Cursor from '../src/components/site/Cursor.jsx';
import { JsonLd, organization, website } from '../lib/seo.jsx';
import '../src/styles.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], axes: ['opsz', 'wdth'], variable: '--font-display', display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

const description = 'Zura Hack runs online and in-person hackathons in Nigeria for developers, designers and founders. Build real products, meet real builders and win real prizes.';

export const metadata = {
  metadataBase: new URL('https://www.zura.com.ng'),
  title: { default: 'Zura Hack | Hackathons for builders in Nigeria', template: '%s | Zura Hack' },
  description,
  applicationName: 'Zura Hack',
  keywords: ['hackathon', 'hackathon Nigeria', 'online hackathon', 'Lagos hackathon', 'developers', 'designers', 'founders', 'Zura Hack'],
  // Google Search Console: set NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION in Vercel to the code Google gives you.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : undefined,
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/favicon.png', type: 'image/png', sizes: '512x512' }],
    apple: '/apple-touch-icon.png',
  },
  openGraph: { title: 'Zura Hack', description, type: 'website', siteName: 'Zura Hack' },
  twitter: { card: 'summary_large_image', site: '@zura_hack', title: 'Zura Hack', description },
};

export const viewport = { themeColor: '#080808' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <JsonLd data={organization} />
        <JsonLd data={website} />
        <a className="skip" href="#main">Skip to content</a>
        <Header />
        {children}
        <Footer />
        <Cursor />
      </body>
    </html>
  );
}
