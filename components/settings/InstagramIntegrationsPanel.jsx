'use client';

import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Chip, Switch, Spinner } from '@/lib/heroui';
import { Save, MessageCircle } from '@/lib/icons';
import { toast } from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  useGetInstagramIntegrationQuery,
  useUpdateInstagramIntegrationMutation,
  useGetInstagramAccountQuery,
  usePublishInstagramPostMutation,
} from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { instagramIntegrationSchema } from '@/lib/validation';
import { FormErrorSummary, FormInput, DEFAULT_FORM_OPTIONS } from '@/components/ui';
import { useFormSubmit } from '@/hooks/useFormSubmit';

export default function InstagramIntegrationsPanel() {
  const user = useSelector((s) => s.auth.user);
  const canRead = hasPermission(user, PERMISSIONS.INTEGRATIONS_WHATSAPP_READ);
  const canUpdate = hasPermission(user, PERMISSIONS.INTEGRATIONS_WHATSAPP_UPDATE);

  const { data, isLoading, refetch } = useGetInstagramIntegrationQuery(undefined, {
    skip: !canRead,
  });
  const { data: account, error: accountError } = useGetInstagramAccountQuery(undefined, {
    skip: !canRead || !data?.enabled,
  });
  const [updateIntegration] = useUpdateInstagramIntegrationMutation();
  const [publish, { isLoading: publishing }] = usePublishInstagramPostMutation();

  const methods = useForm({
    ...DEFAULT_FORM_OPTIONS,
    resolver: zodResolver(instagramIntegrationSchema),
    defaultValues: { enabled: false, business_id: '', api_version: '', access_token: '' },
  });

  const enabled = methods.watch('enabled');
  // Publishing uses the saved settings, so it waits until they are saved.
  const publishReady = Boolean(data?.enabled && data?.business_id && data?.has_access_token);

  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');

  const { handleSubmit, isSubmitting } = useFormSubmit(methods, {
    fallbackMessage: 'Failed to save Instagram settings',
    onSubmit: async (values) => {
      if (!canUpdate) return;
      const payload = { ...values };
      if (!payload.access_token?.trim()) delete payload.access_token;
      await updateIntegration(payload).unwrap();
      methods.setValue('access_token', '');
      await refetch();
    },
    onSuccess: () => toast.success('Instagram settings saved'),
  });

  if (!canRead) {
    return (
      <p className="text-sm text-gray-600 py-6">
        You do not have permission to view Instagram integration settings.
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

  const handlePublish = async () => {
    if (!file || !caption.trim()) {
      toast.error('Choose an image and write a caption');
      return;
    }
    const form = new FormData();
    form.append('image', file);
    form.append('caption', caption.trim());
    try {
      const result = await publish(form).unwrap();
      toast.success(`Published to Instagram (media ${result.media_id || result.creation_id})`);
      setFile(null);
      setCaption('');
    } catch (err) {
      toast.error(err?.data?.detail || 'Failed to publish to Instagram');
    }
  };

  return (
    <FormProvider {...methods}>
      <div className="space-y-6 pt-4 md:pt-6">
        <FormErrorSummary error={methods.formState.errors.root?.message} />

        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex min-w-0 items-start gap-3">
              <MessageCircle className="w-6 h-6 shrink-0 text-primary-600" />
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Instagram</h3>
                <p className="text-sm text-gray-600 max-w-xl">
                  Publish to the clinic&apos;s Instagram business account and run hashtag research for trends.
                </p>
              </div>
            </div>
            <Chip color={enabled ? 'success' : 'default'} variant="flat">
              {enabled ? 'Active' : 'Disabled'}
            </Chip>
          </div>
          <Switch
            isSelected={enabled}
            isDisabled={!canUpdate}
            onValueChange={(v) => methods.setValue('enabled', v, { shouldValidate: true })}
          >
            Instagram enabled
          </Switch>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Business account</h3>
            <p className="text-sm text-gray-600 mt-1">
              The numeric Instagram business account ID. Leave the token blank to keep the saved one.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput
              name="business_id"
              label="Instagram business account ID"
              description="e.g. 17841478363492050"
              isDisabled={!canUpdate}
            />
            <FormInput
              name="api_version"
              label="Graph API version"
              placeholder="v24.0"
              isDisabled={!canUpdate}
            />
            <FormInput
              name="access_token"
              label="Access token"
              type="password"
              placeholder={
                data?.has_access_token
                  ? `${data.access_token_masked} saved, enter a new token to replace`
                  : 'Paste the Meta access token'
              }
              isDisabled={!canUpdate}
            />
          </div>
          {data?.token_unreadable && (
            <p className="text-sm text-danger">
              The saved access token can&apos;t be read. Enter the token again and save.
            </p>
          )}
          {account && (
            <p className="text-sm text-gray-700">
              @{account.username} · {account.followers_count ?? 0} followers · {account.media_count ?? 0} posts
            </p>
          )}
          {accountError && (
            <p className="text-sm text-danger">{accountError?.data?.detail || 'Could not load the account'}</p>
          )}
          <Button
            type="button"
            className="min-h-11 w-full sm:w-auto"
            color="primary"
            variant="bordered"
            onPress={methods.handleSubmit(handleSubmit)}
            startContent={<Save className="w-4 h-4" />}
            isLoading={isSubmitting}
            isDisabled={!canUpdate}
          >
            Save Instagram settings
          </Button>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Publish a post</h3>
            <p className="text-sm text-gray-600 mt-1">JPEG or PNG, up to 8 MB. Posts go live immediately.</p>
          </div>
          <input
            type="file"
            className="block w-full min-w-0 text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4"
            accept="image/jpeg,image/png"
            disabled={!canUpdate || !publishReady}
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <textarea
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-base sm:text-sm"
            rows={4}
            maxLength={2200}
            placeholder="Caption"
            value={caption}
            disabled={!canUpdate || !publishReady}
            onChange={(e) => setCaption(e.target.value)}
          />
          {!publishReady && (
            <p className="text-xs text-gray-500">
              Save Instagram settings with the business account ID and access token before publishing.
            </p>
          )}
          <Button
            type="button"
            className="min-h-11 w-full sm:w-auto"
            color="primary"
            onPress={handlePublish}
            isLoading={publishing}
            isDisabled={!canUpdate || !publishReady}
          >
            Publish to Instagram
          </Button>
        </div>
      </div>
    </FormProvider>
  );
}
