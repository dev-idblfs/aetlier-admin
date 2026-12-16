/**
 * CSV column catalogues for the service and category import/export.
 *
 * `key` is the CSV header and must match the backend registries in
 * aetlier-backend/app/services/catalog_csv_service.py (SERVICE_HEADERS and
 * CATEGORY_HEADERS). An unknown key is refused by the API. Columns marked
 * `basic` are pre-selected in the export dialog.
 */

const faqColumns = Array.from({ length: 10 }, (_, i) => [
  { key: `faq_${i + 1}_question`, label: `FAQ ${i + 1} question` },
  { key: `faq_${i + 1}_answer`, label: `FAQ ${i + 1} answer` },
]).flat();

export const SERVICE_EXPORT_COLUMNS = [
  { key: "id", label: "ID (leave blank to create)", basic: true },
  { key: "name", label: "Name", basic: true },
  { key: "slug", label: "Slug", basic: true },
  { key: "category_slug", label: "Category slug", basic: true },
  { key: "description", label: "Description", basic: true },
  { key: "duration_minutes", label: "Duration (minutes)", basic: true },
  { key: "base_price", label: "Base price (MRP)" },
  { key: "selling_price", label: "Selling price", basic: true },
  { key: "is_active", label: "Active" },
  { key: "is_published", label: "Published" },
  { key: "is_bookable_online", label: "Bookable online" },
  { key: "prepay_required", label: "Prepayment required" },
  { key: "session_count", label: "Typical sessions" },
  { key: "sort_order", label: "Display order" },
  { key: "headline", label: "Page heading (H1)" },
  { key: "intro", label: "Intro paragraph" },
  { key: "seo_title", label: "SEO title" },
  { key: "seo_description", label: "Meta description" },
  { key: "keywords", label: "Keywords (|)" },
  { key: "highlights", label: "Key benefits (|)" },
  { key: "image_url", label: "Cover image URL" },
  { key: "gallery", label: "Gallery URLs (|)" },
  ...faqColumns,
];

export const CATEGORY_EXPORT_COLUMNS = [
  { key: "id", label: "ID (leave blank to create)", basic: true },
  { key: "name", label: "Name", basic: true },
  { key: "slug", label: "Slug", basic: true },
  { key: "parent_slug", label: "Parent slug" },
  { key: "description", label: "Description", basic: true },
  { key: "icon", label: "Icon" },
  { key: "color", label: "Colour" },
  { key: "is_active", label: "Active" },
  { key: "sort_order", label: "Display order" },
  { key: "image_url", label: "Banner image URL" },
  { key: "headline", label: "Page heading (H1)" },
  { key: "intro", label: "Intro paragraph" },
  { key: "seo_title", label: "SEO title" },
  { key: "seo_description", label: "Meta description" },
  { key: "keywords", label: "Keywords (|)" },
  ...faqColumns,
];
