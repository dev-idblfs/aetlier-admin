/**
 * Platform console: its own shell and sign-in, separate from the clinic admin.
 */

import PlatformShell from '@/components/platform/PlatformShell';

export default function PlatformLayout({ children }) {
    return <PlatformShell>{children}</PlatformShell>;
}
