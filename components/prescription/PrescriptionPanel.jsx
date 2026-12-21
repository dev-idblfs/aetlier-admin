'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { Button, Input, Textarea, Spinner, Select, SelectItem, SuggestInput, Switch } from '@/lib/heroui'
import { toast } from 'react-hot-toast'
import { Copy, FileText, Plus, Save, Send, Trash2 } from '@/lib/icons'
import {
  useCreatePrescriptionMutation,
  useGetAppointmentPrescriptionsQuery,
  useSendPrescriptionMutation,
  useUpdateAppointmentMutation,
  useUpdatePrescriptionMutation,
} from '@/redux/services/api'
import { hasAnyPermission, hasPermission, PERMISSIONS } from '@/utils/permissions'
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard'

const MEAL_OPTIONS = [
  { key: 'after_food', label: 'After food' },
  { key: 'before_food', label: 'Before food' },
  { key: 'with_food', label: 'With food' },
  { key: 'any', label: 'Any time' },
]

const FREQ_CHIPS = [
  'Morning - 1 Tab',
  'Afternoon - 1 Tab',
  'Evening - 1 Tab',
  'Night - 1 Tab',
]

const DURATION_OPTIONS = [
  '3 days',
  '5 days',
  '7 days',
  '10 days',
  '14 days',
  '30 days',
  'As advised',
]

const REFILL_OPTIONS = [
  { key: '0', label: '0 — none' },
  { key: '1', label: '1 refill' },
  { key: '2', label: '2 refills' },
  { key: '3', label: '3 refills' },
]

const ALLERGY_OPTIONS = [
  { key: 'NKDA', label: 'NKDA (no known drug allergies)' },
  { key: 'Penicillin', label: 'Penicillin' },
  { key: 'Sulfa', label: 'Sulfa' },
  { key: 'Aspirin / NSAIDs', label: 'Aspirin / NSAIDs' },
  { key: 'Other', label: 'Other (specify)' },
]

const FOLLOW_UP_OPTIONS = [
  'Review in 3 days',
  'Review in 7 days',
  'Review in 14 days',
  'Review in 1 month',
  'As needed (PRN)',
]

const STORAGE_OPTIONS = [
  'Store in a cool, dry place',
  'Protect from light',
  'Refrigerate (2–8°C)',
  'No special storage',
]

const FORM_PRESETS = [
  {
    key: 'oral_tablet',
    label: 'Oral tablet',
    tags: 'ORAL, TABLET',
    description: 'Oral tablet',
  },
  {
    key: 'oral_capsule',
    label: 'Oral capsule',
    tags: 'ORAL, CAPSULE',
    description: 'Oral capsule',
  },
  {
    key: 'topical_cream',
    label: 'Topical cream',
    tags: 'TOPICAL, CREAM',
    description: 'Topical cream',
  },
  {
    key: 'topical_gel',
    label: 'Topical gel / serum',
    tags: 'TOPICAL, GEL',
    description: 'Topical gel / serum',
  },
  {
    key: 'injectable',
    label: 'Injectable',
    tags: 'INJECTABLE',
    description: 'Injectable',
  },
]

const QUANTITY_OPTIONS = [
  'As directed',
  '10 tablets',
  '15 tablets',
  '20 tablets',
  '30 tablets',
  '1 tube',
  '1 bottle',
]

const DEFAULT_STORAGE = STORAGE_OPTIONS[0]
const DEFAULT_DURATION = '5 days'
const DEFAULT_QUANTITY = QUANTITY_OPTIONS[0]
const DEFAULT_FORM = FORM_PRESETS[0]

const newRowKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`

const emptyItem = () => ({
  _key: newRowKey(),
  medicine_name: '',
  dosage: '',
  frequency: '',
  duration: DEFAULT_DURATION,
  instructions: '',
  meal_timing: 'after_food',
  quantity: DEFAULT_QUANTITY,
  refills: '0',
  storage: DEFAULT_STORAGE,
  description: DEFAULT_FORM.description,
  form_tags: DEFAULT_FORM.tags,
  form_preset: DEFAULT_FORM.key,
})

function inferFormPreset(formTags, description) {
  const normalized = String(formTags || '')
    .toUpperCase()
    .replace(/\s+/g, '')
  const match = FORM_PRESETS.find((preset) => {
    const presetNorm = preset.tags.replace(/\s+/g, '')
    return normalized === presetNorm || description === preset.description
  })
  return match?.key || DEFAULT_FORM.key
}

function mapItemFromApi(item) {
  const formTags = Array.isArray(item.form_tags)
    ? item.form_tags.join(', ')
    : item.form_tags || DEFAULT_FORM.tags
  const description = item.description || DEFAULT_FORM.description
  return {
    _key: item.id || newRowKey(),
    medicine_name: item.medicine_name || '',
    dosage: item.dosage || '',
    frequency: item.frequency || '',
    duration: item.duration || DEFAULT_DURATION,
    instructions: item.instructions || '',
    meal_timing: item.meal_timing || 'after_food',
    quantity: item.quantity || DEFAULT_QUANTITY,
    refills:
      item.refills === 0 || item.refills ? String(item.refills) : '0',
    storage: item.storage || DEFAULT_STORAGE,
    description,
    form_tags: formTags,
    form_preset: inferFormPreset(formTags, description),
  }
}

function pickActivePrescription(list) {
  if (!Array.isArray(list) || list.length === 0) return null
  const draft = list.find((rx) => rx.status === 'draft')
  if (draft) return draft
  const sent = list.find((rx) => rx.status === 'sent')
  return sent || list[0]
}

function linesToText(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join('\n')
  return value || ''
}

function textToLines(value) {
  return String(value || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Editor state for a prescription (or a blank one). Pure: used to load and to detect edits. */
function formStateFromRx(rx) {
  if (!rx) {
    return {
      diagnosis: '', symptoms: '', medicalHistory: '', investigations: '', advice: '',
      followUp: '', notes: '', allergies: 'NKDA', allergyOther: '', dispenseAsWritten: true,
      items: [emptyItem()],
    }
  }
  const savedAllergy = (rx.allergies || 'NKDA').trim() || 'NKDA'
  const known = ALLERGY_OPTIONS.some((opt) => opt.key !== 'Other' && opt.key === savedAllergy)
  return {
    diagnosis: rx.diagnosis || '',
    symptoms: rx.symptoms || '',
    medicalHistory: rx.medical_history || '',
    investigations: linesToText(rx.investigations),
    advice: linesToText(rx.advice),
    followUp: rx.follow_up || '',
    notes: rx.notes || '',
    allergies: known ? savedAllergy : 'Other',
    allergyOther: known ? '' : savedAllergy,
    dispenseAsWritten:
      rx.dispense_as_written === undefined || rx.dispense_as_written === null
        ? true
        : Boolean(rx.dispense_as_written),
    items: rx.items?.length ? rx.items.map(mapItemFromApi) : [emptyItem()],
  }
}

/** Comparable form state; row keys are UI-only. */
function snapshotOf(state) {
  return JSON.stringify({
    ...state,
    items: state.items.map(({ _key, ...rest }) => rest),
  })
}

export default function PrescriptionPanel({
  appointmentId,
  appointmentStatus,
  doctorUserId,
  autoFocus: _autoFocus = false,
}) {
  const user = useSelector((s) => s.auth.user)
  const canCreate = hasPermission(user, PERMISSIONS.PRESCRIPTION_CREATE_OWN)
  const canSend = hasPermission(user, PERMISSIONS.PRESCRIPTION_SEND_OWN)
  const canReadAny = hasPermission(user, PERMISSIONS.PRESCRIPTION_READ_ANY)
  const canChangeStatus = hasAnyPermission(user, [
    PERMISSIONS.APPOINTMENT_CHANGE_STATUS,
    PERMISSIONS.APPOINTMENT_CHANGE_STATUS_ASSIGNED,
  ])
  const canPrescribeHere = canCreate || canReadAny

  const { data: prescriptions, isLoading } = useGetAppointmentPrescriptionsQuery(
    appointmentId,
    { skip: !appointmentId || !canPrescribeHere }
  )
  const [createPrescription, { isLoading: isCreating }] = useCreatePrescriptionMutation()
  const [updatePrescription, { isLoading: isUpdating }] = useUpdatePrescriptionMutation()
  const [sendPrescription, { isLoading: isSending }] = useSendPrescriptionMutation()
  const [updateAppointment, { isLoading: isCompleting }] = useUpdateAppointmentMutation()
  const [diagnosis, setDiagnosis] = useState('')
  const [symptoms, setSymptoms] = useState('')
  const [medicalHistory, setMedicalHistory] = useState('')
  const [investigations, setInvestigations] = useState('')
  const [advice, setAdvice] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [notes, setNotes] = useState('')
  const [allergies, setAllergies] = useState('NKDA')
  const [allergyOther, setAllergyOther] = useState('')
  const [dispenseAsWritten, setDispenseAsWritten] = useState(true)
  const [items, setItems] = useState([emptyItem()])
  const [locallyCompleted, setLocallyCompleted] = useState(false)
  const [isRevising, setIsRevising] = useState(false)

  const activeRx = useMemo(() => pickActivePrescription(prescriptions), [prescriptions])
  const isSent = activeRx?.status === 'sent'
  const showSentView = isSent && !isRevising
  const isCompleted =
    locallyCompleted || String(appointmentStatus || '').toLowerCase() === 'completed'

  useEffect(() => {
    const next = formStateFromRx(activeRx)
    setDiagnosis(next.diagnosis)
    setSymptoms(next.symptoms)
    setMedicalHistory(next.medicalHistory)
    setInvestigations(next.investigations)
    setAdvice(next.advice)
    setFollowUp(next.followUp)
    setNotes(next.notes)
    setAllergies(next.allergies)
    setAllergyOther(next.allergyOther)
    setDispenseAsWritten(next.dispenseAsWritten)
    setItems(next.items)
  }, [activeRx])

  const baselineSnapshot = useMemo(() => snapshotOf(formStateFromRx(activeRx)), [activeRx])
  const isDirty =
    snapshotOf({
      diagnosis, symptoms, medicalHistory, investigations, advice, followUp,
      notes, allergies, allergyOther, dispenseAsWritten, items,
    }) !== baselineSnapshot
  useUnsavedChangesGuard(isDirty)

  if (!canPrescribeHere) {
    return (
      <div
        className="rounded-xl border border-gray-200 bg-gray-50 p-4"
      >
        <h3 className="text-sm font-semibold text-gray-900">E-Prescription</h3>
        <p className="mt-1 text-sm text-gray-600">
          {!canCreate
            ? 'Your account does not have permission to write prescriptions.'
            : 'Only the assigned doctor can write a prescription for this appointment.'}
        </p>
      </div>
    )
  }

  const handleComplete = async () => {
    try {
      await updateAppointment({ id: appointmentId, status: 'completed' }).unwrap()
      setLocallyCompleted(true)
      toast.success('Consultation marked complete')
    } catch (err) {
      toast.error(err?.data?.detail || 'Failed to complete appointment')
    }
  }

  const buildPayload = () => {
    const allergyValue =
      allergies === 'Other'
        ? allergyOther.trim() || 'Other'
        : allergies || 'NKDA'
    const cleaned = items
      .map((item) => {
        const tags = String(item.form_tags || DEFAULT_FORM.tags)
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
        const refillsRaw = String(item.refills ?? '0').trim()
        const refills = Number.parseInt(refillsRaw === '' ? '0' : refillsRaw, 10)
        return {
          medicine_name: item.medicine_name.trim(),
          dosage: item.dosage.trim() || null,
          frequency: item.frequency.trim() || null,
          duration: (item.duration || DEFAULT_DURATION).trim() || null,
          instructions: item.instructions.trim() || null,
          meal_timing: item.meal_timing || 'after_food',
          quantity: (item.quantity || DEFAULT_QUANTITY).trim() || null,
          refills: Number.isFinite(refills) ? refills : 0,
          storage: (item.storage || DEFAULT_STORAGE).trim() || null,
          description: (item.description || DEFAULT_FORM.description).trim() || null,
          form_tags: tags.length ? tags : DEFAULT_FORM.tags.split(', '),
        }
      })
      .filter((item) => item.medicine_name)
    return {
      diagnosis: diagnosis.trim(),
      symptoms: symptoms.trim() || null,
      medical_history: medicalHistory.trim() || null,
      investigations: textToLines(investigations),
      advice: textToLines(advice),
      follow_up: followUp.trim() || null,
      notes: notes.trim() || null,
      allergies: allergyValue,
      dispense_as_written: Boolean(dispenseAsWritten),
      items: cleaned,
    }
  }

  const validate = (payload) => {
    if (!payload.diagnosis) {
      toast.error('Diagnosis is required')
      return false
    }
    const unnamed = items.findIndex(
      (item) =>
        !item.medicine_name.trim() &&
        [item.dosage, item.frequency, item.instructions].some((v) => String(v || '').trim())
    )
    if (unnamed !== -1) {
      toast.error(`Medicine ${unnamed + 1}: enter the medicine name or remove the row`)
      return false
    }
    if (!payload.items.length) {
      toast.error('Add at least one medicine')
      return false
    }
    if (activeRx && !activeRx.patient_age_snapshot && !activeRx.patient_gender_snapshot) {
      toast.error(
        'Patient age/gender missing on this visit — update patient demographics before sending'
      )
      return false
    }
    return true
  }

  const handleSaveDraft = async () => {
    const payload = buildPayload()
    if (!validate(payload)) return
    try {
      if (activeRx?.id && activeRx.status === 'draft') {
        await updatePrescription({
          prescriptionId: activeRx.id,
          appointmentId,
          ...payload,
        }).unwrap()
      } else {
        await createPrescription({ appointmentId, ...payload }).unwrap()
      }
      setIsRevising(false)
      toast.success('Draft prescription saved')
    } catch (err) {
      toast.error(err?.data?.detail || 'Failed to save prescription')
    }
  }

  const handleSend = async () => {
    if (!canSend) {
      toast.error('You do not have permission to send prescriptions')
      return
    }
    const payload = buildPayload()
    if (!validate(payload)) return
    try {
      let rxId = activeRx?.id
      if (activeRx?.status === 'draft' && rxId) {
        await updatePrescription({
          prescriptionId: rxId,
          appointmentId,
          ...payload,
        }).unwrap()
      } else if (!rxId || activeRx?.status === 'sent') {
        const created = await createPrescription({ appointmentId, ...payload }).unwrap()
        rxId = created?.id
      }
      if (!rxId) throw new Error('Missing prescription id')
      await sendPrescription({ prescriptionId: rxId, appointmentId }).unwrap()
      setIsRevising(false)
      toast.success('Prescription emailed to the patient')
    } catch (err) {
      toast.error(err?.data?.detail || 'Failed to send prescription')
    }
  }

  const duplicateItem = (index) => {
    setItems((prev) => {
      const copy = { ...prev[index], _key: newRowKey(), medicine_name: '' }
      return [...prev.slice(0, index + 1), copy, ...prev.slice(index + 1)]
    })
  }

  const updateItem = (index, field, value) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    )
  }

  const applyFormPreset = (index, presetKey) => {
    const preset =
      FORM_PRESETS.find((p) => p.key === presetKey) || DEFAULT_FORM
    setItems((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
            ...item,
            form_preset: preset.key,
            form_tags: preset.tags,
            description: preset.description,
          }
          : item
      )
    )
  }

  const toggleFrequencyChip = (index, chip) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item
        const parts = (item.frequency || '')
          .split('|')
          .map((part) => part.trim())
          .filter(Boolean)
        const next = parts.includes(chip)
          ? parts.filter((part) => part !== chip)
          : [...parts, chip]
        return { ...item, frequency: next.join(' | ') }
      })
    )
  }

  const allergySelectKey =
    allergies === 'Other' || ALLERGY_OPTIONS.some((o) => o.key === allergies)
      ? allergies
      : 'Other'

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner size="md" />
      </div>
    )
  }

  if (!isCompleted) {
    return (
      <div
        className="rounded-xl border border-amber-200 bg-amber-50 p-4"
      >
        <h3 className="text-sm font-semibold text-amber-900">E-Prescription</h3>
        <p className="mt-1 text-sm text-amber-800">
          Mark the consultation complete before writing a prescription.
        </p>
        {canChangeStatus && (
          <Button
            className="mt-3 min-h-11 w-full sm:w-auto"
            color="warning"
            variant="flat"
            isLoading={isCompleting}
            onPress={handleComplete}
          >
            Complete consultation
          </Button>
        )}
      </div>
    )
  }

  const demographicsStrip = activeRx ? (
    <div className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
      <span className="font-medium text-gray-800">
        {activeRx.patient_name_snapshot || 'Patient'}
      </span>
      {[
        activeRx.patient_age_snapshot ? `Age ${activeRx.patient_age_snapshot}` : null,
        activeRx.patient_gender_snapshot,
        activeRx.patient_city_snapshot,
        activeRx.patient_phone_snapshot,
      ]
        .filter(Boolean)
        .map((part) => (
          <span key={part}> · {part}</span>
        ))}
    </div>
  ) : null

  if (showSentView) {
    return (
      <div
        className="min-w-0 break-words rounded-xl border border-gray-200 bg-white p-3 sm:p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900">E-Prescription</h3>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              Sent
            </span>
          </div>
          {canCreate && (
            <Button size="sm" variant="flat" className="min-h-11 w-full sm:w-auto" onPress={() => setIsRevising(true)}>
              Issue revised prescription
            </Button>
          )}
        </div>
        {demographicsStrip}
        {activeRx.allergies && (
          <div>
            <p className="text-xs text-gray-500">Allergies</p>
            <p className="text-sm text-gray-900">{activeRx.allergies}</p>
          </div>
        )}
        {activeRx.symptoms && (
          <div>
            <p className="text-xs text-gray-500">Symptoms</p>
            <p className="text-sm text-gray-900 whitespace-pre-wrap break-words">{activeRx.symptoms}</p>
          </div>
        )}
        {activeRx.medical_history && (
          <div>
            <p className="text-xs text-gray-500">History</p>
            <p className="text-sm text-gray-900 whitespace-pre-wrap break-words">{activeRx.medical_history}</p>
          </div>
        )}
        {activeRx.diagnosis && (
          <div>
            <p className="text-xs text-gray-500">Diagnosis</p>
            <p className="text-sm text-gray-900">{activeRx.diagnosis}</p>
          </div>
        )}
        {activeRx.notes && (
          <div>
            <p className="text-xs text-gray-500">Notes</p>
            <p className="text-sm text-gray-700">{activeRx.notes}</p>
          </div>
        )}
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">Medicines</p>
          {(activeRx.items || []).map((item) => (
            <div
              key={item.id || item.medicine_name}
              className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-sm"
            >
              <p className="font-medium text-gray-900">{item.medicine_name}</p>
              <p className="text-gray-600 break-words">
                {[item.dosage, item.frequency, item.duration, item.meal_timing]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {item.instructions && (
                <p className="text-xs text-gray-500 mt-0.5">{item.instructions}</p>
              )}
            </div>
          ))}
        </div>
        {(activeRx.investigations || []).length > 0 && (
          <div>
            <p className="text-xs text-gray-500">Investigations</p>
            <ul className="mt-1 list-disc pl-4 text-sm text-gray-800">
              {activeRx.investigations.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
        {(activeRx.advice || []).length > 0 && (
          <div>
            <p className="text-xs text-gray-500">Advice</p>
            <ul className="mt-1 list-disc pl-4 text-sm text-gray-800">
              {activeRx.advice.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
        {activeRx.follow_up && (
          <div>
            <p className="text-xs text-gray-500">Follow-up</p>
            <p className="text-sm text-gray-900">{activeRx.follow_up}</p>
          </div>
        )}
        {activeRx.pdf_url ? (
          <a
            href={activeRx.pdf_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 sm:w-auto rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            <FileText className="h-4 w-4" />
            Open PDF
          </a>
        ) : (
          <p className="text-xs text-amber-700">
            PDF is not available. Send the prescription again to generate it.
          </p>
        )}
      </div>
    )
  }

  const sectionTitle = 'text-xs font-semibold uppercase tracking-wide text-gray-500'
  const isSaving = isCreating || isUpdating

  return (
    <div className="@container min-w-0 rounded-xl border border-gray-200 bg-white p-3 sm:p-4 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900">E-Prescription</h3>
        <div className="flex flex-wrap items-center gap-2">
          {isRevising && (
            <Button size="sm" variant="light" className="min-h-11 sm:min-h-10" onPress={() => setIsRevising(false)}>
              Cancel revision
            </Button>
          )}
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
            {isRevising ? 'Revision (new prescription)' : activeRx ? 'Draft' : 'New'}
          </span>
        </div>
      </div>

      {demographicsStrip}

      <section className="space-y-3" aria-label="Clinical details">
        <p className={sectionTitle}>Clinical</p>
        <div className="grid gap-3 @2xl:grid-cols-2">
          <Textarea
            label="Chief complaints / symptoms"
            placeholder="e.g. Itchy rash on forearms for 2 weeks"
            value={symptoms}
            onValueChange={setSymptoms}
            minRows={2}
          />
          <Textarea
            label="Relevant history"
            placeholder="Past conditions, current medication"
            value={medicalHistory}
            onValueChange={setMedicalHistory}
            minRows={2}
          />
        </div>
        <Textarea
          label="Diagnosis"
          placeholder="Primary / provisional diagnosis"
          isRequired
          value={diagnosis}
          onValueChange={setDiagnosis}
          minRows={2}
        />
        <div className="grid gap-3 @2xl:grid-cols-2">
          <Select
            label="Known allergies"
            selectedKeys={[allergySelectKey]}
            onSelectionChange={(keys) => {
              const val = Array.from(keys)[0] || 'NKDA'
              setAllergies(val)
              if (val !== 'Other') setAllergyOther('')
            }}
          >
            {ALLERGY_OPTIONS.map((opt) => (
              <SelectItem key={opt.key} textValue={opt.label}>
                {opt.label}
              </SelectItem>
            ))}
          </Select>
          {allergies === 'Other' && (
            <Input
              label="Specify allergy"
              placeholder="e.g. Lidocaine"
              value={allergyOther}
              onValueChange={setAllergyOther}
            />
          )}
        </div>
      </section>

      <section className="space-y-3" aria-label="Medicines">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={sectionTitle}>Medicines ({items.length})</p>
          <Switch isSelected={dispenseAsWritten} onValueChange={setDispenseAsWritten} className="min-h-11 text-sm">
            Dispense as written
          </Switch>
        </div>
        {items.map((item, index) => (
          <div key={item._key} className="min-w-0 rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-500 tabular-nums">Medicine {index + 1}</span>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  isIconOnly
                  size="sm"
                  variant="light"
                  className="min-h-11 min-w-11"
                  aria-label={`Copy schedule of medicine ${index + 1} to a new row`}
                  title="Copy schedule to a new medicine"
                  onPress={() => duplicateItem(index)}
                >
                  <Copy className="h-4 w-4" />
                </Button>
                {items.length > 1 && (
                  <Button
                    isIconOnly
                    size="sm"
                    variant="light"
                    color="danger"
                    className="min-h-11 min-w-11"
                    aria-label={`Remove medicine ${index + 1}`}
                    onPress={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
            <div className="grid min-w-0 gap-3 @xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Input
                label="Medicine"
                isRequired
                placeholder="Name (brand or generic)"
                value={item.medicine_name}
                onValueChange={(v) => updateItem(index, 'medicine_name', v)}
              />
              <Input
                label="Strength"
                placeholder="e.g. 500 mg"
                value={item.dosage}
                onValueChange={(v) => updateItem(index, 'dosage', v)}
              />
            </div>

            <div className="space-y-2">
              <Input
                label="Frequency / schedule"
                placeholder="Tap below or type, e.g. 1-0-1"
                value={item.frequency}
                onValueChange={(v) => updateItem(index, 'frequency', v)}
              />
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick frequency">
                {FREQ_CHIPS.map((chip) => {
                  const active = (item.frequency || '').split('|').map((p) => p.trim()).includes(chip)
                  return (
                    <Button
                      key={chip}
                      size="sm"
                      variant={active ? 'solid' : 'flat'}
                      color={active ? 'primary' : 'default'}
                      aria-pressed={active}
                      className="min-h-11 min-w-0 px-3 text-xs @md:min-h-9"
                      onPress={() => toggleFrequencyChip(index, chip)}
                    >
                      {chip}
                    </Button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-4">
              <Select
                label="Form"
                selectedKeys={[item.form_preset || DEFAULT_FORM.key]}
                onSelectionChange={(keys) => {
                  const val = Array.from(keys)[0]
                  if (val) applyFormPreset(index, String(val))
                }}
              >
                {FORM_PRESETS.map((opt) => (
                  <SelectItem key={opt.key} textValue={opt.label}>
                    {opt.label}
                  </SelectItem>
                ))}
              </Select>
              <Select
                label="Meal timing"
                selectedKeys={[item.meal_timing || 'after_food']}
                onSelectionChange={(keys) => {
                  const val = Array.from(keys)[0]
                  updateItem(index, 'meal_timing', val ? String(val) : 'after_food')
                }}
              >
                {MEAL_OPTIONS.map((opt) => (
                  <SelectItem key={opt.key} textValue={opt.label}>
                    {opt.label}
                  </SelectItem>
                ))}
              </Select>
              <SuggestInput
                label="Duration"
                placeholder="e.g. 5 days"
                value={item.duration}
                onValueChange={(v) => updateItem(index, 'duration', v)}
                suggestions={DURATION_OPTIONS}
              />
              <SuggestInput
                label="Quantity"
                placeholder="e.g. 10 tablets"
                value={item.quantity}
                onValueChange={(v) => updateItem(index, 'quantity', v)}
                suggestions={QUANTITY_OPTIONS}
              />
              <Select
                label="Refills"
                selectedKeys={[item.refills || '0']}
                onSelectionChange={(keys) => {
                  const val = Array.from(keys)[0]
                  updateItem(index, 'refills', val != null ? String(val) : '0')
                }}
              >
                {REFILL_OPTIONS.map((opt) => (
                  <SelectItem key={opt.key} textValue={opt.label}>
                    {opt.label}
                  </SelectItem>
                ))}
              </Select>
              <SuggestInput
                label="Storage"
                className="col-span-1 @2xl:col-span-3"
                value={item.storage}
                onValueChange={(v) => updateItem(index, 'storage', v)}
                suggestions={STORAGE_OPTIONS}
              />
            </div>

            <Input
              label="Instructions (SIG)"
              placeholder="Optional — defaults from frequency"
              value={item.instructions}
              onValueChange={(v) => updateItem(index, 'instructions', v)}
            />
          </div>
        ))}
        <Button
          type="button"
          variant="flat"
          className="min-h-11 w-full @xl:w-auto"
          startContent={<Plus className="h-4 w-4" />}
          onPress={() => setItems((prev) => [...prev, emptyItem()])}
        >
          Add medicine
        </Button>
      </section>

      <section className="space-y-3" aria-label="Plan">
        <p className={sectionTitle}>Plan</p>
        <div className="grid gap-3 @2xl:grid-cols-2">
          <Textarea
            label="Investigations"
            description="One per line"
            placeholder={'e.g. CBC\nVitamin D'}
            value={investigations}
            onValueChange={setInvestigations}
            minRows={2}
          />
          <Textarea
            label="Advice"
            description="One per line"
            placeholder={'e.g. Use sunscreen SPF 50\nAvoid hot showers'}
            value={advice}
            onValueChange={setAdvice}
            minRows={2}
          />
        </div>
        <div className="grid gap-3 @2xl:grid-cols-2">
          <SuggestInput
            label="Follow-up"
            placeholder="e.g. Review in 7 days"
            value={followUp}
            onValueChange={setFollowUp}
            suggestions={FOLLOW_UP_OPTIONS}
          />
          <Input
            label="Notes"
            placeholder="Internal / additional notes"
            value={notes}
            onValueChange={setNotes}
          />
        </div>
      </section>

      <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-3 @md:flex-row @md:justify-end max-md:sticky max-md:bottom-[var(--kb-inset,0px)] max-md:z-20 max-md:-mx-3 max-md:bg-white max-md:px-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button
          variant="flat"
          className="min-h-11 w-full @md:w-auto"
          isLoading={isSaving && !isSending}
          isDisabled={isSaving || isSending}
          startContent={<Save className="h-4 w-4" />}
          onPress={handleSaveDraft}
        >
          Save draft
        </Button>
        {canSend && (
          <Button
            color="primary"
            className="min-h-11 w-full @md:w-auto"
            isLoading={isSending}
            isDisabled={isSaving || isSending}
            startContent={<Send className="h-4 w-4" />}
            onPress={handleSend}
          >
            Send to patient
          </Button>
        )}
      </div>
    </div>
  )
}
