/**
 * Sidebar href -> plan module key (EntitlementKey on the backend). A nav item whose module is not in
 * the brand's plan is hidden. The server still enforces the plan (403 module_not_in_plan).
 */
export const MODULE_BY_HREF = {
  '/appointments': 'appointments',
  '/calendar': 'appointments',
  '/settings/calendar': 'appointments',
  '/whatsapp': 'whatsapp',
  '/campaigns': 'campaigns',
  '/invoices': 'invoicing',
  '/expenses': 'invoicing',
  '/payments': 'payments',
  '/settlements': 'payments',
  '/lab-catalog': 'diagnostics',
  '/lab-orders': 'diagnostics',
  '/partners': 'diagnostics',
};
