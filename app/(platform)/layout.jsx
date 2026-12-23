/**
 * Platform console shell: the admin shell plus the platform-host and operator gate.
 */

import { AdminLayout } from '@/components/layout';
import PlatformGate from '@/components/platform/PlatformGate';

export default function PlatformLayout({ children }) {
    return (
        <AdminLayout>
            <PlatformGate>{children}</PlatformGate>
        </AdminLayout>
    );
}
