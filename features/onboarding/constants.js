/**
 * Setup wizard steps. Data entry happens on the existing admin pages; the backend's own `route`
 * values point at pages that do not exist, so the frontend maps each step key to a real page here.
 */
export const STEP_LINKS = {
  business_tax: { href: '/settings', label: 'Open clinic and tax settings' },
  branding: { href: '/settings', label: 'Open clinic information' },
  locations_hours: { href: '/settings', label: 'Open clinic information' },
  staff_roles: { href: '/users', label: 'Manage staff' },
  doctors: { href: '/doctors', label: 'Manage doctors' },
  services: { href: '/services', label: 'Manage services' },
  integrations: { href: '/settings/integrations', label: 'Connect providers' },
  website_api: null,
};

/** Shown instead of a link where no brand-side page exists yet. */
export const STEP_NOTES = {
  website_api: 'Aetlier issues your publishable key. Ask your account manager, then set the allowed origins.',
};

export const DOCUMENT_KIND_OPTIONS = [
  { value: 'gst_certificate', label: 'GST certificate' },
  { value: 'clinical_establishment', label: 'Clinical establishment registration' },
  { value: 'pan', label: 'PAN card' },
];

export const STEP_STATUS_BADGE = {
  done: 'active',
  skipped: 'draft',
  blocked: 'cancelled',
  pending: 'pending',
};
