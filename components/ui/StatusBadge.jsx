/**
 * StatusBadge — one registry for appointment, invoice, lead, verification, doctor, boolean.
 */

'use client';

import { Chip } from '@/lib/heroui';
import {
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  Circle,
  ShieldOff,
  FileText,
} from '@/lib/icons';

const statusConfig = {
  // Appointment
  pending: { color: 'warning', icon: Clock, label: 'Pending' },
  confirmed: { color: 'success', icon: CheckCircle, label: 'Confirmed' },
  completed: { color: 'primary', icon: CheckCircle, label: 'Completed' },
  cancelled: { color: 'danger', icon: XCircle, label: 'Cancelled' },
  canceled: { color: 'danger', icon: XCircle, label: 'Cancelled' },
  rescheduled: { color: 'secondary', icon: AlertCircle, label: 'Rescheduled' },
  invoiced: { color: 'secondary', icon: FileText, label: 'Invoiced' },
  no_show: { color: 'danger', icon: ShieldOff, label: 'No show' },

  // Invoice
  draft: { color: 'default', icon: Circle, label: 'Draft' },
  sent: { color: 'primary', icon: FileText, label: 'Sent' },
  paid: { color: 'success', icon: CheckCircle, label: 'Paid' },
  partially_paid: { color: 'warning', icon: Clock, label: 'Partially paid' },
  overdue: { color: 'danger', icon: AlertCircle, label: 'Overdue' },
  void: { color: 'default', icon: ShieldOff, label: 'Void' },
  refunded: { color: 'secondary', icon: AlertCircle, label: 'Refunded' },

  // Lead
  new: { color: 'primary', icon: Circle, label: 'New' },
  contacted: { color: 'secondary', icon: Clock, label: 'Contacted' },
  qualified: { color: 'success', icon: CheckCircle, label: 'Qualified' },
  converted: { color: 'success', icon: CheckCircle, label: 'Converted' },
  lost: { color: 'danger', icon: XCircle, label: 'Lost' },

  // Verification / doctor
  approved: { color: 'success', icon: CheckCircle, label: 'Approved' },
  rejected: { color: 'danger', icon: XCircle, label: 'Rejected' },
  under_review: { color: 'warning', icon: Clock, label: 'Under review' },
  submitted: { color: 'primary', icon: FileText, label: 'Submitted' },
  unverified: { color: 'default', icon: Circle, label: 'Unverified' },
  verified: { color: 'success', icon: CheckCircle, label: 'Verified' },
  published: { color: 'success', icon: CheckCircle, label: 'Published' },
  unpublished: { color: 'default', icon: Circle, label: 'Unpublished' },

  // Marketplace: orders, payments, lab bookings, partners, settlements
  pending_payment: { color: 'warning', icon: Clock, label: 'Awaiting payment' },
  fulfilled: { color: 'primary', icon: CheckCircle, label: 'Fulfilled' },
  expired: { color: 'default', icon: XCircle, label: 'Expired' },
  unpaid: { color: 'warning', icon: Clock, label: 'Unpaid' },
  due: { color: 'warning', icon: Clock, label: 'Due at collection' },
  partially_refunded: { color: 'secondary', icon: AlertCircle, label: 'Partially refunded' },
  created: { color: 'default', icon: Circle, label: 'Created' },
  succeeded: { color: 'success', icon: CheckCircle, label: 'Succeeded' },
  failed: { color: 'danger', icon: XCircle, label: 'Failed' },
  initiated: { color: 'warning', icon: Clock, label: 'Initiated' },
  scheduled: { color: 'primary', icon: Clock, label: 'Scheduled' },
  // Coin vouchers
  paused: { color: 'warning', icon: Clock, label: 'Paused' },
  revoked: { color: 'danger', icon: XCircle, label: 'Revoked' },
  exhausted: { color: 'secondary', icon: CheckCircle, label: 'Fully claimed' },
  queued: { color: 'warning', icon: Clock, label: 'Queued' },
  agent_assigned: { color: 'secondary', icon: CheckCircle, label: 'Agent assigned' },
  customer_unavailable: { color: 'danger', icon: AlertCircle, label: 'Customer unavailable' },
  sample_collected: { color: 'success', icon: CheckCircle, label: 'Sample collected' },
  sample_rejected: { color: 'danger', icon: XCircle, label: 'Sample rejected' },
  in_processing: { color: 'secondary', icon: Clock, label: 'In processing' },
  report_partial: { color: 'warning', icon: FileText, label: 'Partial report' },
  report_ready: { color: 'success', icon: FileText, label: 'Report ready' },
  offboarded: { color: 'default', icon: ShieldOff, label: 'Offboarded' },
  open: { color: 'warning', icon: Clock, label: 'Open' },

  // User / boolean
  active: { color: 'success', icon: CheckCircle, label: 'Active' },
  inactive: { color: 'default', icon: Circle, label: 'Inactive' },
  suspended: { color: 'danger', icon: XCircle, label: 'Suspended' },
  true: { color: 'success', icon: CheckCircle, label: 'Yes' },
  false: { color: 'default', icon: XCircle, label: 'No' },
};

export default function StatusBadge({
  status,
  size = 'sm',
  showIcon = true,
  className = '',
  label,
}) {
  const normalizedStatus = String(status ?? '')
    .toLowerCase()
    .replace(/\s+/g, '_');
  const config = statusConfig[normalizedStatus] || {
    color: 'default',
    icon: Circle,
    label: label || status || 'Unknown',
  };

  const Icon = config.icon;

  return (
    <Chip
      size={size}
      color={config.color}
      variant="flat"
      startContent={showIcon ? <Icon className="w-3.5 h-3.5" /> : null}
      classNames={{
        content: 'capitalize font-medium',
      }}
      className={className}
    >
      {label || config.label}
    </Chip>
  );
}
