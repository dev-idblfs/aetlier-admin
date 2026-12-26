/**
 * EntityLink — navigate to a related record from detail/list overviews.
 */

'use client';

import Link from 'next/link';
import { cn } from '@/utils/cn';

/**
 * Audit/entity type (backend `entity_type`) → detail route builder.
 * Types without a detail page (prescriptions, payments, ...) are omitted;
 * list-only audit targets live in components/audit/entityRoutes.js.
 */
export const ENTITY_ROUTES = {
  appointments: (id) => `/appointments/${id}`,
  users: (id) => `/users/${id}`,
  customers: (id) => `/customers/${id}/edit`,
  invoices: (id) => `/invoices/${id}`,
  expenses: (id) => `/expenses/${id}`,
  doctor_profiles: (id) => `/doctors/${id}/edit`,
  doctor_verifications: (id) => `/verification/${id}`,
  leads: (id) => `/leads/${id}`,
  roles: (id) => `/roles/${id}`,
  services: (id) => `/services/${id}/edit`,
  packages: (id) => `/packages/${id}`,
  categories: (id) => `/services/categories/${id}/edit`,
  partner: (id) => `/partners/${id}`,
  commerce_order: (id) => `/lab-orders/${id}`,
  vouchers: (id) => `/vouchers/${id}`,
  voucher: (id) => `/vouchers/${id}`,
  dx_catalog_item: (id) => `/lab-catalog/${id}`,
  whatsapp_templates: (id) => `/whatsapp/templates/${id}`,
  whatsapp_campaigns: (id) => `/whatsapp/campaigns/${id}`,
  whatsapp_automations: (id) => `/whatsapp/automations/${id}`,
  whatsapp_conversation: (id) => `/whatsapp/inbox?conversation=${id}`,
  coin_wallet: (id) => `/users/${id}`, // audit entity_id is the user id
};

/** Detail href for an entity, or null when there is no detail page. */
export function getEntityHref(entityType, entityId) {
  const build = ENTITY_ROUTES[entityType];
  return build && entityId ? build(entityId) : null;
}

export default function EntityLink({
  href,
  children,
  label,
  mono = false,
  className = '',
  muted = false,
}) {
  const text = children ?? label;
  if (!href || text == null || text === '') {
    return (
      <span className={cn(muted ? 'text-gray-500' : 'text-gray-900', mono && 'font-mono text-xs', className)}>
        {text || '—'}
      </span>
    );
  }

  return (
    <Link
      href={href}
      // Linked cells sit inside clickable rows/cards: only the link should act.
      onClick={(event) => event.stopPropagation()}
      className={cn(
        'font-medium text-primary-600 hover:opacity-80 underline-offset-2 hover:underline',
        mono && 'font-mono text-xs',
        className,
      )}
    >
      {text}
    </Link>
  );
}
