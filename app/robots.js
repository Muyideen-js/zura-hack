const SITE = 'https://www.zura.com.ng';

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/dashboard', '/profile'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
