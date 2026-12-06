const SITE = 'https://www.zura.com.ng';

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/judge', '/dashboard', '/profile', '/auth'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
