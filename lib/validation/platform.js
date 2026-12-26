import { z } from 'zod';

export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const BRAND_SLUG_PATTERN = /^[a-z][a-z0-9-]{1,62}$/;

const optionalText = (max) => z.string().trim().max(max).optional().or(z.literal(''));

/** Create-brand form. Mirrors BrandCreate in app/models/schemas/platform.py. */
export const brandCreateSchema = z.object({
  legal_name: z.string().trim().min(1, 'Legal name is required').max(255),
  trade_name: optionalText(255),
  slug: z.string().trim().regex(BRAND_SLUG_PATTERN, 'Use 2-63 lowercase letters, digits or hyphens, starting with a letter'),
  gstin: z.string().trim().toUpperCase().refine((v) => v === '' || GSTIN_PATTERN.test(v), 'GSTIN format is invalid').optional().or(z.literal('')),
  pan: z.string().trim().toUpperCase().refine((v) => v === '' || PAN_PATTERN.test(v), 'PAN format is invalid').optional().or(z.literal('')),
  state_code: z.string().regex(/^\d{2}$/, 'Select the state'),
  billing_address: optionalText(2000),
  billing_email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  billing_phone: optionalText(32),
  admin_name: optionalText(255),
  admin_email: z.string().trim().email('Enter a valid admin email'),
});

/** Drop empty optional fields so the backend sees them as unset. */
export function compactBrandPayload(values) {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v !== undefined && v !== null));
}

/** What a clinic fills in from its signup link. */
export const clinicSignupSchema = brandCreateSchema.omit({ billing_email: true }).extend({
  billing_address: z.string().trim().min(1, 'Address is required').max(2000),
  billing_phone: z.string().trim().min(5, 'Phone is required').max(32),
  admin_name: z.string().trim().min(1, 'Your name is required').max(255),
});
