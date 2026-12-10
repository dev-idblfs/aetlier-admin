/**
 * CSV export column catalogs for admin lists.
 * Keys must match the backend registries (`*_EXPORT_COLUMNS`); unknown keys get a 400.
 * Columns marked `basic` are pre-selected (name, email, phone, date of birth;
 * for users, the Meta audience fields).
 */

const BASIC_CONTACT_COLUMNS = [
  { key: "name", label: "Name", basic: true },
  { key: "email", label: "Email", basic: true },
  { key: "phone", label: "Phone", basic: true },
  { key: "date_of_birth", label: "Date of Birth", basic: true },
];

export const LEAD_EXPORT_COLUMNS = [
  ...BASIC_CONTACT_COLUMNS,
  { key: "gender", label: "Gender" },
  { key: "city", label: "City" },
  { key: "source", label: "Source" },
  { key: "status", label: "Status" },
  { key: "interest", label: "Interest" },
  { key: "notes", label: "Notes" },
  { key: "scheduled_call_at", label: "Scheduled Call" },
  { key: "created_at", label: "Captured At" },
];

export const APPOINTMENT_EXPORT_COLUMNS = [
  ...BASIC_CONTACT_COLUMNS,
  { key: "age", label: "Age" },
  { key: "gender", label: "Gender" },
  { key: "city", label: "City" },
  { key: "appointment_id", label: "Appointment ID" },
  { key: "service", label: "Service" },
  { key: "doctor", label: "Doctor" },
  { key: "consultation_mode", label: "Mode" },
  { key: "date", label: "Date" },
  { key: "time", label: "Time" },
  { key: "status", label: "Status" },
  { key: "invoice_number", label: "Invoice" },
  { key: "created_at", label: "Booked At" },
];

// Users export is a Meta (Facebook) value-based Custom Audience file: the CSV
// header is the `key` (Meta identifier). Not stored, so omitted: madid, zip.
// `basic` = the audience fields, pre-selected; the rest are admin extras.
export const USER_EXPORT_COLUMNS = [
  { key: "email", label: "Email (email)", basic: true },
  { key: "phone", label: "Phone (phone)", basic: true },
  { key: "fn", label: "First name (fn)", basic: true },
  { key: "ln", label: "Last name (ln)", basic: true },
  { key: "ct", label: "City (ct)", basic: true },
  { key: "st", label: "State (st)", basic: true },
  { key: "country", label: "Country (country)", basic: true },
  { key: "dob", label: "Date of birth (dob)", basic: true },
  { key: "doby", label: "Birth year (doby)", basic: true },
  { key: "gen", label: "Gender (gen)", basic: true },
  { key: "age", label: "Age (age)", basic: true },
  { key: "uid", label: "User ID (uid)", basic: true },
  { key: "value", label: "Lifetime paid value (value)", basic: true },
  { key: "name", label: "Full name" },
  { key: "user_type", label: "User Type" },
  { key: "roles", label: "Roles" },
  { key: "is_active", label: "Active" },
  { key: "email_verified", label: "Email Verified" },
  { key: "phone_verified", label: "Phone Verified" },
  { key: "created_at", label: "Joined At" },
];

export const basicColumnKeys = (columns) =>
  columns.filter((col) => col.basic).map((col) => col.key);

/** Lab-test orders (`GET /admin/orders/export`) — keys mirror ORDER_EXPORT_COLUMNS in dx_booking_service. */
export const ORDER_EXPORT_COLUMNS = [
  { key: "order_number", label: "Order number", basic: true },
  { key: "created_at", label: "Placed at", basic: true },
  { key: "status", label: "Order status", basic: true },
  { key: "payment_state", label: "Payment", basic: true },
  { key: "payment_preference", label: "Pay by" },
  { key: "name", label: "Customer", basic: true },
  { key: "phone", label: "Phone", basic: true },
  { key: "email", label: "Email" },
  { key: "items", label: "Tests", basic: true },
  { key: "grand_total", label: "Total", basic: true },
  { key: "amount_paid", label: "Paid", basic: true },
  { key: "amount_refunded", label: "Refunded" },
  { key: "partner", label: "Lab", basic: true },
  { key: "mode", label: "Mode" },
  { key: "slot", label: "Slot", basic: true },
  { key: "booking_status", label: "Booking status", basic: true },
  { key: "pincode", label: "PIN code" },
  { key: "source_channel", label: "Channel" },
];
