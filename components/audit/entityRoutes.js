/**
 * Entity type -> admin route + permission needed to open it (used by audit logs and by every
 * linked table cell / RelatedLinks). `perm` is one permission or a list (any of them).
 * Only types that have an admin page are listed; others render as plain text.
 */
import { hasAnyPermission, hasPermission, PERMISSIONS } from '@/utils/permissions';
import { getEntityHref } from '@/components/ui/EntityLink';

export const AUDIT_ENTITY_ROUTES = {
  appointments: {
    href: (id) => `/appointments/${id}`,
    perm: [PERMISSIONS.APPOINTMENT_READ_ANY, PERMISSIONS.APPOINTMENT_READ_ASSIGNED, PERMISSIONS.APPOINTMENT_READ_OWN],
  },
  users: { href: (id) => `/users/${id}`, perm: PERMISSIONS.USER_READ_ANY },
  invoices: { href: (id) => `/invoices/${id}`, perm: PERMISSIONS.INVOICE_READ_ANY },
  doctor_profiles: { href: (id) => `/doctors/${id}/edit`, perm: PERMISSIONS.DOCTOR_UPDATE },
  doctor_verifications: { href: (id) => `/verification/${id}`, perm: PERMISSIONS.VERIFICATION_VERIFY_ANY },
  leads: { href: (id) => `/leads/${id}`, perm: PERMISSIONS.LEAD_READ_ANY },
  services: { href: (id) => `/services/${id}/edit`, perm: PERMISSIONS.SERVICE_UPDATE },
  packages: { href: (id) => `/packages/${id}`, perm: [PERMISSIONS.PACKAGE_CREATE, PERMISSIONS.PACKAGE_UPDATE] },
  categories: { href: (id) => `/services/categories/${id}/edit`, perm: PERMISSIONS.CATEGORY_READ_ANY },
  roles: { href: (id) => `/roles/${id}`, perm: PERMISSIONS.ROLE_READ },
  partner: { href: (id) => `/partners/${id}`, perm: PERMISSIONS.PARTNER_READ_ANY },
  commerce_order: { href: (id) => `/lab-orders/${id}`, perm: PERMISSIONS.ORDER_READ_ANY },
  whatsapp_templates: { href: (id) => `/whatsapp/templates/${id}`, perm: PERMISSIONS.WHATSAPP_TEMPLATE_READ },
  whatsapp_conversation: {
    href: (id) => `/whatsapp/inbox?conversation=${id}`,
    perm: PERMISSIONS.WHATSAPP_CONVERSATION_READ,
  },
  customers: { href: (id) => `/customers/${id}/edit`, perm: PERMISSIONS.CUSTOMER_UPDATE },
  vouchers: { href: (id) => `/vouchers/${id}`, perm: PERMISSIONS.VOUCHER_READ_ANY },
  dx_catalog_item: { href: (id) => `/lab-catalog/${id}`, perm: PERMISSIONS.DX_CATALOG_READ_ANY },
  whatsapp_campaigns: { href: (id) => `/whatsapp/campaigns/${id}`, perm: PERMISSIONS.WHATSAPP_READ },
  whatsapp_automations: { href: (id) => `/whatsapp/automations/${id}`, perm: PERMISSIONS.WHATSAPP_READ },
  settlement_batch: { href: () => '/settlements', perm: PERMISSIONS.SETTLEMENT_READ_ANY },
  settlement_entry: { href: () => '/settlements', perm: PERMISSIONS.SETTLEMENT_READ_ANY },
  payment: { href: () => '/payments', perm: PERMISSIONS.PAYMENT_READ_ANY },
  payment_refund: { href: () => '/payments', perm: PERMISSIONS.PAYMENT_READ_ANY },
  dx_partner_offering: { href: () => '/lab-catalog', perm: PERMISSIONS.DX_CATALOG_READ_ANY },
  // entity_id is the document / bank account / terms row id (not the partner), so link the list.
  partner_document: { href: () => '/partners', perm: PERMISSIONS.PARTNER_READ_ANY },
  partner_bank_account: { href: () => '/partners', perm: PERMISSIONS.PARTNER_READ_ANY },
  partner_commercial_terms: { href: () => '/partners', perm: PERMISSIONS.PARTNER_READ_ANY },
  // entity_id is the target user's id (referral.adjust_coins audit).
  coin_wallet: { href: (id) => `/users/${id}`, perm: PERMISSIONS.USER_READ_ANY },
  // entity_id is a derived uuid per flag key / a fixed settings id, so link the settings page.
  feature_flag: { href: () => '/settings/features', perm: PERMISSIONS.SETTINGS_READ },
  payment_provider_settings: { href: () => '/settings/payments', perm: PERMISSIONS.PAYMENT_PROVIDER_MANAGE_ANY },
};

export const AUDIT_ENTITY_TYPES = [
  { value: 'all', label: 'All entities' },
  { value: 'appointments', label: 'Appointments' },
  { value: 'prescriptions', label: 'Prescriptions' },
  { value: 'users', label: 'Users' },
  { value: 'leads', label: 'Leads' },
  { value: 'doctor_profiles', label: 'Doctors' },
  { value: 'doctor_verifications', label: 'Verifications' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'services', label: 'Services' },
  { value: 'categories', label: 'Categories' },
  { value: 'consultation_sessions', label: 'Consultation sessions' },
  { value: 'calendar_connection', label: 'Calendar connections' },
  { value: 'roles', label: 'Roles' },
  { value: 'commerce_order', label: 'Lab orders' },
  { value: 'payment', label: 'Payments' },
  { value: 'payment_refund', label: 'Refunds' },
  { value: 'partner', label: 'Partners' },
  { value: 'partner_document', label: 'Partner documents' },
  { value: 'partner_bank_account', label: 'Partner bank accounts' },
  { value: 'partner_commercial_terms', label: 'Partner terms' },
  { value: 'dx_partner_offering', label: 'Lab offerings' },
  { value: 'dx_report', label: 'Lab reports' },
  { value: 'settlement_batch', label: 'Settlement batches' },
  { value: 'settlement_entry', label: 'Settlement entries' },
  { value: 'coin_wallet', label: 'Coin wallets' },
  { value: 'whatsapp_templates', label: 'WhatsApp templates' },
  { value: 'whatsapp_conversation', label: 'WhatsApp conversations' },
  { value: 'vouchers', label: 'Vouchers' },
  { value: 'whatsapp_campaign_recipients', label: 'WhatsApp campaign exports' },
  { value: 'whatsapp_contact_sync', label: 'WhatsApp contact sync' },
  { value: 'feature_flag', label: 'Feature flags' },
  { value: 'payment_provider_settings', label: 'Payment settings' },
  { value: 'platform_integration_settings', label: 'Integration settings' },
];

/** Returns the href when the type is routable and the user may open it, else null. */
export function entityHref(user, entityType, entityId) {
  const route = AUDIT_ENTITY_ROUTES[entityType];
  if (!route || !entityId) return null;
  if (!hasAnyPermission(user, [route.perm].flat())) return null;
  // Shared mapping first (single source of truth), local fallback for list-only targets.
  return getEntityHref(entityType, entityId) || route.href(entityId);
}

export const auditEntityHref = entityHref;

/** Link to the audit explorer pre-filtered for an entity (null without audit access). */
export function auditHistoryHref(user, entityType, entityId) {
  if (!hasPermission(user, PERMISSIONS.AUDIT_READ_ANY) || !entityType || !entityId) return null;
  return `/audit?entity_type=${encodeURIComponent(entityType)}&entity_id=${encodeURIComponent(entityId)}`;
}
