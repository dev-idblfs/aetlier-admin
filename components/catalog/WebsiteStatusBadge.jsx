'use client';

import { Chip } from '@/lib/heroui';
import { describeWebsiteStatus } from '@/constants/websiteStatus';

/** Shows where a service stands on the website, with what it still needs. */
export default function WebsiteStatusBadge({ row, size = 'sm' }) {
  const { label, color, hint } = describeWebsiteStatus(row);
  return (
    <span title={hint} className="inline-flex">
      <Chip size={size} variant="flat" color={color}>
        {label}
      </Chip>
    </span>
  );
}
