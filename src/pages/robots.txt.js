import { absoluteUrl, sendText } from '@/lib/seo';

export function getServerSideProps({ res }) {
  return sendText(
    res,
    'text/plain',
    `User-agent: *
Disallow: /api/auth/
Disallow: /api/account/
Disallow: /api/admin/

Sitemap: ${absoluteUrl('/sitemap.xml')}
`
  );
}

export default function Robots() {
  return null;
}
