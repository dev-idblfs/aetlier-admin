import { z } from 'zod';

export const instagramIntegrationSchema = z
  .object({
    enabled: z.boolean(),
    business_id: z.string().trim().max(32).optional().or(z.literal('')),
    api_version: z.string().trim().max(16).optional().or(z.literal('')),
    access_token: z
      .string()
      .trim()
      .max(512)
      .regex(/^((EAA|IGAA)[^\s'"]+)?$/, 'Access token must start with EAA or IGAA and contain no spaces or quotes')
      .optional()
      .or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    const id = data.business_id?.trim() || '';
    if (id && !/^\d+$/.test(id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['business_id'],
        message: 'Use the numeric Instagram account ID',
      });
    }
    if (data.enabled && !id) {
      ctx.addIssue({
        code: 'custom',
        path: ['business_id'],
        message: 'Enter the Instagram account ID to enable Instagram',
      });
    }
  });
