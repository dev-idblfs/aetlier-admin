/** Platform console constants. Values mirror the backend enums (app/models/enums/platform.py). */

/** GST state codes (app/core/gst.py STATE_CODES). */
export const GST_STATE_OPTIONS = [
  ['01', 'Jammu and Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'],
  ['05', 'Uttarakhand'], ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'],
  ['10', 'Bihar'], ['11', 'Sikkim'], ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'],
  ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'], ['18', 'Assam'], ['19', 'West Bengal'],
  ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'], ['24', 'Gujarat'],
  ['26', 'Dadra and Nagar Haveli and Daman and Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'],
  ['30', 'Goa'], ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'],
  ['35', 'Andaman and Nicobar Islands'], ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh'],
  ['97', 'Other Territory'],
].map(([value, label]) => ({ value, label: `${label} (${value})` }));

/** Brand lifecycle status -> StatusBadge registry key (label is shown as-is). */
export const BRAND_STATUS_BADGE = {
  draft: 'draft',
  provisioning: 'pending',
  onboarding: 'pending',
  live: 'active',
  suspended: 'suspended',
  offboarded: 'cancelled',
};

export const BRAND_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'provisioning', label: 'Provisioning' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'live', label: 'Live' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'offboarded', label: 'Offboarded' },
];

export const DOCUMENT_KIND_LABEL = {
  gst_certificate: 'GST certificate',
  clinical_establishment: 'Clinical establishment registration',
  pan: 'PAN',
};

export const SUBSCRIPTION_STATUS_OPTIONS = [
  { value: 'trial', label: 'Trial' },
  { value: 'active', label: 'Active' },
  { value: 'past_due', label: 'Past due' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const BILLING_CYCLE_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual', label: 'Annual' },
];

/** Credential capabilities a platform operator may grant to a brand. */
export const CREDENTIAL_CAPABILITY_OPTIONS = [
  'email', 'sms', 'storage', 'ai', 'video', 'meta', 'identity',
].map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }));

/** Entitlement keys a plan or override can set (EntitlementKey). */
export const MODULE_KEYS = [
  'appointments', 'payments', 'whatsapp', 'instagram', 'video', 'ai', 'diagnostics', 'campaigns', 'invoicing',
];
export const LIMIT_KEYS = [
  'doctors', 'staff_users', 'locations', 'monthly_appointments', 'monthly_whatsapp_messages', 'storage_gb',
];

export const SAAS_PAYMENT_MODE_OPTIONS = [
  'bank_transfer', 'neft', 'rtgs', 'upi', 'cheque', 'card', 'cash', 'other',
].map((value) => ({ value, label: value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }));

export const SAAS_INVOICE_STATUS_OPTIONS = [
  { value: 'issued', label: 'Issued' },
  { value: 'partially_paid', label: 'Partially paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'void', label: 'Void' },
];
