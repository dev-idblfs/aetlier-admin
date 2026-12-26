'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Button, Select, SelectItem } from '@/lib/heroui';
import { DataTable, EntityLink, FormModal } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';
import { ArrowLeft, Download } from '@/lib/icons';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { downloadTextFile } from '@/utils/fileDownload';
import { useExportListCsvMutation, useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import ScheduleForm from '@/components/whatsapp/ScheduleForm';
import { SendTimeline, sendEstimate } from '@/components/whatsapp/SendTimePicker';
import { Funnel, MiniBars, NoAccess, SectionHeader, StatusChip, dateTime, shortTime, toDate, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

const STAGES = [
  { key: '', label: 'Everyone' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'read', label: 'Read' },
  { key: 'clicked', label: 'Clicked a link' },
  { key: 'replied', label: 'Replied' },
  { key: 'no_reply', label: 'Sent, no reply' },
  { key: 'pending', label: 'Waiting to send' },
  { key: 'skipped', label: 'Skipped' },
  { key: 'failed', label: 'Failed' },
];
const RETARGET = ['clicked', 'replied', 'no_reply', 'read', 'delivered', 'failed'];

/** Where the campaign is in time: not scheduled, waiting to start, sending, or paused. */
function Timing({ campaign, pending, canSend, onSchedule }) {
  if (!campaign) return null;
  const start = toDate(campaign.scheduled_at);
  const box = (children) => <section className="space-y-2 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">{children}</section>;
  if (campaign.status === 'draft') {
    return box(<>
      <h2 className="font-semibold text-gray-900">When to send</h2>
      <p className="text-sm text-gray-600">This campaign is a draft and has no send time yet. Nothing goes out until it is scheduled.</p>
      {canSend ? <Button color="primary" onPress={onSchedule}>Send or schedule</Button>
        : <p className="text-sm text-gray-500">Someone with permission to send campaigns needs to schedule it.</p>}
    </>);
  }
  if (campaign.status === 'paused') {
    return box(<>
      <h2 className="font-semibold text-gray-900">Paused</h2>
      <p className="text-sm text-gray-600">{pending} message{pending === 1 ? '' : 's'} waiting. Resume it from the campaigns list; waiting messages get a fresh 24-hour window.</p>
    </>);
  }
  if (campaign.status !== 'scheduled' || !pending) return null;
  if (start && start > new Date()) {
    return box(<>
      <h2 className="font-semibold text-gray-900">Starts {start.toLocaleString()}</h2>
      <SendTimeline start={start} recipients={pending} ratePerMinute={campaign.send_rate_per_minute} respectQuietHours={campaign.respect_quiet_hours} />
    </>);
  }
  const { pace, minutes } = sendEstimate(pending, campaign.send_rate_per_minute);
  return box(<>
    <h2 className="font-semibold text-gray-900">Sending now</h2>
    <p className="text-sm text-gray-600">{pending} message{pending === 1 ? '' : 's'} still waiting, going out at up to {pace} per minute (about {minutes} more minute{minutes === 1 ? '' : 's'}{campaign.respect_quiet_hours ? ', plus any quiet hours' : ''}). This page refreshes every 30 seconds.</p>
  </>);
}

export default function WhatsAppCampaignDetailPage() {
  const { id } = useParams();
  const params = useSearchParams();
  const access = useWhatsAppAccess();
  const hrefFor = useEntityHref();
  const [stage, setStage] = useState('');
  const [page, setPage] = useState(1);
  const live = { skip: !access.read, pollingInterval: 30000 };
  const stats = useGetWhatsAppWorkspaceQuery({ resource: `campaigns/${id}/stats` }, live);
  const detail = useGetWhatsAppWorkspaceQuery({ resource: `campaigns/${id}` }, live);
  const [scheduling, setScheduling] = useState(false);
  const recipients = useGetWhatsAppWorkspaceQuery({ resource: `campaigns/${id}/recipients`, page, page_size: 25, ...(stage ? { stage } : {}) }, live);
  const [runExport, { isLoading: exporting }] = useExportListCsvMutation();
  const [run, { isLoading }] = useWorkspaceAction();
  if (!access.read) return <NoAccess what="campaigns" />;

  const data = stats.data;
  const campaign = data?.campaign;
  const scheduledCount = params.get('scheduled');
  const stageLabel = STAGES.find((s) => s.key === stage)?.label || 'Everyone';

  const exportCsv = async () => {
    try {
      const csv = await runExport({ path: `/admin/whatsapp/campaigns/${id}/recipients/export`, params: { stage } }).unwrap();
      downloadTextFile(csv, `whatsapp-campaign-${(campaign?.name || id).replace(/\W+/g, '-').toLowerCase()}${stage ? `-${stage}` : ''}.csv`, 'text/csv;charset=utf-8');
    } catch (e) { toast.error(getApiErrorMessage(e, 'Export failed')); }
  };
  const retarget = async (key) => {
    const name = `${campaign?.name} · ${STAGES.find((s) => s.key === key)?.label}`.slice(0, 120);
    try {
      const audience = await run({ resource: `campaigns/${id}/audiences?stage=${key}&name=${encodeURIComponent(name)}` }, null, { quiet: true });
      toast.success(`Audience “${audience.name}” created with ${audience.added} contacts`);
    } catch (e) { toast.error(getApiErrorMessage(e, 'Could not create the audience')); }
  };

  return (
    <div className="space-y-5">
      <Link href="/whatsapp/campaigns" className="inline-flex min-h-11 items-center gap-1 text-sm text-gray-600 hover:text-gray-900"><ArrowLeft className="h-4 w-4" />All campaigns</Link>
      <SectionHeader eyebrow="Campaign results" title={campaign?.name || 'Campaign'}
        description={campaign ? <span className="inline-flex flex-wrap items-center gap-2"><StatusChip value={campaign.status} />{campaign.scheduled_at && <span>Send time {dateTime(campaign.scheduled_at)}</span>}</span> : null}
        actions={access.messageRead && <Button variant="flat" startContent={<Download className="h-4 w-4" />} isLoading={exporting} onPress={exportCsv}>Export {stage ? stageLabel.toLowerCase() : 'recipients'}</Button>} />
      {detail.data && (
        <nav aria-label="Related" className="flex flex-wrap gap-x-4 text-sm">
          {detail.data.audience_id && access.audienceRead && <Link className="inline-flex min-h-11 items-center font-medium text-emerald-700 hover:underline" href={`/whatsapp/audiences?audience=${detail.data.audience_id}`}>Audience</Link>}
          {detail.data.message?.template_name && access.templateRead && <Link className="inline-flex min-h-11 items-center font-medium text-emerald-700 hover:underline" href="/whatsapp/templates">Template: {detail.data.message.template_name}</Link>}
          {access.messageRead && <Link className="inline-flex min-h-11 items-center font-medium text-emerald-700 hover:underline" href="/whatsapp/delivery">Delivery log</Link>}
        </nav>
      )}
      {scheduledCount && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Scheduled for {scheduledCount} recipients{campaign?.scheduled_at ? `, starting ${dateTime(campaign.scheduled_at)}` : ''}.</p>}
      <Timing campaign={detail.data} pending={data?.pending || 0} canSend={access.campaignSend} onSchedule={() => setScheduling(true)} />
      <FormModal isOpen={scheduling} onOpenChange={setScheduling} title="Send or schedule" showFooter={false}>
        {scheduling && detail.data && <ScheduleForm campaign={detail.data} onClose={() => setScheduling(false)}
          onSave={(body) => run({ resource: `campaigns/${id}/schedule`, body }, 'Campaign scheduled', { quiet: true })} />}
      </FormModal>
      {stats.error && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(stats.error, 'Could not load results')}</p>}

      {data && (
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 lg:col-span-2">
            <h2 className="mb-4 font-semibold text-gray-900">Funnel</h2>
            <Funnel stages={data.funnel} />
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
              {[['Waiting', data.pending], ['Skipped', data.skipped], ['Failed', data.failed], ['Opted out', data.opted_out], ['Total clicks', data.total_clicks]].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-gray-50 p-2"><dt className="text-xs text-gray-500">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
              ))}
            </dl>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
            <h2 className="font-semibold text-gray-900">Follow up</h2>
            <p className="mb-3 text-sm text-gray-500">Save a group from this campaign as an audience, then send it a follow-up campaign or start an automation.</p>
            <div className="flex flex-wrap gap-2">
              {RETARGET.map((key) => <Button key={key} size="sm" variant="flat" isDisabled={!access.audienceManage} isLoading={isLoading} onPress={() => retarget(key)}>{STAGES.find((s) => s.key === key).label}</Button>)}
            </div>
            {!access.audienceManage && <p className="mt-2 text-xs text-gray-500">You need audience permission to save groups.</p>}
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 lg:col-span-3">
            <h2 className="mb-4 font-semibold text-gray-900">Over time</h2>
            {data.timeline.length ? <MiniBars points={data.timeline.map((p) => ({ ...p, label: shortTime(p.at) }))} series={[
              { key: 'sent', label: 'Sent', className: 'bg-gray-300' },
              { key: 'delivered', label: 'Delivered', className: 'bg-emerald-300' },
              { key: 'read', label: 'Read', className: 'bg-emerald-600' },
              { key: 'clicked', label: 'Clicked', className: 'bg-blue-500' },
              { key: 'replied', label: 'Replied', className: 'bg-violet-500' },
            ]} /> : <p className="text-sm text-gray-500">Nothing sent yet.</p>}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-semibold text-gray-900">Recipients</h2>
          <div className="w-full sm:w-56"><Select aria-label="Filter recipients by stage" value={stage} onChange={(v) => { setStage(v || ''); setPage(1); }}>
            {STAGES.map((s) => <SelectItem key={s.key} textValue={s.label}>{s.label}</SelectItem>)}
          </Select></div>
        </div>
        <DataTable data={(recipients.data?.items || []).map((row) => ({ ...row, id: row.job_id }))} isLoading={recipients.isFetching && !recipients.data} error={recipients.error} onRetry={recipients.refetch}
          page={page} totalPages={Math.max(1, Math.ceil((recipients.data?.total || 0) / 25))} onPageChange={setPage}
          emptyMessage={`No recipients in “${stageLabel}”`}
          columns={[
            { key: 'name', label: 'Contact', priority: 'primary', render: (row) => <div><EntityLink href={hrefFor('users', row.user_id)} className="font-medium">{row.name || 'Unknown'}</EntityLink><p className="text-xs text-gray-500">{row.phone}</p></div> },
            { key: 'stage', label: 'Reached', render: (row) => <span className="inline-flex items-center gap-1"><StatusChip value={row.stage} />{row.opted_out && <StatusChip value="opted out" color="danger" />}</span> },
            { key: 'sent_at', label: 'Sent', hideBelow: 'lg', render: (row) => dateTime(row.sent_at) },
            { key: 'read_at', label: 'Read', hideBelow: 'xl', render: (row) => dateTime(row.read_at) },
            { key: 'error', label: 'Problem', hideBelow: 'lg', render: (row) => row.error || '—' },
            { key: 'conversation_id', label: '', render: (row) => (row.conversation_id && access.conversationRead
              ? <Link className="text-sm text-emerald-700 hover:underline" href={`/whatsapp/inbox?conversation=${row.conversation_id}`}>Open chat</Link> : null) },
          ]} />
      </section>
    </div>
  );
}
