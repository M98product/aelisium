import './app.css';

export const metadata = {
  title: 'Aelysium — Prompt in. Live link out.',
  description: 'Type a prompt, get a working page on a live link. Built for Elysium.',
  icons: { icon: '/assets/logo.svg' },
  openGraph: { title: 'Aelysium — Prompt in. Live link out.', description: 'The AI agent built on Elysium.', images: ['/assets/og.png'] },
  twitter: { card: 'summary_large_image', images: ['/assets/og.png'] },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0a0a0b' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
