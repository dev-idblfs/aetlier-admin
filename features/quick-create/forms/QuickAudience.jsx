'use client';

import { useState } from 'react';
import { Button } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import AudienceEditor from '@/components/whatsapp/AudienceEditor';
import AudienceMembers from '@/components/whatsapp/AudienceMembers';

/** A hand-picked list is empty when saved, so its contacts are added before returning. */
export default function QuickAudience({ options, onDone, onClose }) {
    const [list, setList] = useState(null);
    const close = () => (list ? onDone(list) : onClose());
    return (
        <FormModal isOpen onOpenChange={(open) => !open && close()} title={list ? `Add contacts to ${list.name}` : 'New audience'} size="4xl" showFooter={false}>
            {list ? (
                <div className="space-y-3">
                    <AudienceMembers audience={list} canManage />
                    <div className="flex justify-end">
                        <Button color="primary" onPress={() => onDone(list)}>Done, use this audience</Button>
                    </div>
                </div>
            ) : (
                <AudienceEditor
                    initialKind={options.kind}
                    onClose={onClose}
                    onSaved={(saved) => (saved.kind === 'static' ? setList(saved) : onDone(saved))}
                />
            )}
        </FormModal>
    );
}
