'use client';

import { useEffect } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Chip, Switch, Spinner } from '@/lib/heroui';
import { MessageCircle, Save, Zap } from '@/lib/icons';
import { toast } from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  useGetWhatsAppIntegrationQuery,
  useUpdateWhatsAppIntegrationMutation,
  useTestWhatsAppIntegrationMutation,
} from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { whatsAppIntegrationSchema } from '@/lib/validation';
import { FormErrorSummary, FormInput, DEFAULT_FORM_OPTIONS } from '@/components/ui';
import { useFormSubmit } from '@/hooks/useFormSubmit';

export default function WhatsAppIntegrationsPanel() {
  const user = useSelector((s) => s.auth.user);
  const canRead = hasPermission(user, PERMISSIONS.INTEGRATIONS_WHATSAPP_READ);
  const canUpdate = hasPermission(user, PERMISSIONS.INTEGRATIONS_WHATSAPP_UPDATE);

  const { data, isLoading, refetch } = useGetWhatsAppIntegrationQuery(undefined, {
    skip: !canRead,
  });
  const [updateIntegration, { isLoading: saving }] =
    useUpdateWhatsAppIntegrationMutation();
  const [testConnection, { isLoading: testing }] =
    useTestWhatsAppIntegrationMutation();

  const methods = useForm({
    ...DEFAULT_FORM_OPTIONS,
    resolver: zodResolver(whatsAppIntegrationSchema),
    defaultValues: {
      whatsapp_enabled: false,
      whatsapp_phone_number_id: '',
      whatsapp_business_account_id: '',
      whatsapp_access_token: '',
      whatsapp_verify_token: '',
      whatsapp_app_secret: '',
      instagram_app_secret: '',
    },
  });

  const whatsappEnabled = methods.watch('whatsapp_enabled');
  const phoneNumberId = methods.watch('whatsapp_phone_number_id');
  const accessTokenInput = methods.watch('whatsapp_access_token');

  useEffect(() => {
    if (data) {
      methods.reset({
        whatsapp_enabled: data.whatsapp_enabled ?? false,
        whatsapp_phone_number_id: data.whatsapp_phone_number_id || '',
        whatsapp_business_account_id: data.whatsapp_business_account_id || '',
        // Never put masked secrets into inputs — leave blank to keep existing
        whatsapp_access_token: '',
        whatsapp_verify_token: '',
        whatsapp_app_secret: '',
        instagram_app_secret: '',
      });
    }
  }, [data, methods]);

  const { handleSubmit, isSubmitting } = useFormSubmit(methods, {
    fallbackMessage: 'Failed to save WhatsApp settings',
    onSubmit: async (values) => {
      if (!canUpdate) return;
      const payload = { ...values };
      if (!payload.whatsapp_access_token?.trim()) delete payload.whatsapp_access_token;
      if (!payload.whatsapp_verify_token?.trim()) delete payload.whatsapp_verify_token;
      if (!payload.whatsapp_app_secret?.trim()) delete payload.whatsapp_app_secret;
      if (!payload.instagram_app_secret?.trim()) delete payload.instagram_app_secret;
      await updateIntegration(payload).unwrap();
      await refetch();
    },
    onSuccess: () => toast.success('WhatsApp settings saved to database'),
  });

  if (!canRead) {
    return (
      <p className="text-sm text-gray-600 py-6">
        You do not have permission to view WhatsApp integration settings.
      </p>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }

  const hasToken =
    Boolean(accessTokenInput?.trim()) || Boolean(data?.has_access_token);
  const canTest =
    canUpdate &&
    whatsappEnabled &&
    Boolean(phoneNumberId?.trim()) &&
    hasToken;

  const handleTest = async () => {
    try {
      // Persist draft credentials first so the test uses DB/env merge after reload
      if (canUpdate) {
        const values = methods.getValues();
        const payload = { ...values };
        if (!payload.whatsapp_access_token?.trim()) delete payload.whatsapp_access_token;
        if (!payload.whatsapp_verify_token?.trim()) delete payload.whatsapp_verify_token;
        if (!payload.whatsapp_app_secret?.trim()) delete payload.whatsapp_app_secret;
      if (!payload.instagram_app_secret?.trim()) delete payload.instagram_app_secret;
        await updateIntegration(payload).unwrap();
        await refetch();
      }
      const res = await testConnection().unwrap();
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } catch (e) {
      toast.error(e?.data?.detail || 'Connection test failed');
    }
  };

  const isEnvSource = data?.whatsapp_enabled_source === 'environment';

  return (
    // Not a <form>: this panel is also rendered inside the Settings page's <Form>, and nested forms
    // make the browser drop the inner one, so Save would submit the outer form and reload the page.
    <FormProvider {...methods}>
    <div className="space-y-6 pt-4 md:pt-6">
      <FormErrorSummary error={methods.formState.errors.root?.message} />

      {isEnvSource && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Currently using <strong>environment</strong> fallback for the master
          switch. Click <strong>Save integration</strong> to store credentials and
          enable/disable in the database (recommended for production).
        </div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex min-w-0 items-start gap-3">
            <MessageCircle className="w-6 h-6 shrink-0 text-primary-600" />
            <div>
              <h3 className="text-base font-semibold text-gray-900 sm:text-lg">
                Enable WhatsApp notifications
              </h3>
              <p className="text-sm text-gray-600 max-w-xl">
                When disabled, no WhatsApp messages are sent platform-wide
                (appointments, reminders, billing). User opt-in preferences are
                kept but inactive.
              </p>
            </div>
          </div>
          <Chip color={whatsappEnabled ? 'success' : 'default'} variant="flat">
            {whatsappEnabled ? 'Active' : 'Disabled'}
          </Chip>
        </div>
        <Switch
          isSelected={whatsappEnabled}
          isDisabled={!canUpdate}
          onValueChange={(v) =>
            methods.setValue('whatsapp_enabled', v, { shouldValidate: true })
          }
        >
          WhatsApp notifications enabled
        </Switch>
        {data?.whatsapp_enabled_source && (
          <p className="text-xs text-gray-500">
            Source: {data.whatsapp_enabled_source}
            {data.whatsapp_enabled_source === 'database'
              ? ' (admin UI overrides env)'
              : ' (env until you save here)'}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Meta credentials</h3>
          <p className="text-sm text-gray-600 mt-1">
            From Meta → WhatsApp → API Setup. Phone number ID and WABA ID are
            numeric (not an email). Leave token fields blank to keep the current
            saved secret.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormInput
            name="whatsapp_phone_number_id"
            label="Phone number ID"
            description="e.g. 1081486045057221"
            isDisabled={!canUpdate}
          />
          <FormInput
            name="whatsapp_business_account_id"
            label="Business account ID (WABA)"
            description="Numeric WABA ID from Meta (not an email)"
            isDisabled={!canUpdate}
          />
          <FormInput
            name="whatsapp_access_token"
            label="Access token"
            type="password"
            placeholder={
              data?.has_access_token
                ? '•••• saved — enter new token to replace'
                : 'Paste Meta access token'
            }
            isDisabled={!canUpdate}
          />
          <FormInput
            name="whatsapp_verify_token"
            label="Verify token"
            type="password"
            placeholder={
              data?.whatsapp_verify_token
                ? '•••• saved — enter new value to replace'
                : 'Same string as Meta webhook verify token'
            }
            isDisabled={!canUpdate}
          />
          <FormInput
            name="whatsapp_app_secret"
            label="App secret"
            type="password"
            placeholder={
              data?.whatsapp_app_secret
                ? '•••• saved — enter new value to replace'
                : 'Required for webhook signature verification'
            }
            isDisabled={!canUpdate}
          />
          <FormInput
            name="instagram_app_secret"
            label="Instagram app secret"
            type="password"
            placeholder={
              data?.instagram_app_secret
                ? '•••• saved — enter new value to replace'
                : 'Meta → Instagram → API setup → Instagram app secret'
            }
            description="Signs Instagram webhook events (differs from the Meta app secret)"
            isDisabled={!canUpdate}
          />
        </div>
        <p className="text-xs text-default-500">
          In Meta, set one callback URL for WhatsApp and Instagram:{' '}
          <code>https://api.aetlier.com/api/meta/webhook</code>. Enter the Verify token above as Meta&apos;s verify
          token, and save here first.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button
            type="button"
            className="min-h-11 w-full sm:w-auto"
            color="primary"
            onPress={methods.handleSubmit(handleSubmit)}
            startContent={<Save className="w-4 h-4" />}
            isLoading={saving || isSubmitting}
            isDisabled={!canUpdate}
          >
            Save integration
          </Button>
          <Button
            type="button"
            className="min-h-11 w-full sm:w-auto"
            variant="bordered"
            startContent={<Zap className="w-4 h-4" />}
            isLoading={testing}
            isDisabled={!canTest}
            onPress={handleTest}
          >
            Test connection
          </Button>
        </div>
        {!canTest && canUpdate && (
          <p className="text-xs text-gray-500">
            Test requires: WhatsApp enabled, phone number ID, and an access token
            (new or already saved).
          </p>
        )}
      </div>
    </div>
    </FormProvider>
  );
}
