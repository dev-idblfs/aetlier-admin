'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import {
  useGetInstagramSettingsQuery,
  useUpdateInstagramSettingsMutation,
  useGetInstagramAccountQuery,
  usePublishInstagramPostMutation,
} from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';

const inputClass =
  'w-full rounded-lg border border-default-200 bg-transparent px-3 py-2 text-sm';

export default function InstagramPage() {
  const user = useSelector((s) => s.auth.user);
  const canRead = hasPermission(user, PERMISSIONS.INTEGRATIONS_WHATSAPP_READ);
  const canUpdate = hasPermission(user, PERMISSIONS.INTEGRATIONS_WHATSAPP_UPDATE);

  const { data: settings, refetch } = useGetInstagramSettingsQuery(undefined, { skip: !canRead });
  const { data: account, error: accountError } = useGetInstagramAccountQuery(undefined, {
    skip: !canRead,
  });
  const [updateSettings, { isLoading: saving }] = useUpdateInstagramSettingsMutation();
  const [publish, { isLoading: publishing }] = usePublishInstagramPostMutation();

  const [enabled, setEnabled] = useState(null);
  const [businessId, setBusinessId] = useState(null);
  const [apiVersion, setApiVersion] = useState(null);
  const [accessToken, setAccessToken] = useState('');
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');

  const isEnabled = enabled ?? settings?.enabled ?? false;
  const bizId = businessId ?? settings?.business_id ?? '';
  const version = apiVersion ?? settings?.api_version ?? '';

  const handleSave = async () => {
    try {
      await updateSettings({
        enabled: isEnabled,
        business_id: bizId,
        api_version: version,
        access_token: accessToken,
      }).unwrap();
      setAccessToken('');
      toast.success('Instagram settings saved');
      refetch();
    } catch (err) {
      toast.error(err?.data?.detail || 'Failed to save Instagram settings');
    }
  };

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
      toast.success(`Published (media ${result.media_id || result.creation_id})`);
      setFile(null);
      setCaption('');
    } catch (err) {
      toast.error(err?.data?.detail || 'Failed to publish to Instagram');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 p-6">
      <section className="space-y-4 rounded-xl border border-default-200 p-5">
        <h2 className="text-lg font-semibold">Instagram settings</h2>
        <p className="text-sm text-default-500">
          Stored encrypted in the database. The access token is write-only: leave it blank to keep the saved one.
          {settings?.has_access_token && ` Saved token: ${settings.access_token_masked}`}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isEnabled}
            disabled={!canUpdate}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          Enable Instagram
        </label>
        <input
          className={inputClass}
          placeholder="Instagram business account ID"
          value={bizId}
          disabled={!canUpdate}
          onChange={(e) => setBusinessId(e.target.value)}
        />
        <input
          className={inputClass}
          placeholder="Graph API version (e.g. v24.0)"
          value={version}
          disabled={!canUpdate}
          onChange={(e) => setApiVersion(e.target.value)}
        />
        <input
          className={inputClass}
          type="password"
          autoComplete="new-password"
          placeholder="New access token (leave blank to keep)"
          value={accessToken}
          disabled={!canUpdate}
          onChange={(e) => setAccessToken(e.target.value)}
        />
        <button
          type="button"
          className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
          onClick={handleSave}
          disabled={!canUpdate || saving}
        >
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </section>

      <section className="space-y-2 rounded-xl border border-default-200 p-5">
        <h2 className="text-lg font-semibold">Account</h2>
        {accountError && (
          <p className="text-sm text-danger">{accountError?.data?.detail || 'Could not load account'}</p>
        )}
        {account && (
          <p className="text-sm">
            @{account.username} · {account.followers_count ?? 0} followers · {account.media_count ?? 0} posts
          </p>
        )}
      </section>

      <section className="space-y-4 rounded-xl border border-default-200 p-5">
        <h2 className="text-lg font-semibold">Publish a post</h2>
        <input
          type="file"
          accept="image/jpeg,image/png"
          disabled={!canUpdate}
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        <textarea
          className={inputClass}
          rows={4}
          maxLength={2200}
          placeholder="Caption"
          value={caption}
          disabled={!canUpdate}
          onChange={(e) => setCaption(e.target.value)}
        />
        <button
          type="button"
          className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
          onClick={handlePublish}
          disabled={!canUpdate || publishing}
        >
          {publishing ? 'Publishing…' : 'Publish to Instagram'}
        </button>
      </section>
    </div>
  );
}
