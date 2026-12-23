/**
 * Form for one provider, generated from its field schema (name, label, secret, required, choices, help).
 * Secrets come back masked: an untouched secret is sent as null, which keeps the stored value.
 */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import { Alert, ConfirmModal } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { humanize } from '@/features/platform/format';
import {
  useRemoveIntegrationMutation,
  useSaveIntegrationMutation,
  useTestIntegrationMutation,
} from '@/redux/services/api';

function initialValues(provider) {
  const values = {};
  provider.fields.forEach((field) => {
    values[field.name] = field.secret ? '' : (field.value ?? '');
  });
  return values;
}

function FieldInput({ field, value, onChange, storedHint }) {
  if (field.choices?.length) {
    return (
      <SimpleSelect
        label={field.label}
        value={value}
        onChange={onChange}
        options={field.choices.map((choice) => ({ value: choice, label: humanize(choice) }))}
        isRequired={field.required}
      />
    );
  }
  const description = [field.help, field.secret && storedHint ? `Stored: ${storedHint}. Leave empty to keep it.` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <Input
      label={field.label}
      type={field.secret ? 'password' : 'text'}
      autoComplete="off"
      value={value}
      onValueChange={onChange}
      placeholder={field.secret && field.set ? 'Stored (hidden)' : ''}
      description={description || undefined}
      isRequired={field.required}
    />
  );
}

export default function CapabilityForm({ capability, view, providerKey, onProviderChange }) {
  const provider = view.providers.find((item) => item.key === providerKey) || view.providers[0];
  const [values, setValues] = useState(() => initialValues(provider));
  const [testResult, setTestResult] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [saveIntegration, saveState] = useSaveIntegrationMutation();
  const [removeIntegration, removeState] = useRemoveIntegrationMutation();
  const [testIntegration, testState] = useTestIntegrationMutation();

  const setField = (name) => (next) => setValues((prev) => ({ ...prev, [name]: next }));

  // Empty means "keep the stored value" on the backend, so an empty field is sent as null.
  const buildPayload = () => Object.fromEntries(
    provider.fields.map((field) => {
      const typed = (values[field.name] ?? '').trim();
      return [field.name, typed === '' ? null : typed];
    }),
  );

  const handleSave = async () => {
    setTestResult(null);
    try {
      await saveIntegration({ capability, provider: provider.key, values: buildPayload() }).unwrap();
      toast.success(`${provider.label} saved`);
      setValues((prev) => {
        const next = { ...prev };
        provider.fields.forEach((field) => { if (field.secret) next[field.name] = ''; });
        return next;
      });
    } catch {
      // shown inline from saveState.error
    }
  };

  const handleTest = async () => {
    setTestResult(null);
    try {
      const result = await testIntegration({ capability, provider: provider.key }).unwrap();
      setTestResult(result);
    } catch {
      // shown inline from testState.error
    }
  };

  const handleRemove = async () => {
    try {
      await removeIntegration({ capability, provider: provider.key }).unwrap();
      toast.success(`${provider.label} values removed`);
      setConfirmRemove(false);
    } catch {
      // shown inline from removeState.error
    }
  };

  const storedHint = (field) => (field.secret && field.set ? field.value : null);
  const anyError = saveState.error || removeState.error || testState.error;

  return (
    <div className="space-y-4">
      {view.providers.length > 1 && (
        <SimpleSelect
          label="Provider"
          value={provider.key}
          onChange={(next) => { setTestResult(null); onProviderChange(next); }}
          options={view.providers.map((item) => ({ value: item.key, label: `${item.label}${item.usable ? '' : ' (not ready)'}` }))}
        />
      )}
      {provider.unreadable?.length > 0 && (
        <Alert variant="warning" title="Stored values cannot be read" message="Re-enter these fields and save again." />
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {provider.fields.map((field) => (
          <FieldInput
            key={field.name}
            field={field}
            value={values[field.name] ?? ''}
            onChange={setField(field.name)}
            storedHint={storedHint(field)}
          />
        ))}
      </div>

      {testResult && (
        <Alert
          variant={testResult.ok ? 'success' : 'danger'}
          title={testResult.ok ? 'Connection works' : 'Connection failed'}
          message={`${testResult.message} (source: ${humanize(testResult.source)})`}
        />
      )}
      <ApiErrorNotice error={anyError} title="Integration not saved" />

      <div className="flex flex-wrap gap-2">
        <Button color="primary" isLoading={saveState.isLoading} onPress={handleSave}>Save</Button>
        <Button variant="secondary" isLoading={testState.isLoading} onPress={handleTest}>Test connection</Button>
        {provider.configured && (
          <Button variant="secondary" color="danger" onPress={() => setConfirmRemove(true)}>Remove values</Button>
        )}
      </div>

      <ConfirmModal
        isOpen={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        onConfirm={handleRemove}
        type="danger"
        title={`Remove ${provider.label}?`}
        message="The brand's own values are deleted. This capability falls back to a platform grant if one exists, otherwise it stays disabled."
        confirmLabel="Remove"
        isLoading={removeState.isLoading}
      />
    </div>
  );
}
