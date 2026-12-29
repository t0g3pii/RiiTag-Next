import { PUBLIC_PAGES, absoluteUrl, sendText } from '@/lib/seo';

export function getServerSideProps({ res }) {
  const urls = PUBLIC_PAGES.map(
    (page) => `  <url><loc>${absoluteUrl(page)}</loc></url>`
  ).join('\n');

  return sendText(
    res,
    'application/xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`
  );
}

export default function Sitemap() {
  return null;
}
