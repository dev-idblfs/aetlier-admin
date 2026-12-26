/**
 * Permission Utilities
 * Provides permission checking and role-based access control helpers
 */

/**
 * Check if user has a specific permission
 * @param {Object} user - User object with permissions array
 * @param {string} permission - Permission string (e.g., 'appointment.read.any')
 * @returns {boolean}
 */
export function hasPermission(user, permission) {
  if (!user || !permission) return false;

  if (isSuperAdmin(user)) {
    return true;
  }

  if (!user.permissions) return false;

  return user.permissions.includes(permission);
}

/**
 * Check if user has any of the specified permissions
 * @param {Object} user - User object with permissions array
 * @param {string[]} permissions - Array of permission strings
 * @returns {boolean}
 */
export function hasAnyPermission(user, permissions) {
  if (!user) return false;

  if (isSuperAdmin(user)) {
    return true;
  }

  if (!user.permissions || !Array.isArray(permissions)) return false;

  return permissions.some((p) => user.permissions.includes(p));
}

/**
 * Check if user has all specified permissions
 * @param {Object} user - User object with permissions array
 * @param {string[]} permissions - Array of permission strings
 * @returns {boolean}
 */
export function hasAllPermissions(user, permissions) {
  if (!user) return false;

  if (isSuperAdmin(user)) {
    return true;
  }

  if (!user.permissions || !Array.isArray(permissions)) return false;

  return permissions.every((p) => user.permissions.includes(p));
}

/**
 * Check if user has a specific role
 * @param {Object} user - User object with role
 * @param {string|string[]} roles - Role or array of roles to check
 * @returns {boolean}
 */
export function hasRole(user, roles) {
  if (!user) return false;

  const rolesArray = Array.isArray(roles) ? roles : [roles];
  const userRoles = user.roles || (user.role ? [user.role] : []);
  return rolesArray.some((r) => userRoles.includes(r));
}

/**
 * Check if user is super admin
 * @param {Object} user - User object
 * @returns {boolean}
 */
export function isSuperAdmin(user) {
  return hasRole(user, ["super_admin", "superadmin"]);
}

/** Human-readable primary role for UI (prefers RBAC roles over legacy user.role). */
export function getDisplayRole(user) {
  if (!user) return "User";
  if (isSuperAdmin(user)) return "Super Admin";
  const roles = user.roles || (user.role ? [user.role] : []);
  if (roles.includes("admin")) return "Admin";
  if (roles.includes("doctor")) return "Doctor";
  if (roles.includes("patient")) return "Patient";
  return user.role?.replace(/_/g, " ") || "User";
}

/**
 * Check if user is admin (includes super admin)
 * @param {Object} user - User object
 * @returns {boolean}
 */
export function isAdmin(user) {
  return hasRole(user, ["super_admin", "superadmin", "admin"]);
}

// Permission string that gates entry to the admin app.
export const ADMIN_PORTAL_PERMISSION = "admin.portal.access";

/**
 * Whether the user is allowed to use the admin portal.
 * Must match backend `can_access_admin_app` (portal role flag + admin.portal.access).
 * @param {Object} user - User object
 * @returns {boolean}
 */
export function canAccessAdminPortal(user) {
  if (!user) return false;
  return user.can_access_admin_app === true;
}

// Permission constants for easy reference
export const PERMISSIONS = {
  // === SYSTEM ===
  // Dashboard
  DASHBOARD_VIEW: "dashboard.view.any",

  // === CLINICAL ===
  // Appointments
  APPOINTMENT_READ_ANY: "appointment.read.any",
  APPOINTMENT_READ_OWN: "appointment.read.own",
  APPOINTMENT_READ_ASSIGNED: "appointment.read.assigned",
  APPOINTMENT_CREATE: "appointment.create.any",
  APPOINTMENT_UPDATE_ANY: "appointment.update.any",
  APPOINTMENT_UPDATE_OWN: "appointment.update.own",
  APPOINTMENT_DELETE_ANY: "appointment.delete.any",
  APPOINTMENT_APPROVE: "appointment.approve.any",
  APPOINTMENT_CHANGE_STATUS: "appointment.change_status.any",
  APPOINTMENT_CHANGE_STATUS_ASSIGNED: "appointment.change_status.assigned",
  APPOINTMENT_CANCEL: "appointment.cancel.any",
  APPOINTMENT_RESCHEDULE: "appointment.reschedule.any",

  // Doctors
  DOCTOR_READ_ANY: "doctor.read.any",
  DOCTOR_CREATE: "doctor.create.any",
  DOCTOR_UPDATE: "doctor.update.any",
  PRACTITIONER_PUBLISH: "practitioner.publish.any",
  PRACTITIONER_MANAGE_TITLE: "practitioner.manage_title.any",
  DOCTOR_DELETE: "doctor.delete.any",

  // Verification
  VERIFICATION_VERIFY_ANY: "verification.verify.any",
  VERIFICATION_APPROVE_ANY: "verification.approve.any",

  // Services
  SERVICE_READ_ANY: "service.read.any",
  SERVICE_CREATE: "service.create.any",
  SERVICE_UPDATE: "service.update.any",
  SERVICE_DELETE: "service.delete.any",

  // Session packages
  PACKAGE_CREATE: "package.create.any",
  PACKAGE_UPDATE: "package.update.any",

  // === USER MANAGEMENT ===
  // Users
  USER_READ_ANY: "user.read.any",
  USER_READ_OWN: "user.read.own",
  USER_CREATE: "user.create.any",
  USER_UPDATE_ANY: "user.update.any",
  USER_UPDATE_OWN: "user.update.own",
  USER_DELETE: "user.delete.any",
  USER_MANAGE_ROLES: "user.manage_roles.any",

  // Roles & Permissions (Admin only)
  ROLE_READ: "role.read.any",
  ROLE_CREATE: "role.create.any",
  ROLE_UPDATE: "role.update.any",
  ROLE_DELETE: "role.delete.any",

  PERMISSION_READ: "permission.read.any",
  PERMISSION_CREATE: "permission.create.any",
  PERMISSION_UPDATE: "permission.update.any",
  PERMISSION_DELETE: "permission.delete.any",
  PERMISSION_ASSIGN: "permission.assign.any",
  PERMISSION_REVOKE: "permission.revoke.any",

  // === SYSTEM ===
  // Settings
  SETTINGS_READ: "settings.read.any",
  SETTINGS_UPDATE: "settings.update.any",
  NAVIGATION_VIEW: "navigation.view.any",
  NAVIGATION_UPDATE: "navigation.update.any",
  INTEGRATIONS_WHATSAPP_READ: "integrations.whatsapp.read.any",
  WHATSAPP_READ: "whatsapp.read.any",
  WHATSAPP_AUTOMATION_UPDATE: "whatsapp.automation.update.any",
  WHATSAPP_AUTOMATION_ACTIVATE: "whatsapp.automation.activate.any",
  WHATSAPP_CAMPAIGN_UPDATE: "whatsapp.campaign.update.any",
  WHATSAPP_CAMPAIGN_SEND: "whatsapp.campaign.send.any",
  WHATSAPP_CONVERSATION_READ: "whatsapp.conversation.read.any",
  WHATSAPP_CONVERSATION_REPLY: "whatsapp.conversation.reply.any",
  WHATSAPP_TEMPLATE_READ: "whatsapp.template.read.any",
  WHATSAPP_TEMPLATE_MANAGE: "whatsapp.template.manage.any",
  WHATSAPP_AUDIENCE_READ: "whatsapp.audience.read.any",
  WHATSAPP_AUDIENCE_MANAGE: "whatsapp.audience.manage.any",
  WHATSAPP_MESSAGE_READ: "whatsapp.message.read.any",
  INTEGRATIONS_WHATSAPP_UPDATE: "integrations.whatsapp.update.any",
  INTEGRATION_READ_ANY: "integration.read.any",
  INTEGRATION_MANAGE_ANY: "integration.manage.any",
  INTEGRATIONS_CALENDAR_MANAGE_ANY: "integrations.calendar.manage.any",
  API_KEY_MANAGE_ANY: "api_key.manage.any",
  MOBILE_PROMOTION_READ: "mobile.promotion.read.any",
  MOBILE_PROMOTION_CREATE: "mobile.promotion.create.any",
  MOBILE_PROMOTION_UPDATE: "mobile.promotion.update.any",
  MOBILE_PROMOTION_DELETE: "mobile.promotion.delete.any",

  // Admin portal access (gates entry to the admin app)
  ADMIN_PORTAL_ACCESS: "admin.portal.access",

  // Reports
  REPORTS_VIEW: "reports.view.any",
  REPORTS_EXPORT: "reports.export.any",

  // Audit
  AUDIT_READ_ANY: "audit.read.any",
  AUDIT_READ_OWN: "audit.read.own",

  // === FINANCE ===
  // Invoices (backend: invoice.view.any)
  INVOICE_VIEW_ANY: "invoice.view.any",
  INVOICE_READ_ANY: "invoice.view.any",
  INVOICE_CREATE: "invoice.create.any",
  INVOICE_UPDATE: "invoice.update.any",
  INVOICE_DELETE: "invoice.delete.any",
  INVOICE_SEND: "invoice.send.any",
  INVOICE_PAYMENT_RECORD: "invoice.payment.record",

  // Coin wallets (backend: coin_wallet.read.any; no manual-adjust UI)
  COIN_WALLET_READ_ANY: "coin_wallet.read.any",

  // Expenses (backend: expense.view.any)
  EXPENSE_VIEW_ANY: "expense.view.any",
  EXPENSE_READ_ANY: "expense.view.any",
  EXPENSE_CREATE: "expense.create.any",
  EXPENSE_UPDATE: "expense.update.any",
  EXPENSE_DELETE: "expense.delete.any",

  // Customers (backend: customer.view.any)
  CUSTOMER_VIEW_ANY: "customer.view.any",
  CUSTOMER_READ_ANY: "customer.view.any",
  CUSTOMER_CREATE: "customer.create.any",
  CUSTOMER_UPDATE: "customer.update.any",
  CUSTOMER_DELETE: "customer.delete.any",

  // === LEADS ===
  LEAD_READ_ANY: "lead.read.any",
  LEAD_WRITE: "lead.update.any",
  LEAD_UPDATE: "lead.update.any",
  LEAD_DELETE: "lead.delete.any",

  // Categories
  CATEGORY_READ_ANY: "category.read.any",
  CATEGORY_CREATE: "category.create.any",
  CATEGORY_UPDATE: "category.update.any",
  CATEGORY_DELETE: "category.delete.any",

  // Prescriptions
  PRESCRIPTION_CREATE_OWN: "prescription.create.own",
  PRESCRIPTION_READ_OWN: "prescription.read.own",
  PRESCRIPTION_READ_ANY: "prescription.read.any",
  PRESCRIPTION_UPDATE_OWN: "prescription.update.own",
  PRESCRIPTION_SEND_OWN: "prescription.send.own",

  // === MARKETPLACE (partners, diagnostics, commerce, payments) ===
  PARTNER_READ_ANY: "partner.read.any",
  PARTNER_MANAGE_ANY: "partner.manage.any",
  DX_CATALOG_READ_ANY: "dx_catalog.read.any",
  DX_CATALOG_MANAGE_ANY: "dx_catalog.manage.any",
  DX_BOOKING_MANAGE_ANY: "dx_booking.manage.any",
  DX_REPORT_UPLOAD_ANY: "dx_report.upload.any",
  ORDER_READ_ANY: "order.read.any",
  ORDER_MANAGE_ANY: "order.manage.any",
  PAYMENT_READ_ANY: "payment.read.any",
  PAYMENT_REFUND_ANY: "payment.refund.any",
  PAYMENT_RECORD_ANY: "payment.record.any",
  PAYMENT_PROVIDER_MANAGE_ANY: "payment_provider.manage.any",
  SETTLEMENT_READ_ANY: "settlement.read.any",
  SETTLEMENT_MANAGE_ANY: "settlement.manage.any",
  VOUCHER_READ_ANY: "voucher.read.any",
  VOUCHER_MANAGE_ANY: "voucher.manage.any",
  CAMPAIGN_READ_ANY: "campaign.read.any",
  CAMPAIGN_MANAGE_ANY: "campaign.manage.any",
};

/** Whether the user may list appointments in the admin portal. */
export function canReadAppointments(user) {
  return hasAnyPermission(user, [
    PERMISSIONS.APPOINTMENT_READ_ANY,
    PERMISSIONS.APPOINTMENT_READ_OWN,
    PERMISSIONS.APPOINTMENT_READ_ASSIGNED,
  ]);
}

/**
 * Backend list scope: admins see all; doctors with read.assigned need scope=assigned.
 * @returns {'assigned' | undefined}
 */
export function getAppointmentListScope(user) {
  if (!user) return undefined;
  if (hasPermission(user, PERMISSIONS.APPOINTMENT_READ_ANY)) return undefined;
  if (hasPermission(user, PERMISSIONS.APPOINTMENT_READ_ASSIGNED)) return "assigned";
  return undefined;
}

const permissionsModule = {
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  hasRole,
  isSuperAdmin,
  isAdmin,
  canAccessAdminPortal,
  PERMISSIONS,
};

export default permissionsModule;
