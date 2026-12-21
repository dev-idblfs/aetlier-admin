import { Inter } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';

// Force dynamic rendering globally - admin panel is fully client-side, no SSR/static optimization needed
export const dynamic = 'force-dynamic';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
    title: 'Aetlier Admin',
    description: 'Admin panel for Aetlier',
};

export const viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    // Android Chrome: resize the layout viewport when the keyboard opens so fixed
    // bars and modals stay above it. iOS ignores this; useKeyboardInset covers it.
    interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" className="light" data-theme="light">
            <head>
                {/* Enable View Transitions API for smoother page transitions */}
                <meta name="view-transition" content="same-origin" />
            </head>
            <body className={inter.className}>
                <Providers>
                    {children}
                </Providers>
            </body>
        </html>
    );
}
