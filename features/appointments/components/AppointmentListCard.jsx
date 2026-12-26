'use client'

import {
  Button,
  Chip,
  Card as HeroCard,
  CardBody,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Divider,
  Checkbox,
} from '@/lib/heroui'
import { MoreVertical } from '@/lib/icons'
import { EntityLink, StatusBadge } from '@/components/ui'
import useEntityHref from '@/hooks/useEntityHref'
import { formatDate, formatTime } from '@/utils/dateFormatters'
import {
  getDoctorName,
  getPaymentSummary,
  shortAppointmentId,
} from '../utils'

/**
 * Mobile list card for appointments — compact, no join chrome.
 */
export default function AppointmentListCard({
  appointment,
  actions = [],
  selectable = false,
  isSelected = false,
  onSelect,
}) {
  const apt = appointment
  const hrefFor = useEntityHref()
  const canSelect = selectable
  const patientId = apt.user_id || apt.user?.id
  const doctorId = apt.doctor_id || apt.doctor?.id || apt.doctor_user_id

  return (
    <HeroCard className={`overflow-hidden ${isSelected ? 'ring-2 ring-primary-500' : ''}`}>
      <CardBody className="p-4">
        <div className="flex items-start justify-between gap-3">
          {canSelect ? (
            <div className="flex min-h-11 min-w-8 shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
              <Checkbox
                isSelected={isSelected}
                onValueChange={onSelect}
                aria-label={`Select appointment ${apt.id}`}
              />
            </div>
          ) : null}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <EntityLink href={hrefFor('users', patientId)}>
                {apt.patient_info?.full_name || apt.user?.name || 'N/A'}
              </EntityLink>
              <StatusBadge status={apt.status} />
              {apt.consultation_mode === 'online' ? (
                <Chip size="sm" color="secondary" variant="flat">
                  Online
                </Chip>
              ) : null}
            </div>
            <p className="text-xs text-gray-400 font-mono">
              {shortAppointmentId(apt.id)}
            </p>
          </div>
          {actions.length > 0 ? (
            <Dropdown>
              <DropdownTrigger>
                <Button variant="light" isIconOnly size="sm" className="min-h-11 min-w-11 shrink-0 -mr-2 -mt-2" aria-label="More actions">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownTrigger>
              <DropdownMenu aria-label="Actions">
                {actions.map((action, index) => (
                  <DropdownItem
                    key={action.key || index}
                    color={action.color || (action.danger ? 'danger' : 'default')}
                    className={
                      action.danger || action.color === 'danger' ? 'text-danger' : undefined
                    }
                    startContent={action.icon}
                    onPress={() => action.onClick?.()}
                  >
                    {action.label}
                  </DropdownItem>
                ))}
              </DropdownMenu>
            </Dropdown>
          ) : null}
        </div>

        <Divider className="my-3" />

        <div className="grid grid-cols-1 gap-3 text-sm min-[420px]:grid-cols-2 [&>div]:min-w-0">
          <div>
            <p className="text-gray-500">Service</p>
            <EntityLink href={hrefFor('services', apt.service_id || apt.service?.id)}>
              {apt.service_name || apt.service?.name || 'N/A'}
            </EntityLink>
          </div>
          <div>
            <p className="text-gray-500">Doctor</p>
            <EntityLink href={hrefFor('doctor_profiles', doctorId)}>
              {getDoctorName(apt) || '—'}
            </EntityLink>
          </div>
          <div>
            <p className="text-gray-500">When</p>
            <p className="font-medium text-gray-900 break-words">
              {formatDate(apt.appointment_date || apt.preferred_date)}
              {' · '}
              {formatTime(apt.appointment_time || apt.preferred_time)}
            </p>
          </div>
          <div>
            <p className="text-gray-500">Payment</p>
            <p className="font-medium text-gray-900 truncate">{getPaymentSummary(apt)}</p>
          </div>
        </div>
      </CardBody>
    </HeroCard>
  )
}
