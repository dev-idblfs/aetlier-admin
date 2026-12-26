'use client';

import CampaignFormModal from '@/features/campaigns/CampaignFormModal';

export default function QuickMarketingCampaign({ onDone, onClose }) {
    return <CampaignFormModal isOpen onOpenChange={(open) => !open && onClose()} onSaved={onDone} />;
}
