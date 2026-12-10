/**
 * Closed value sets mirrored from backend StrEnums (app/models/enums/*).
 * Keep in sync when an enum changes — the API rejects unknown values.
 */

export const PARTNER_STATUSES = ['draft', 'under_review', 'active', 'suspended', 'offboarded'];

/** Allowed manual status moves (backend PARTNER_LIFECYCLE; activation also needs missing_requirements empty). */
export const PARTNER_STATUS_ACTIONS = {
    draft: ['under_review', 'offboarded'],
    under_review: ['active', 'draft', 'offboarded'],
    active: ['suspended', 'offboarded'],
    suspended: ['active', 'offboarded'],
    offboarded: [],
};

export const PARTNER_DOCUMENT_TYPES = [
    'pan_card',
    'gst_certificate',
    'cancelled_cheque',
    'clinical_establishment_registration',
    'nabl_certificate',
    'biomedical_waste_authorization',
    'partner_agreement',
    'data_processing_agreement',
    'other',
];
export const PARTNER_DOCUMENT_LABELS = {
    pan_card: 'PAN card',
    gst_certificate: 'GST certificate',
    nabl_certificate: 'NABL certificate',
    data_processing_agreement: 'Data processing agreement (DPA)',
};
export const PARTNER_CONTACT_ROLES = ['operations', 'finance', 'escalation', 'grievance', 'technical'];
export const ACCREDITATION_BODIES = ['NABL', 'CAP', 'ISO15189', 'NABH'];
export const COMMISSION_MODELS = ['percent_of_price', 'partner_cost'];
export const COMMISSION_MODEL_LABELS = {
    percent_of_price: 'Commission % of selling price',
    partner_cost: 'Pay partner cost per test',
};
export const FULFILLMENT_MODES = ['home_collection', 'centre_visit'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CATALOG_ITEM_TYPES = ['test', 'package'];
export const GENDER_ELIGIBILITY = ['any', 'male', 'female'];
export const DX_TAG_TYPES = ['condition', 'organ', 'lifestyle'];
export const CONTENT_BLOCK_KINDS = ['overview', 'why', 'who', 'results', 'risks', 'preparation', 'custom'];

export const ORDER_STATUSES = ['pending_payment', 'confirmed', 'fulfilled', 'cancelled', 'expired'];
export const ORDER_PAYMENT_STATES = ['unpaid', 'due', 'partially_paid', 'paid', 'partially_refunded', 'refunded'];
export const ORDER_CANCEL_REASONS = [
    'customer_request',
    'payment_not_received',
    'partner_unavailable',
    'customer_unreachable',
    'sample_issue',
    'duplicate',
    'other',
];
export const ORDER_QUEUES = [
    { key: '', label: 'All orders' },
    { key: 'needs_assignment', label: 'Needs assignment' },
    { key: 'today', label: "Today's collections" },
    { key: 'awaiting_report', label: 'Awaiting report' },
    { key: 'sla_breached', label: 'SLA breached' },
    { key: 'refund_pending', label: 'Refunds pending' },
    { key: 'unpaid', label: 'Unpaid' },
];

export const DX_BOOKING_STATUSES = [
    'scheduled',
    'agent_assigned',
    'customer_unavailable',
    'sample_collected',
    'sample_rejected',
    'in_processing',
    'report_partial',
    'report_ready',
    'completed',
    'cancelled',
];

/**
 * Manual booking moves staff may make (backend DX_BOOKING_LIFECYCLE ∩ MANUAL_TARGETS).
 * agent_assigned is set via "Assign agent"; report_* via report upload; cancel via the order.
 */
export const DX_BOOKING_MANUAL_ACTIONS = {
    scheduled: ['sample_collected', 'customer_unavailable'],
    agent_assigned: ['sample_collected', 'customer_unavailable'],
    customer_unavailable: [],
    sample_collected: ['in_processing', 'sample_rejected'],
    sample_rejected: [],
    in_processing: ['sample_rejected'],
    report_partial: [],
    report_ready: ['completed'],
    completed: [],
    cancelled: [],
};

export const OFFLINE_PAYMENT_METHODS = ['cash', 'offline_upi', 'bank_transfer', 'card', 'other'];
export const PAYMENT_STATUSES = ['created', 'pending', 'succeeded', 'failed', 'expired', 'cancelled'];
export const SETTLEMENT_BATCH_STATUSES = ['open', 'paid', 'cancelled'];
