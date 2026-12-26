'use client'

import { Divider } from '@/lib/heroui'
import { Calendar, Clock, User, Mail, Phone, Copy } from '@/lib/icons'
import { toast } from 'react-hot-toast'
import { DetailRow, EntityLink, StatusBadge } from '@/components/ui'
import ConsultationJoinCard from '@/components/consultation/ConsultationJoinCard'
import { useGetConsultationQuery } from '@/redux/services/api'
import useEntityHref from '@/hooks/useEntityHref'
import { formatDate, formatTime } from '@/utils/dateFormatters'
import { isOnlineConsultation } from '@/utils/consultationJoinWindow'
import {
  copyText,
  getClinicName,
  getDoctorName,
  getFeeLabel,
  getModeLabel,
  getPatientEmail,
  getPatientName,
  getPatientPhone,
  getPaymentSummary,
  getServiceName,
  shortAppointmentId,
} from '../utils'

function ConsultationJoinCardSection({ appointment }) {
  const { data: consultation } = useGetConsultationQuery(appointment.id, {
    skip: !appointment?.id,
  })

  return (
    <ConsultationJoinCard
      appointment={appointment}
      consultation={consultation}
      variant="detail"
    />
  )
}

/**
 * Shared appointment detail body for hub page (and optional modals).
 */
export default function AppointmentDetailBody({ appointment }) {
  const hrefFor = useEntityHref()
  if (!appointment) return null

  const patientName = getPatientName(appointment) || '—'
  const email = getPatientEmail(appointment)
  const phone = getPatientPhone(appointment)
  const fee = getFeeLabel(appointment)
  const clinicName = getClinicName(appointment)
  const patientId = appointment.user_id || appointment.user?.id
  const doctorId = appointment.doctor_id || appointment.doctor?.id || appointment.doctor_user_id
  const serviceId = appointment.service_id || appointment.service?.id
  const invoiceId = appointment.invoice_id

  const handleCopyId = async () => {
    const ok = await copyText(appointment.id)
    if (ok) toast.success('Appointment ID copied')
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={appointment.status} />
        <StatusBadge
          status={appointment.consultation_mode === 'online' ? 'submitted' : 'inactive'}
          label={getModeLabel(appointment.consultation_mode)}
          showIcon={false}
        />
      </div>

      <div>
        <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">
          Patient
        </h4>
        <div className="space-y-3">
          <DetailRow
            icon={<User className="h-4 w-4" />}
            label="Name"
            value={
              <EntityLink href={hrefFor('users', patientId)}>
                {patientName}
              </EntityLink>
            }
          />
          {email ? (
            <DetailRow icon={<Mail className="h-4 w-4" />} label="Email" value={email} />
          ) : null}
          {phone ? (
            <DetailRow icon={<Phone className="h-4 w-4" />} label="Phone" value={phone} />
          ) : null}
          {appointment.patient_info?.age != null && (
            <DetailRow label="Age" value={`${appointment.patient_info.age} years`} />
          )}
          {appointment.booked_for_other ? (
            <p className="text-xs text-gray-500">Booked for someone else</p>
          ) : null}
        </div>
      </div>

      <Divider />

      <div>
        <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">
          Visit
        </h4>
        <div className="space-y-3">
          <DetailRow
            label="Appointment ID"
            value={
              <button
                type="button"
                onClick={handleCopyId}
                className="inline-flex min-h-11 items-center gap-1.5 font-mono text-xs text-gray-700 hover:text-primary-700"
                aria-label="Copy appointment ID"
              >
                {shortAppointmentId(appointment.id)}
                <Copy className="h-3 w-3 opacity-60" />
              </button>
            }
          />
          <DetailRow
            icon={<Calendar className="h-4 w-4" />}
            label="Date"
            value={formatDate(
              appointment.appointment_date || appointment.preferred_date
            )}
          />
          <DetailRow
            icon={<Clock className="h-4 w-4" />}
            label="Time"
            value={formatTime(
              appointment.appointment_time || appointment.preferred_time
            )}
          />
          <DetailRow
            label="Service"
            value={
              <EntityLink href={hrefFor('services', serviceId)}>
                {getServiceName(appointment) || '—'}
              </EntityLink>
            }
          />
          <DetailRow
            label="Doctor"
            value={
              <EntityLink href={hrefFor('doctor_profiles', doctorId)}>
                {getDoctorName(appointment) || '—'}
              </EntityLink>
            }
          />
          <DetailRow label="Clinic" value={clinicName || '—'} />
          <DetailRow label="Fee preview" value={fee || '—'} />
        </div>
      </div>

      <Divider />

      <div>
        <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">
          Payment
        </h4>
        <DetailRow
          label="Status"
          value={
            appointment.invoice_number ? (
              <EntityLink href={hrefFor('invoices', invoiceId)}>
                {getPaymentSummary(appointment)}
                {appointment.invoice_status
                  ? ` · ${appointment.invoice_status}`
                  : ''}
              </EntityLink>
            ) : (
              getPaymentSummary(appointment)
            )
          }
        />
      </div>

      {appointment.special_notes ? (
        <>
          <Divider />
          <div>
            <h4 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gray-500">
              Notes
            </h4>
            <p className="rounded-lg bg-gray-50 p-3 text-gray-700 whitespace-pre-wrap break-words">
              {appointment.special_notes}
            </p>
          </div>
        </>
      ) : null}

      {isOnlineConsultation(appointment) ? (
        <>
          <Divider />
          <div>
            <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">
              Consultation
            </h4>
            <ConsultationJoinCardSection appointment={appointment} />
          </div>
        </>
      ) : null}

      <div className="space-y-1 border-t border-gray-100 pt-4 text-xs text-gray-400">
        <p className="font-mono break-all">Full ID: {appointment.id}</p>
        {appointment.created_at ? (
          <p>
            Created{' '}
            {new Date(appointment.created_at).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </p>
        ) : null}
      </div>
    </div>
  )
}
