'use client';

import { useSelector } from 'react-redux';
import { canReadAppointments, hasPermission, PERMISSIONS } from '@/utils/permissions';
import { formatDate } from '@/utils/dateFormatters';
import { formatCoins } from '@/utils/invoice/coinCalculations';
import { toCoinNumber } from '@/utils/wallet';
import { InvoiceSection, EntityLink } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';

/**
 * Compact customer + dates overview for invoice detail view.
 */
export default function InvoiceDetailOverview({ invoice, isOverdue = false, coinBalance }) {
  const authUser = useSelector((st) => st.auth.user);
  const hrefFor = useEntityHref();
  if (!invoice) return null;
  const canEditCustomer = hasPermission(authUser, PERMISSIONS.CUSTOMER_UPDATE);
  const canViewUser = hasPermission(authUser, PERMISSIONS.USER_READ_ANY);
  const canViewAppointment = canReadAppointments(authUser);

  const address =
    typeof invoice.customer_address === 'string'
      ? invoice.customer_address
      : invoice.customer_address
        ? JSON.stringify(invoice.customer_address)
        : null;

  const customerHref =
    invoice.customer_id && canEditCustomer
      ? `/customers/${invoice.customer_id}/edit`
      : invoice.user_id && canViewUser
        ? `/users/${invoice.user_id}`
        : null;

  const appointmentHref =
    invoice.appointment_id && canViewAppointment
      ? `/appointments/${invoice.appointment_id}`
      : null;
  const doctorName = invoice.doctor_name || null;
  const doctorSpecializations = Array.isArray(invoice.doctor_specializations)
    ? invoice.doctor_specializations.filter(Boolean).join(', ')
    : '';

  return (
    <InvoiceSection title="Overview" compact>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
        <div className="min-w-0">
          <p className="text-xs text-gray-500 uppercase tracking-wide">Customer</p>
          <EntityLink href={customerHref} className="font-semibold truncate block">
            {invoice.customer_name || 'N/A'}
          </EntityLink>
          {invoice.customer_age != null && (
            <p className="text-xs text-gray-600">Age {invoice.customer_age} years</p>
          )}
          {(invoice.customer_email || invoice.customer_phone) && (
            <p className="text-xs text-gray-600 truncate">
              {[invoice.customer_email, invoice.customer_phone].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        {appointmentHref && (
          <div className="min-w-0">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Appointment</p>
            <EntityLink href={appointmentHref} mono>
              {invoice.appointment_id}
            </EntityLink>
          </div>
        )}
        {doctorName && (
          <div className="min-w-0">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Attending doctor</p>
            <EntityLink href={hrefFor('doctor_profiles', invoice.doctor_user_id)} className="font-medium truncate block">
              {doctorName}
            </EntityLink>
            {doctorSpecializations && (
              <p className="text-xs text-gray-600 truncate">{doctorSpecializations}</p>
            )}
          </div>
        )}
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-wide">Invoice date</p>
          <p className="font-medium">{formatDate(invoice.invoice_date)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-wide">Due date</p>
          <p className={`font-medium ${isOverdue ? 'text-danger' : ''}`}>
            {formatDate(invoice.due_date)}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-wide">Terms</p>
          <p className="font-medium">{invoice.payment_terms || 'N/A'}</p>
        </div>
        {invoice.email_attempt_count > 0 && (
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Email attempts</p>
            <p className="font-medium">{invoice.email_attempt_count}</p>
          </div>
        )}
        {coinBalance !== undefined && (
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Coin balance</p>
            <p className="font-medium text-warning-700">{formatCoins(toCoinNumber(coinBalance))}</p>
          </div>
        )}
        {address && (
          <div className="sm:col-span-2 lg:col-span-4 min-w-0">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Address</p>
            <p className="text-sm text-gray-700 break-words">{address}</p>
          </div>
        )}
      </div>
    </InvoiceSection>
  );
}
