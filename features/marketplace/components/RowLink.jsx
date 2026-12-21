'use client';

import { EntityLink } from '@/components/ui';

/** EntityLink for table cells: stops the row-click handler from also firing. */
export default function RowLink({ href, children, className = '', ...rest }) {
  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-block max-w-full">
      <EntityLink href={href} className={className} {...rest}>
        {children}
      </EntityLink>
    </span>
  );
}
