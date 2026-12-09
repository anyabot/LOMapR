import { Html, Head, Main, NextScript } from 'next/document';
import { settingsInitScript, sidebarInitScript } from '@altterisk/game-hub';

export default function Document() {
  return (
    // baked into the static HTML so the FIRST paint is dark: no light flash on F5
    <Html lang="en" data-theme="dark" data-game="lo" style={{ colorScheme: 'dark' }}>
      <Head>
        <link rel="icon" type="image/png" href="/images/icons/Ev_Consumable_BADKSticker.png" />
        <script dangerouslySetInnerHTML={{ __html: sidebarInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: settingsInitScript }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
