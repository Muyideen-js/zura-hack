const SITE = 'https://www.zura.com.ng';

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/dashboard', '/profile', '/admin', '/judge', '/auth', '/signin', '/discord', '/api'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
