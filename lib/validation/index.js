import { z } from "zod";
import { normalizePhoneNumber } from "../phoneNumbers.js";

const buildPhoneSchema = (allowEmpty = false) => z.string().transform((value, ctx) => {
  if (allowEmpty && !value.trim()) return "";
  try {
    return normalizePhoneNumber(value);
  } catch (error) {
    ctx.addIssue({ code: "custom", message: error.message });
    return z.NEVER;
  }
});

export const phoneSchema = buildPhoneSchema();

export const optionalPhoneSchema = z.preprocess(
  (value) => value == null || (typeof value === "string" && !value.trim()) ? "" : value,
  buildPhoneSchema(true),
);

export const optionalAgeSchema = z.preprocess(
  (value) => value == null || value === "" ? undefined : value,
  z.coerce.number().int("Age must be a whole number").min(0).max(120).optional(),
);

export const emailSchema = z.string().email("Invalid email address");

/** Email that may be left blank (pair with requireEmailOrPhone). */
export const optionalEmailSchema = z.preprocess(
  (value) => (value == null ? "" : typeof value === "string" ? value.trim() : value),
  z.union([emailSchema, z.literal("")]),
);

const hasText = (value) => typeof value === "string" && value.trim() !== "";

/**
 * superRefine: at least one of an email or a phone (mirrors backend
 * core/contact_rules.require_email_or_phone). Marks every contact field.
 * `when(data)` limits the rule (e.g. only for new guest patients).
 */
export const requireEmailOrPhone = ({ email = "email", phones = ["phone"], when } = {}) =>
  (data, ctx) => {
    if (when && !when(data)) return;
    if (hasText(data[email]) || phones.some((key) => hasText(data[key]))) return;
    for (const path of [email, ...phones]) {
      ctx.addIssue({ code: "custom", path: [path], message: "Enter an email or a phone number" });
    }
  };

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters");

export const requiredString = (label) =>
  z.string().min(1, `${label} is required`);

export const requiredNumber = (label) =>
  z
    .number({ invalid_type_error: `${label} must be a number` })
    .min(0, `${label} must be positive`);

/** API often returns null; Zod .optional() only accepts undefined. */
const nullToEmptyString = (val) => (val == null ? "" : String(val));

const nullToOptionalString = (val) => {
  if (val == null || val === "") return undefined;
  return String(val);
};

// Doctor specific schemas
export const doctorSchema = z.object({
  first_name: requiredString("First Name"),
  last_name: requiredString("Last Name"),
  email: emailSchema,
  phone: optionalPhoneSchema,
  specializations: z
    .array(z.string())
    .min(1, "At least one specialization is required"),
  qualifications: z.array(z.string()),
  bio: z.string().optional(),
  consultation_fee: z.coerce.number().min(0).optional(),
  experience_years: z.coerce.number().min(0).optional(),
  languages: z.array(z.string()),
  is_active: z.boolean().default(true),
  accepts_online_consultation: z.boolean().default(false),
  can_prescribe: z.boolean().default(false),
  registration_number: z.string().max(100).optional().or(z.literal("")),
  registration_council: z.string().max(200).optional().or(z.literal("")),
  rx_practice_address: z.string().max(2000).optional().or(z.literal("")),
  practitioner_type: z
    .enum(["DOCTOR", "THERAPIST", "TECHNICIAN", "LASER_TECHNICIAN", "COSMETOLOGIST", "NURSE"])
    .default("DOCTOR"),
  honorific: z.enum(["Dr.", "none"]).default("Dr."),
  is_published: z.boolean().default(false),
});

// User schemas
/** Blank = no password (user signs in with Google or uses Forgot Password). */
export const optionalPasswordSchema = passwordSchema.optional().or(z.literal(""));

export const userSchema = z.object({
  age: optionalAgeSchema,
  email: optionalEmailSchema,
  password: optionalPasswordSchema,
  first_name: requiredString("First Name"),
  last_name: requiredString("Last Name"),
  phone: optionalPhoneSchema,
  user_type: z.enum(["PATIENT", "DOCTOR"]),
  is_active: z.boolean().default(true),
  is_verified: z.boolean().default(false),
}).superRefine(requireEmailOrPhone());

export const userUpdateSchema = userSchema;

// Category schemas
export const categorySchema = z.object({
  name: requiredString("Category Name"),
  description: z.string().max(255, "Keep the description under 255 characters").optional(),
  parent_id: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  is_active: z.boolean().default(true),
  sort_order: z
    .union([z.coerce.number().int().min(0).max(10000), z.literal("")])
    .optional(),
  slug: z
    .string()
    .regex(/^([a-z0-9]+(?:-[a-z0-9]+)*)?$/, "Lowercase letters, numbers and single hyphens only")
    .max(100)
    .optional()
    .or(z.literal("")),
  // Public page fields (SERVICE categories only; stored in meta_data)
  meta: z
    .object({
      image_url: z.string().url("Enter a full image URL").optional().or(z.literal("")),
      headline: z.string().max(200).optional().or(z.literal("")),
      intro: z.string().max(3000).optional().or(z.literal("")),
      seo_title: z.string().max(200).optional().or(z.literal("")),
      seo_description: z.string().max(400).optional().or(z.literal("")),
      keywords: z.array(z.string()).max(40).default([]),
      faqs: z.array(z.lazy(() => faqSchema)).max(30).default([]),
    })
    .optional(),
});

export const PROMOTION_PLACEMENTS = {
  mobile: ["banner", "offer"],
  web: ["web_hero", "web_promo_tile", "web_strip"],
};

export const mobilePromotionSchema = z
  .object({
    channel: z.enum(["mobile", "web"]).default("mobile"),
    title: requiredString("Title"),
    subtitle: z.string().optional().or(z.literal("")),
    image_url: z.string().optional().or(z.literal("")),
    mobile_image_url: z.string().optional().or(z.literal("")),
    badge_text: z.string().optional().or(z.literal("")),
    cta_label: z.string().optional().or(z.literal("")),
    cta_type: z
      .enum(["route", "service", "package", "external"])
      .default("route"),
    cta_value: z.string().optional().or(z.literal("")),
    placement: z.string().default("banner"),
    sort_order: z.coerce.number().int().min(0).default(0),
    is_active: z.boolean().default(true),
  })
  .superRefine((values, ctx) => {
    if (!PROMOTION_PLACEMENTS[values.channel].includes(values.placement)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["placement"],
        message: "Choose a placement for this channel",
      });
    }
    if (values.channel === "web" && !values.image_url) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["image_url"],
        message: "Website banners need a desktop image",
      });
    }
  });

// Service schemas
export const namedAmountSchema = z.object({
  name: z.string().min(1, "Name is required"),
  amount: z.coerce.number().min(0, "Amount must be zero or greater"),
});

export const contentBlockSchema = z.object({
  title: z.string().min(1, "Title is required"),
  type: z.enum(["text", "list"]),
  body: z.string().optional(),
  items: z.array(z.string()).default([]),
  sort_order: z.coerce.number().min(0).default(0),
});

export const faqSchema = z.object({
  question: z.string().trim().min(5, "Question must be at least 5 characters").max(300),
  answer: z.string().trim().min(2, "Answer is required").max(5000),
});

export const serviceSchema = z
  .object({
    name: requiredString("Service Name"),
    category_id: requiredString("Category"),
    description: z
      .string()
      .min(10, "Description must be at least 10 characters")
      .optional(),
    duration: z.coerce.number().min(1, "Duration is required"),
    base_price: z.coerce.number().min(0).optional(),
    selling_price: z.coerce.number().min(0).optional(),
    price: z.coerce.number().min(0).optional(),
    fees: z.array(namedAmountSchema).default([]),
    content_blocks: z.array(contentBlockSchema).default([]),
    image_url: z.string().optional().or(z.literal("")),
    is_active: z.boolean().default(true),
    doctor_ids: z.array(z.string()).optional().default([]),
    // Public web page
    slug: z
      .string()
      .regex(/^([a-z0-9]+(?:-[a-z0-9]+)*)?$/, "Lowercase letters, numbers and single hyphens only")
      .max(160)
      .optional()
      .or(z.literal("")),
    headline: z.string().max(200).optional().or(z.literal("")),
    intro: z.string().max(3000).optional().or(z.literal("")),
    seo_title: z.string().max(200).optional().or(z.literal("")),
    seo_description: z.string().max(400).optional().or(z.literal("")),
    keywords: z.array(z.string()).max(40).default([]),
    highlights: z.array(z.string()).max(20).default([]),
    gallery: z.array(z.string().url("Enter a full image URL")).max(20).default([]),
    session_count: z.union([z.coerce.number().int().min(1).max(100), z.literal("")]).optional(),
    sort_order: z.union([z.coerce.number().int().min(0).max(10000), z.literal("")]).optional(),
    // GST. "none" sends null, which keeps the legacy invoice path.
    gst_rate: z.enum(["none", "0", "5", "12", "18"]).default("none"),
    sac_code: z.string().max(16).optional().or(z.literal("")),
    is_tax_inclusive: z.boolean().default(false),
    faqs: z.array(faqSchema).max(30).default([]),
    is_published: z.boolean().default(false),
    is_bookable_online: z.boolean().default(true),
    prepay_required: z.boolean().default(false),
  })
  .refine(
    (data) =>
      !data.is_published ||
      [data.description, data.intro, data.seo_title, data.seo_description].every((v) => (v || "").trim()),
    {
      message: "To publish, fill the description, intro, SEO title and meta description",
      path: ["is_published"],
    }
  )
  .refine((data) => (data.selling_price ?? 0) > 0 || (data.price ?? 0) > 0, {
    message: "Selling price is required",
    path: ["selling_price"],
  })
  .refine(
    (data) => !data.base_price || !data.selling_price || data.selling_price <= data.base_price,
    {
      message: "Selling price can't be more than the base price (MRP)",
      path: ["selling_price"],
    }
  );

// Role schemas
export const roleSchema = z.object({
  name: requiredString("Role Name"),
  description: z.string().optional(),
  grants_admin_portal: z.boolean().default(false),
  prefer_admin_redirect_on_login: z.boolean().default(false),
});

// Appointment schemas
export const appointmentSchema = z.object({
  patient_name: requiredString("Patient Name"),
  patient_email: optionalEmailSchema,
  patient_phone: optionalPhoneSchema,
  service_id: requiredString("Service"),
  doctor_id: requiredString("Doctor"),
  consultation_mode: z.enum(["in_person", "online"]).default("in_person"),
  preferred_date: requiredString("Date"),
  preferred_time: requiredString("Time"),
  special_notes: z.string().optional(),
  patient_user_id: z.string().optional().or(z.literal("")),
  patient_gender: z.string().optional().or(z.literal("")),
  patient_date_of_birth: z.string().optional().or(z.literal("")),
  patient_age: optionalAgeSchema,
  patient_city: z.string().optional().or(z.literal("")),
  patient_state_id: z.string().optional().or(z.literal("")),
  patient_city_id: z.string().optional().or(z.literal("")),
  patient_address: z.string().optional().or(z.literal("")),
  media_mode: z.enum(["video", "audio"]).optional(),
}).superRefine(requireEmailOrPhone({
  email: "patient_email",
  phones: ["patient_phone"],
  // An existing patient brings their own contact details.
  when: (data) => !data.patient_user_id,
}));

export const appointmentUpdateSchema = z.object({
  preferred_date: requiredString("Date"),
  preferred_time: requiredString("Time"),
  special_notes: z.string().optional(),
});

// Expense schemas
export const expenseSchema = z.object({
  category_id: requiredString("Category"),
  vendor: z.string().optional(),
  description: requiredString("Description"),
  amount: z.coerce.number().min(0.01, "Amount must be greater than 0"),
  tax_amount: z.coerce.number().min(0).optional(),
  expense_date: requiredString("Date"),
  payment_method: z.string(),
  payment_status: z.string(),
  reference_number: z.string().optional(),
  notes: z.string().optional(),
  is_recurring: z.boolean().default(false),
});

// Customer schemas
export const customerSchema = z.object({
  first_name: requiredString("First Name"),
  last_name: z.string().optional(),
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
  customer_type: z.enum(["individual", "business"]),
  company_name: z.string().optional(),
  gstin: z.string().optional(),
  pan: z.string().optional(),
  gender: z.string().optional().or(z.literal("")),
  date_of_birth: z.string().optional().or(z.literal("")),
  age: optionalAgeSchema,
  address: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  state_id: z.string().optional().or(z.literal("")),
  city_id: z.string().optional().or(z.literal("")),
  billing_attention: z.string().optional().or(z.literal("")),
  billing_address_line1: z.string().optional().or(z.literal("")),
  billing_address_line2: z.string().optional().or(z.literal("")),
  billing_city: z.string().optional().or(z.literal("")),
  billing_state: z.string().optional().or(z.literal("")),
  billing_state_id: z.string().optional().or(z.literal("")),
  billing_city_id: z.string().optional().or(z.literal("")),
  billing_pincode: z.string().optional().or(z.literal("")),
  billing_country: z.string().optional().or(z.literal("")),
  shipping_attention: z.string().optional().or(z.literal("")),
  shipping_address_line1: z.string().optional().or(z.literal("")),
  shipping_address_line2: z.string().optional().or(z.literal("")),
  shipping_city: z.string().optional().or(z.literal("")),
  shipping_state: z.string().optional().or(z.literal("")),
  shipping_state_id: z.string().optional().or(z.literal("")),
  shipping_city_id: z.string().optional().or(z.literal("")),
  shipping_pincode: z.string().optional().or(z.literal("")),
  shipping_country: z.string().optional().or(z.literal("")),
  payment_terms: z.enum([
    "due_on_receipt",
    "net_7",
    "net_15",
    "net_30",
    "net_45",
    "net_60",
  ]),
}).superRefine(requireEmailOrPhone());

// Settings schema
export const settingsSchema = z.object({
  clinicName: z.string().optional(),
  clinicEmail: emailSchema.optional().or(z.literal("")),
  clinicPhone: optionalPhoneSchema,
  clinicAddress: z.string().optional(),
  documentTagline: z.string().max(255).optional(),
  emailNotifications: z.boolean().default(true),
  appointmentReminders: z.boolean().default(true),
  marketingEmails: z.boolean().default(false),
  smsNotifications: z.boolean().default(true),
  darkMode: z.boolean().default(false),
  compactView: z.boolean().default(false),
  showAnimations: z.boolean().default(true),
  twoFactorAuth: z.boolean().default(false),
  sessionTimeout: z.coerce.number().min(1).default(30),
  invoicePrefix: z.string().optional(),
  invoiceStartNumber: z.coerce.number().min(1).default(1001),
  defaultPaymentTerms: z.string().default("DUE_ON_RECEIPT"),
  defaultTaxRate: z.coerce.number().min(0).default(0),
  companyGstNumber: z.string().optional(),
  companyPanNumber: z.string().optional(),
  invoiceFooterNotes: z.string().optional(),
  showGstBreakdown: z.boolean().default(true),
  autoSendInvoice: z.boolean().default(false),
  bankName: z.string().optional(),
  bankAccountName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankIfsc: z.string().optional(),
  upiId: z.string().optional(),
  paymentUrl: z
    .string()
    .url("Enter a valid payment URL")
    .optional()
    .or(z.literal("")),
});

// Invoice schema
export const invoiceSchema = z.object({
  customer_id: z.preprocess(nullToOptionalString, z.string().optional()),
  doctor_user_id: z.preprocess(nullToOptionalString, z.string().optional()),
  customer_name: z.preprocess(
    nullToEmptyString,
    z.string().min(1, "Customer Name is required"),
  ),
  customer_email: z.preprocess(
    nullToEmptyString,
    z.union([emailSchema, z.literal("")]),
  ),
  customer_phone: z.preprocess(
    nullToEmptyString,
    optionalPhoneSchema,
  ),
  customer_address: z.preprocess((val) => {
    if (val == null || val === "") return "";
    if (typeof val === "object") return JSON.stringify(val);
    return String(val);
  }, z.string().optional()),
  customer_age: optionalAgeSchema,
  customer_date_of_birth: z.preprocess(
    nullToEmptyString,
    z.string().optional(),
  ),
  customer_gender: z.preprocess(nullToEmptyString, z.string().optional()),
  customer_city: z.preprocess(nullToEmptyString, z.string().optional()),
  invoice_date: z.preprocess(
    nullToEmptyString,
    z.string().min(1, "Invoice Date is required"),
  ),
  due_date: z.preprocess(
    nullToEmptyString,
    z.string().min(1, "Due Date is required"),
  ),
  payment_terms: z.preprocess(
    (val) => (val == null || val === "" ? "DUE_ON_RECEIPT" : String(val)),
    z.string(),
  ),
  notes: z.preprocess(nullToEmptyString, z.string().optional()),
  terms_conditions: z.preprocess(nullToEmptyString, z.string().optional()),
  discount_type: z.enum(["PERCENTAGE", "FIXED"]),
  discount_value: z.coerce.number().min(0),
  coins_redeemed: z.coerce.number().min(0),
  line_items: z
    .array(
      z.object({
        id: z.union([z.string(), z.number()]).optional(),
        service_id: z.preprocess(
          (val) => (val == null || val === "" ? null : String(val)),
          z.string().nullable().optional(),
        ),
        description: z.preprocess(
          nullToEmptyString,
          z.string().min(1, "Description is required"),
        ),
        quantity: z.coerce.number().min(1),
        unit_price: z.coerce.number().min(0),
        tax_rate: z.coerce.number().min(0),
      }),
    )
    .min(1, "At least one line item is required"),
});

// Payment schema (static; RecordPaymentModal uses buildPaymentSchema with max amount)
export const paymentSchema = z.object({
  amount: z.coerce.number().min(0.01, "Amount must be greater than 0"),
  payment_method: z.enum([
    "CASH",
    "CARD",
    "UPI",
    "BANK_TRANSFER",
    "PAYTM",
    "OTHER",
  ]),
  notes: z.string().optional(),
});

export const buildPaymentSchema = (maxAmount) =>
  paymentSchema.extend({
    amount: z.coerce
      .number()
      .min(0.01, "Amount must be greater than 0")
      .max(maxAmount, `Amount cannot exceed ${maxAmount}`),
  });

// Auth / login
export const loginSchema = z.object({
  email: emailSchema,
  password: requiredString("Password"),
});

// Lead admin update (matches LeadUpdate backend schema)
export const leadUpdateSchema = z.object({
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"]),
  interest: z
    .string()
    .max(255, "Interest must be 255 characters or less")
    .optional()
    .or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
  scheduled_call_at: z.string().optional().or(z.literal("")),
});

// Navigation item (settings)
export const navigationItemSchema = z.object({
  label: requiredString("Label"),
  href: z.string().optional(),
  icon: z.string().optional(),
  permission: z.string().optional(),
  sort_order: z.coerce.number().min(0).optional(),
  is_active: z.boolean().default(true),
});

// WhatsApp integration settings
export const whatsAppIntegrationSchema = z
  .object({
    whatsapp_enabled: z.boolean(),
    whatsapp_phone_number_id: z.string().optional().or(z.literal("")),
    whatsapp_business_account_id: z.string().optional().or(z.literal("")),
    whatsapp_access_token: z.string().optional().or(z.literal("")),
    whatsapp_verify_token: z.string().optional().or(z.literal("")),
    whatsapp_app_secret: z.string().optional().or(z.literal("")),
    instagram_app_secret: z.string().optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    const phoneId = data.whatsapp_phone_number_id?.trim() || "";
    const wabaId = data.whatsapp_business_account_id?.trim() || "";

    if (wabaId && (wabaId.includes("@") || !/^\d+$/.test(wabaId))) {
      ctx.addIssue({
        code: "custom",
        message: "WABA ID must be numeric (from Meta), not an email",
        path: ["whatsapp_business_account_id"],
      });
    }

    if (phoneId && !/^\d+$/.test(phoneId)) {
      ctx.addIssue({
        code: "custom",
        message: "Phone number ID must be numeric (from Meta API Setup)",
        path: ["whatsapp_phone_number_id"],
      });
    }

    if (data.whatsapp_enabled && !phoneId) {
      ctx.addIssue({
        code: "custom",
        message: "Phone number ID is required when WhatsApp is enabled",
        path: ["whatsapp_phone_number_id"],
      });
    }

    if (data.whatsapp_enabled && !wabaId) {
      ctx.addIssue({
        code: "custom",
        message:
          "Business account ID (WABA) is required when WhatsApp is enabled",
        path: ["whatsapp_business_account_id"],
      });
    }
  });

const permissionPart = (label) =>
  z
    .string()
    .trim()
    .min(2, `${label} is required`)
    .regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/, `${label}: lowercase letters, digits, _ and dots only`);

// Backend contract: POST /admin/permissions { resource, action, scope, category?, description? }
export const permissionCreateSchema = z.object({
  resource: permissionPart("Resource").refine((v) => !v.includes("."), "Resource cannot contain dots"),
  action: permissionPart("Action"),
  scope: z.enum(["any", "own", "assigned"]),
  category: z.string().optional(),
  description: z.string().optional().or(z.literal("")),
});

export const invoiceCustomerQuickSchema = z.object({
  display_name: requiredString("Customer name"),
  customer_type: z.enum(["individual", "business"]).default("individual"),
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
  gender: z.string().optional().or(z.literal("")),
  date_of_birth: z.string().optional().or(z.literal("")),
  age: optionalAgeSchema,
  city: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  billing_address_line1: z.string().optional().or(z.literal("")),
  billing_address_line2: z.string().optional().or(z.literal("")),
  billing_city: z.string().optional().or(z.literal("")),
  billing_state: z.string().optional().or(z.literal("")),
  billing_state_id: z.string().optional().or(z.literal("")),
  billing_city_id: z.string().optional().or(z.literal("")),
  billing_pincode: z.string().optional().or(z.literal("")),
}).superRefine(requireEmailOrPhone());

export const customerListModalSchema = z.object({
  display_name: requiredString("Display name"),
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
  mobile: optionalPhoneSchema,
}).superRefine(requireEmailOrPhone({ phones: ["phone", "mobile"] }));
export { instagramIntegrationSchema } from "./instagram";
