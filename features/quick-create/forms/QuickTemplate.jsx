'use client';

import { FormModal } from '@/components/ui';
import TemplateBuilder from '@/components/whatsapp/TemplateBuilder';
import { useWorkspaceAction } from '@/components/whatsapp/shared';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';

export default function QuickTemplate({ onDone, onClose }) {
    const settings = useGetWhatsAppWorkspaceQuery({ resource: 'settings' });
    const [run, { isLoading }] = useWorkspaceAction();
    return (
        <FormModal isOpen onOpenChange={(open) => !open && onClose()} title="New template" size="5xl" showFooter={false}>
            <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Meta reviews every template. You can pick it here once it is approved.
            </p>
            <TemplateBuilder
                linkBase={settings.data?.effective_link_base_url}
                submitting={isLoading}
                onSubmit={async (payload) => {
                    const saved = await run({ resource: 'templates', body: payload }, 'Submitted to Meta for review', { quiet: true });
                    onDone(saved);
                }}
            />
        </FormModal>
    );
}
