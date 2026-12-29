import { Head, Html, Main, NextScript } from 'next/document';
import { THEME_SCRIPT } from '@/lib/theme';

function Document() {
  return (
    <Html lang="en" data-bs-theme="dark" suppressHydrationWarning>
      <Head />
      <body>
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}

export default Document;
