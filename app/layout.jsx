import { Bricolage_Grotesque, Inter, JetBrains_Mono } from 'next/font/google';
import Header from '../src/components/site/Header.jsx';
import Footer from '../src/components/site/Footer.jsx';
import Cursor from '../src/components/site/Cursor.jsx';
import '../src/styles.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], axes: ['opsz', 'wdth'], variable: '--font-display', display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

const description = 'Zura Hack runs in-person and online hackathons for devs, designers and founders. Build real products, meet real builders and win real prizes.';

export const metadata = {
  metadataBase: new URL('https://www.zura.com.ng'),
  title: { default: 'Zura Hack | Hackathons for builders', template: '%s | Zura Hack' },
  description,
  icons: { icon: '/favicon.png' },
  openGraph: { title: 'Zura Hack', description, type: 'website', siteName: 'Zura Hack' },
  twitter: { card: 'summary_large_image', site: '@zura_hack', title: 'Zura Hack', description },
};

export const viewport = { themeColor: '#080808' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Header />
        {children}
        <Footer />
        <Cursor />
      </body>
    </html>
  );
}
