import { z } from 'zod';

const optionalText = z.string().trim().optional().default('');

/** Package form: services with quantities and the price the clinic charges. */
export const packageSchema = z.object({
    name: z.string().trim().max(200, 'Name is too long').default(''),
    services: z
        .array(z.object({
            service_id: z.string().min(1, 'Select a service'),
            quantity: z.coerce.number().int('Whole number').min(1, 'At least 1').max(100, 'At most 100'),
        }))
        .min(1, 'Add at least one service')
        .refine(
            (rows) => new Set(rows.map((r) => r.service_id)).size === rows.length,
            { message: 'Each service can be added once; change its quantity instead' },
        ),
    final_price: z
        .string()
        .trim()
        .min(1, 'Enter a price')
        .refine((v) => Number.isFinite(Number(v)) && Number(v) > 0, 'Enter a price above 0'),
    valid_for_days: z
        .string()
        .trim()
        .refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 1), 'Enter whole days, or leave empty'),
    image_url: optionalText,
    description: optionalText,
    category: optionalText,
    terms_and_conditions: optionalText,
    is_active: z.boolean(),
    is_template: z.boolean(),
});
