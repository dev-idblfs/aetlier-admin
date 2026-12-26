/**
 * Static fallback route rules — used until /settings/navigation/permission-presets
 * loads from the backend. Prefer updating app/core/nav_permission_presets.py only.
 */
import { PERMISSIONS } from '@/utils/permissions';

export const ADMIN_ROUTE_RULES = [
  { prefix: '/whatsapp', any: [PERMISSIONS.WHATSAPP_READ] },
  { prefix: '/whatsapp/inbox', any: [PERMISSIONS.WHATSAPP_CONVERSATION_READ] },
  { prefix: '/whatsapp/campaigns', any: [PERMISSIONS.WHATSAPP_READ] },
  { prefix: '/whatsapp/audiences', any: [PERMISSIONS.WHATSAPP_AUDIENCE_READ] },
  { prefix: '/whatsapp/automations', any: [PERMISSIONS.WHATSAPP_READ] },
  { prefix: '/whatsapp/templates', any: [PERMISSIONS.WHATSAPP_TEMPLATE_READ] },
  { prefix: '/whatsapp/delivery', any: [PERMISSIONS.WHATSAPP_MESSAGE_READ] },
  { prefix: '/whatsapp/connection', any: [PERMISSIONS.INTEGRATIONS_WHATSAPP_READ] },
  { prefix: '/invoices', any: [PERMISSIONS.INVOICE_VIEW_ANY] },
  { prefix: '/expenses', any: [PERMISSIONS.EXPENSE_VIEW_ANY] },
  { prefix: '/customers', any: [PERMISSIONS.CUSTOMER_VIEW_ANY] },
  { prefix: '/reports', any: [PERMISSIONS.REPORTS_VIEW] },
  { prefix: '/appointments', any: [PERMISSIONS.APPOINTMENT_READ_ANY, PERMISSIONS.APPOINTMENT_READ_ASSIGNED, PERMISSIONS.APPOINTMENT_READ_OWN] },
  { prefix: '/calendar', any: [PERMISSIONS.APPOINTMENT_READ_ANY, PERMISSIONS.APPOINTMENT_READ_ASSIGNED, PERMISSIONS.APPOINTMENT_READ_OWN] },
  { prefix: '/doctors', any: [PERMISSIONS.DOCTOR_READ_ANY] },
  { prefix: '/users', any: [PERMISSIONS.USER_READ_ANY] },
  { prefix: '/verification', any: [PERMISSIONS.VERIFICATION_VERIFY_ANY] },
  { prefix: '/services', any: [PERMISSIONS.SERVICE_READ_ANY] },
  { prefix: '/packages', any: [PERMISSIONS.PACKAGE_CREATE, PERMISSIONS.PACKAGE_UPDATE] },
  { prefix: '/packages/new', any: [PERMISSIONS.PACKAGE_CREATE] },
  { prefix: '/roles', any: [PERMISSIONS.ROLE_READ] },
  { prefix: '/permissions', any: [PERMISSIONS.PERMISSION_READ] },
  { prefix: '/settings/calendar', any: [PERMISSIONS.APPOINTMENT_READ_ANY, PERMISSIONS.APPOINTMENT_READ_ASSIGNED, PERMISSIONS.APPOINTMENT_READ_OWN, PERMISSIONS.INTEGRATIONS_CALENDAR_MANAGE_ANY] },
  { prefix: '/settings/payments', any: [PERMISSIONS.PAYMENT_PROVIDER_MANAGE_ANY] },
  { prefix: '/settings/integrations', any: [PERMISSIONS.INTEGRATION_READ_ANY] },
  { prefix: '/settings/api-keys', any: [PERMISSIONS.API_KEY_MANAGE_ANY] },
  { prefix: '/settings/booking-hours', any: [PERMISSIONS.SETTINGS_READ] },
  { prefix: '/settings/features', any: [PERMISSIONS.SETTINGS_READ] },
  { prefix: '/settings/navigation', any: [PERMISSIONS.NAVIGATION_VIEW, PERMISSIONS.ROLE_UPDATE] },
  { prefix: '/settings/mobile-home', any: [PERMISSIONS.MOBILE_PROMOTION_READ, PERMISSIONS.SETTINGS_READ] },
  { prefix: '/settings/trends', any: [PERMISSIONS.SETTINGS_READ] },
  { prefix: '/settings', any: [PERMISSIONS.SETTINGS_READ, PERMISSIONS.ROLE_READ] },
  { prefix: '/trends', any: [PERMISSIONS.SETTINGS_READ] },
  { prefix: '/reel-ideas', any: [PERMISSIONS.SETTINGS_READ] },
  { prefix: '/vouchers', any: [PERMISSIONS.VOUCHER_READ_ANY] },
  { prefix: '/campaigns', any: [PERMISSIONS.CAMPAIGN_READ_ANY] },
  { prefix: '/leads', any: [PERMISSIONS.LEAD_READ_ANY] },
  { prefix: '/audit', any: [PERMISSIONS.AUDIT_READ_ANY] },
  // Marketplace (more specific /settings/* rules must precede the generic /settings rule)
  { prefix: '/lab-orders', any: [PERMISSIONS.ORDER_READ_ANY] },
  { prefix: '/lab-catalog', any: [PERMISSIONS.DX_CATALOG_READ_ANY] },
  { prefix: '/partners', any: [PERMISSIONS.PARTNER_READ_ANY] },
  { prefix: '/settlements', any: [PERMISSIONS.SETTLEMENT_READ_ANY] },
  { prefix: '/payments', any: [PERMISSIONS.PAYMENT_READ_ANY] },
];

/** Dashboard home — any authenticated admin portal user. */
export const ADMIN_DASHBOARD_PATHS = ['/', ''];

/**
 * Sections whose pages enforce access on the server (platform operator probe, onboarding 403s),
 * so the client route guard lets them through.
 */
export const ADMIN_SERVER_GATED_PREFIXES = ['/platform', '/onboarding'];
