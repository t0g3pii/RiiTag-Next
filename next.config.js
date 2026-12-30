/**
 * @type {import("next").NextConfig}
 * */
const nextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: String.raw`/:id(\d{1,})`,
        destination: '/user/:id',
        permanent: true,
      },
      {
        source: String.raw`/:id(\d{1,})/json`,
        destination: '/api/user/:id',
        permanent: true,
      },
      {
        source: String.raw`/user/:id(\d{1,})/json`,
        destination: '/api/user/:id',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/:id/tag.png',
        destination: '/api/riitag/:id*',
      },
      {
        source: '/:id/riitag.wad',
        destination: '/api/user/:id*/riitag.wad',
      },
      {
        source: '/:id/tag.max.png',
        destination: '/api/riitag/:id*?max=true',
      },
      {
        source: '/3ds',
        destination: '/api/update-tag/3ds',
      },
      {
        source: '/switch',
        destination: '/api/update-tag/switch',
      },
      {
        source: '/wii',
        destination: '/api/update-tag/wii',
      },
      {
        source: '/wiiu',
        destination: '/api/update-tag/wiiu',
      },
      {
        source: '/Wiinnertag.xml',
        destination: '/api/account/wiinnertag',
      },
    ];
  },
};

// The analyzer only works with `next build --webpack`
 
module.exports =
  process.env.WEBPACK_ANALYZE === 'true'
    ? require('@next/bundle-analyzer')({ enabled: true })(nextConfig)
    : nextConfig;
