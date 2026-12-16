import { Html, Head, Main, NextScript, DocumentProps } from 'next/document';
import { THEME_INIT_SCRIPT } from '@/lib/theme';

export default function Document(props: DocumentProps) {
  // Fallback to 'en'
  const currentLocale = props.locale || 'en';

  return (
    <Html lang={currentLocale} data-theme="dark" suppressHydrationWarning>
      <Head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
