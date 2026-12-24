/** One brand feature: on/off, what it depends on, and its reward values. */

'use client';

import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { Button, Switch } from '@/lib/heroui';
import { SectionCard, StatusBadge } from '@/components/ui';
import { DEFAULT_FORM_OPTIONS, Form } from '@/components/ui/Form';
import { FormInput, FormSwitchRow } from '@/components/ui/FormFields';
import { buildConfigSchema, configDefaults } from '@/lib/features';
import { getErrorCode, getErrorMessages } from '@/lib/apiErrors';
import { useUpdateBrandFeatureMutation } from '@/redux/services/api';

const ERROR_TEXT = {
  dependency_disabled: 'Turn on the features this one requires first.',
  config_out_of_range: 'A value is outside the allowed range. Reload the page to see the current limits.',
};

const rangeHint = ({ min, max }) => {
  if (min != null && max != null) return `Between ${min} and ${max}`;
  if (min != null) return `At least ${min}`;
  if (max != null) return `At most ${max}`;
  return undefined;
};

function ConfigForm({ item, disabled, saving, onSave }) {
  const fields = item.config_schema;
  const schema = useMemo(() => buildConfigSchema(fields), [fields]);
  const methods = useForm({
    ...DEFAULT_FORM_OPTIONS,
    resolver: zodResolver(schema),
    defaultValues: configDefaults(fields, item.config),
  });

  return (
    <Form methods={methods} onSubmit={onSave} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fields.map((field) => (field.type === 'boolean' ? (
          <FormSwitchRow key={field.name} name={field.name} label={field.label} isDisabled={disabled} />
        ) : (
          <FormInput
            key={field.name}
            name={field.name}
            label={field.label}
            type="number"
            inputMode={field.type === 'integer' ? 'numeric' : 'decimal'}
            step={field.type === 'integer' ? '1' : 'any'}
            min={field.min ?? undefined}
            max={field.max ?? undefined}
            description={rangeHint(field)}
            isDisabled={disabled}
          />
        )))}
      </div>
      {!disabled && (
        <Button type="submit" size="sm" color="primary" className="min-h-11 sm:min-h-8" isLoading={saving} isDisabled={!methods.formState.isDirty}>
          Save values
        </Button>
      )}
    </Form>
  );
}

export default function BrandFeatureCard({ item, features, canUpdate }) {
  const [update, { isLoading: saving }] = useUpdateBrandFeatureMutation();
  const required = (item.requires || []).map((key) => features.find((f) => f.key === key) || { key, label: key });
  const missing = required.filter((dep) => dep.effective === false);
  const locked = !canUpdate || !item.in_plan;

  const save = async (patch, message) => {
    try {
      await update({ key: item.key, ...patch }).unwrap();
      toast.success(message);
    } catch (error) {
      const code = getErrorCode(error);
      toast.error(ERROR_TEXT[code] || getErrorMessages(error, 'Could not update')[0]);
    }
  };

  return (
    <SectionCard
      title={item.label}
      description={item.description}
      headerAction={(
        <Switch
          aria-label={`Toggle ${item.label}`}
          isSelected={item.enabled && item.in_plan}
          isDisabled={locked || saving || (!item.enabled && missing.length > 0)}
          onValueChange={(enabled) => save({ enabled }, `${item.label} turned ${enabled ? 'on' : 'off'}`)}
        />
      )}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <StatusBadge status={item.effective ? 'active' : 'inactive'} label={item.effective ? 'On' : 'Off'} />
          {!item.in_plan && <StatusBadge status="pending" label="Not in your plan" />}
          {required.length > 0 && (
            <span>
              Requires {required.map((dep) => `${dep.label}${dep.effective === false ? ' (off)' : ''}`).join(', ')}
            </span>
          )}
        </div>
        {item.config_schema?.length > 0 && (
          // Remount when the saved values change so the form starts from them.
          <ConfigForm
            key={JSON.stringify(item.config)}
            item={item}
            disabled={locked}
            saving={saving}
            onSave={(config) => save({ config }, `${item.label} values saved`)}
          />
        )}
      </div>
    </SectionCard>
  );
}
