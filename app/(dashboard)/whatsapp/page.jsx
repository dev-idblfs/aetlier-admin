'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Chip, Select, SelectItem } from '@/lib/heroui';
import { DataTable, FormModal, ConfirmModal, ListPageLayout, StatsCard } from '@/components/ui';
import { ArrowRight, AlertCircle, Clock, MessageCircle, Send, ShieldCheck, Users, Zap } from '@/lib/icons';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { useGetWhatsAppWorkspaceQuery, useMutateWhatsAppWorkspaceMutation } from '@/redux/services/api';
import WorkflowForm from '@/components/whatsapp/WorkflowForm';
import CampaignForm from '@/components/whatsapp/CampaignForm';
import ConnectionPanel from '@/components/whatsapp/ConnectionPanel';
import ConversationPanel from '@/components/whatsapp/ConversationPanel';
import ScheduleForm from '@/components/whatsapp/ScheduleForm';

const NAV_ITEMS = [
  ['overview', 'Overview'], ['workflows', 'Automations'], ['campaigns', 'Campaigns'],
  ['conversations', 'Inbox'], ['jobs', 'Delivery'], ['templates', 'Templates'], ['coexistence', 'Connection'],
];

const dateTime = (value) => value ? new Date(`${value}Z`).toLocaleString() : '—';
const statusChip = (value, color = 'default') => <Chip size="sm" color={color} variant="flat" className="capitalize">{String(value).replaceAll('_', ' ')}</Chip>;

function IconTile({ icon: Icon, tone = 'green' }) {
  const tones = { green: 'bg-emerald-100 text-emerald-700', blue: 'bg-blue-100 text-blue-700', amber: 'bg-amber-100 text-amber-700', violet: 'bg-violet-100 text-violet-700' };
  return <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tones[tone]}`}><Icon className="h-5 w-5" aria-hidden="true" /></div>;
}

function ActionCard({ icon, tone, title, description, action, onPress, disabled = false }) {
  return <button type="button" onClick={onPress} disabled={disabled} className="group flex min-h-[122px] w-full items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50">
    <IconTile icon={icon} tone={tone} /><span className="min-w-0 flex-1"><span className="block font-semibold text-gray-900">{title}</span><span className="mt-1 block text-sm leading-5 text-gray-500">{description}</span><span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">{action}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span></span>
  </button>;
}

export default function WhatsAppPage() {
  const user = useSelector((state) => state.auth.user);
  const can = (permission) => hasPermission(user, permission);
  const canView = can(PERMISSIONS.WHATSAPP_READ);
  const canWorkflowEdit = can(PERMISSIONS.WHATSAPP_AUTOMATION_UPDATE);
  const canWorkflowActivate = can(PERMISSIONS.WHATSAPP_AUTOMATION_ACTIVATE);
  const canCampaignEdit = can(PERMISSIONS.WHATSAPP_CAMPAIGN_UPDATE);
  const canCampaignSend = can(PERMISSIONS.WHATSAPP_CAMPAIGN_SEND);
  const canConversationRead = can(PERMISSIONS.WHATSAPP_CONVERSATION_READ);
  const canConversationReply = can(PERMISSIONS.WHATSAPP_CONVERSATION_REPLY);
  const canIntegrationRead = can(PERMISSIONS.INTEGRATIONS_WHATSAPP_READ);
  const canIntegrationEdit = can(PERMISSIONS.INTEGRATIONS_WHATSAPP_UPDATE);
  const [view, setView] = useState('overview');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [modal, setModal] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [mutate, { isLoading: mutating }] = useMutateWhatsAppWorkspaceMutation();
  const activeData = useGetWhatsAppWorkspaceQuery({ resource: view, page, page_size: 25, ...(view === 'jobs' && status ? { status } : {}) }, { skip: !canView || ['overview', 'templates', 'coexistence'].includes(view) || (view === 'conversations' && !canConversationRead) });
  const overview = useGetWhatsAppWorkspaceQuery({ resource: 'overview' }, { skip: !canView });
  const templates = useGetWhatsAppWorkspaceQuery({ resource: 'templates' }, { skip: !canView || !['workflows', 'campaigns', 'templates'].includes(view) });
  const coexistence = useGetWhatsAppWorkspaceQuery({ resource: 'coexistence' }, { skip: !canView || !canIntegrationRead });
  const templateItems = templates.data?.items || [];
  const go = (nextView) => { setView(nextView); setPage(1); setStatus(''); };
  const save = async (request) => { await mutate(request).unwrap(); toast.success('WhatsApp changes saved'); };
  const confirm = (title, message, request) => setConfirmation({ title, message, request });
  const confirmAction = async () => { try { await save(confirmation.request); setConfirmation(null); } catch (error) { toast.error(getApiErrorMessage(error, 'Could not complete this action')); } };

  const workflowActions = (row) => [
    ...(canWorkflowEdit && !row.enabled ? [{ key: 'edit', label: 'Edit workflow', onClick: () => setModal({ type: 'workflow', row }) }] : []),
    ...(canWorkflowActivate ? [{ key: 'toggle', label: row.enabled ? 'Pause workflow' : 'Activate workflow', onClick: () => confirm(row.enabled ? 'Pause workflow?' : 'Activate workflow?', row.enabled ? 'Pending messages will wait until you resume this workflow.' : 'New eligible records will enter this workflow automatically.', { resource: `workflows/${row.id}/activation`, method: 'PATCH', body: { enabled: !row.enabled } }) }] : []),
  ];
  const campaignActions = (row) => [
    ...(canCampaignEdit && row.status === 'draft' ? [{ key: 'edit', label: 'Edit draft', onClick: () => setModal({ type: 'campaign', row }) }] : []),
    ...(canCampaignSend && row.status === 'draft' ? [{ key: 'schedule', label: 'Schedule', onClick: () => setModal({ type: 'schedule', row }) }] : []),
    ...(canCampaignSend && ['scheduled', 'paused'].includes(row.status) ? [{ key: 'pause', label: row.status === 'paused' ? 'Resume' : 'Pause', onClick: () => confirm(`${row.status === 'paused' ? 'Resume' : 'Pause'} campaign?`, 'Messages already accepted by WhatsApp cannot be recalled.', { resource: `campaigns/${row.id}/${row.status === 'paused' ? 'resume' : 'pause'}` }) }] : []),
    ...(canCampaignSend && ['draft', 'scheduled', 'paused'].includes(row.status) ? [{ key: 'cancel', label: 'Cancel campaign', color: 'danger', onClick: () => confirm('Cancel campaign?', 'Only pending messages will be cancelled.', { resource: `campaigns/${row.id}/cancel` }) }] : []),
  ];
  const conversationActions = (row) => [
    { key: 'open', label: 'Open conversation', onClick: () => setModal({ type: 'conversation', row }) },
    ...(canConversationReply && !row.opted_out ? [{ key: 'pause', label: row.paused ? 'Resume automation' : 'Pause automation', onClick: () => confirm(row.paused ? 'Resume automation?' : 'Pause automation?', 'This changes pending messages for this contact.', { resource: `conversations/${row.id}`, method: 'PATCH', body: { paused: !row.paused } }) }] : []),
  ];
  const columns = {
    workflows: [{ key: 'name', label: 'Workflow', priority: 'primary' }, { key: 'kind', label: 'Trigger', render: (row) => row.kind === 'lead' ? 'New lead' : 'Appointment completed' }, { key: 'steps', label: 'Steps', render: (row) => row.steps.map((step) => `${step.delay_hours}h`).join(' · ') }, { key: 'enabled', label: 'Status', render: (row) => statusChip(row.enabled ? 'active' : 'paused', row.enabled ? 'success' : 'default') }],
    campaigns: [{ key: 'name', label: 'Campaign', priority: 'primary' }, { key: 'audience', label: 'Audience', render: (row) => row.audience.kind }, { key: 'status', label: 'Status', render: (row) => statusChip(row.status) }, { key: 'scheduled_at', label: 'Scheduled', render: (row) => dateTime(row.scheduled_at) }],
    conversations: [{ key: 'phone', label: 'Contact', priority: 'primary' }, { key: 'paused', label: 'State', render: (row) => statusChip(row.opted_out ? 'opted out' : row.paused ? 'staff takeover' : 'available', row.opted_out ? 'danger' : row.paused ? 'warning' : 'success') }, { key: 'last_inbound_at', label: 'Last reply', render: (row) => dateTime(row.last_inbound_at) }],
    jobs: [{ key: 'template', label: 'Template', priority: 'primary', render: (row) => row.payload.template_name }, { key: 'status', label: 'Status', render: (row) => statusChip(row.status) }, { key: 'due_at', label: 'Scheduled', render: (row) => dateTime(row.due_at) }, { key: 'attempts', label: 'Attempts' }, { key: 'error', label: 'Delivery note' }],
  };

  if (!canView) return <ListPageLayout title="WhatsApp"><p>You do not have permission to view WhatsApp automation.</p></ListPageLayout>;

  return <ListPageLayout title="WhatsApp" breadcrumbs={[{ label: 'WhatsApp' }]}>
    <div className="overflow-hidden rounded-[28px] bg-slate-950 text-white shadow-xl"><div className="relative px-5 py-7 sm:px-8 sm:py-9"><div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" /><div className="relative max-w-3xl"><div className="mb-4 flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-400 text-slate-950"><MessageCircle className="h-6 w-6" aria-hidden="true" /></div><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Aetlier messaging hub</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Keep every conversation moving.</h1></div></div><p className="max-w-2xl text-sm leading-6 text-slate-300">Build calm, consent-aware follow-ups for leads and patients. Automation runs in the background, while your team keeps control of every reply.</p><div className="mt-6 flex flex-wrap items-center gap-3"><Chip color={coexistence.data?.connected ? 'success' : 'warning'} variant="flat">{coexistence.data?.connected ? 'Business app connected' : 'Connection needs attention'}</Chip><span className="inline-flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="h-4 w-4 text-emerald-300" /> Consent and opt-out checks are always on</span></div></div></div></div>
    <div className="mt-5 flex gap-2 overflow-x-auto border-b border-gray-200 pb-1" role="tablist" aria-label="WhatsApp workspace sections">{NAV_ITEMS.filter(([key]) => (key !== 'conversations' || canConversationRead) && (key !== 'coexistence' || canIntegrationRead)).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => go(key)} className={`whitespace-nowrap rounded-t-xl px-4 py-3 text-sm font-semibold transition ${view === key ? 'border-b-2 border-emerald-600 text-emerald-700' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>{label}</button>)}</div>
    {view === 'overview' && <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatsCard title="Active automations" value={overview.data?.active_workflows ?? '—'} icon={Zap} iconBg="bg-emerald-100" iconColor="text-emerald-700" /><StatsCard title="Queued messages" value={overview.data?.jobs?.pending ?? 0} icon={Clock} iconBg="bg-blue-100" iconColor="text-blue-700" /><StatsCard title="Active contacts" value={overview.data?.active_enrollments ?? 0} icon={Users} iconBg="bg-violet-100" iconColor="text-violet-700" /><StatsCard title="Needs attention" value={(overview.data?.jobs?.failed || 0) + (overview.data?.jobs?.unknown || 0)} icon={AlertCircle} iconBg="bg-amber-100" iconColor="text-amber-700" /></div>{!coexistence.data?.connected && <section className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-amber-700">One setup step left</p><h2 className="mt-1 text-lg font-semibold text-gray-900">Connect your WhatsApp Business app</h2><p className="mt-1 max-w-2xl text-sm text-gray-600">Finish Meta Embedded Signup before activating automations or campaigns.</p></div><Button color="warning" endContent={<ArrowRight className="h-4 w-4" />} onPress={() => go('coexistence')}>Finish connection</Button></section>}<div><div className="mb-3"><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Start here</p><h2 className="mt-1 text-xl font-bold text-gray-900">Choose your next move</h2></div><div className="grid gap-3 lg:grid-cols-3"><ActionCard icon={Zap} tone="green" title="Automate follow-ups" description="Create lead nurturing or post-appointment review sequences." action="Create automation" disabled={!canWorkflowEdit} onPress={() => { go('workflows'); setModal({ type: 'workflow' }); }} /><ActionCard icon={Send} tone="blue" title="Send a campaign" description="Target consented leads or patients with an approved template." action="Create campaign" disabled={!canCampaignEdit} onPress={() => { go('campaigns'); setModal({ type: 'campaign' }); }} /><ActionCard icon={MessageCircle} tone="violet" title="Open the inbox" description="See replies, take over a conversation, and resume when ready." action="View conversations" disabled={!canConversationRead} onPress={() => go('conversations')} /></div></div><section className="rounded-2xl border border-gray-200 bg-white p-5"><div className="flex items-start gap-3"><IconTile icon={ShieldCheck} tone="green" /><div><h2 className="font-semibold text-gray-900">Automation guardrails</h2><p className="mt-1 text-sm leading-6 text-gray-500">Every send rechecks phone verification, consent, opt-out state, and conversation takeover. A reply pauses the sequence, and uncertain deliveries are held instead of being duplicated.</p></div></div></section></div>}
    {view === 'coexistence' && canIntegrationRead && <ConnectionPanel canUpdate={canIntegrationEdit} />}
    {view === 'templates' && <DataTable data={templateItems} isLoading={templates.isFetching} emptyMessage="No approved templates found" columns={[{ key: 'name', label: 'Template', priority: 'primary' }, { key: 'language', label: 'Language' }, { key: 'category', label: 'Category' }, { key: 'status', label: 'Approval', render: (row) => statusChip(row.status, row.status === 'APPROVED' ? 'success' : 'warning') }, { key: 'body', label: 'Message', render: (row) => row.components?.find((component) => component.type === 'BODY')?.text || '—' }]} />}
    {['workflows', 'campaigns'].includes(view) && <div className="space-y-4"><div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">{view === 'workflows' ? 'Always-on journeys' : 'One-time outreach'}</p><h2 className="mt-1 text-xl font-bold text-gray-900">{view === 'workflows' ? 'Automations' : 'Campaigns'}</h2><p className="mt-1 text-sm text-gray-500">{view === 'workflows' ? 'Enroll new eligible records automatically after activation.' : 'Draft, preview, and schedule a consented audience.'}</p></div>{(view === 'workflows' ? canWorkflowEdit : canCampaignEdit) && <Button color="primary" onPress={() => setModal({ type: view === 'workflows' ? 'workflow' : 'campaign' })}>{view === 'workflows' ? 'New automation' : 'New campaign'}</Button>}</div><DataTable data={activeData.data?.items || []} isLoading={activeData.isFetching} error={activeData.error} onRetry={activeData.refetch} emptyMessage={`No ${view} yet`} columns={columns[view]} actions={view === 'workflows' ? workflowActions : campaignActions} /></div>}
    {['conversations', 'jobs'].includes(view) && <div className="space-y-4">{view === 'jobs' && <div className="max-w-xs"><Select label="Delivery status" selectedKeys={new Set([status || 'all'])} onSelectionChange={(keys) => { const selected = [...keys][0]; setStatus(selected === 'all' ? '' : selected); setPage(1); }}>{['all', 'pending', 'sending', 'sent', 'delivered', 'read', 'failed', 'unknown', 'skipped', 'cancelled'].map((value) => <SelectItem key={value}>{value}</SelectItem>)}</Select></div>}<DataTable data={activeData.data?.items || []} isLoading={activeData.isFetching} error={activeData.error} onRetry={activeData.refetch} page={page} totalPages={Math.max(1, Math.ceil((activeData.data?.total || 0) / 25))} onPageChange={setPage} emptyMessage={view === 'conversations' ? 'No conversations need attention' : 'No messages in the queue'} columns={columns[view]} actions={view === 'conversations' ? conversationActions : []} /></div>}
    <FormModal isOpen={Boolean(modal)} onOpenChange={(open) => !open && setModal(null)} title={modal?.type === 'conversation' ? modal.row.phone : modal?.type === 'schedule' ? 'Schedule campaign' : modal?.type === 'workflow' ? 'Automation workflow' : 'Campaign draft'} size="3xl" showFooter={false}>{modal?.type === 'workflow' && <WorkflowForm key={modal.row?.id || 'new-workflow'} workflow={modal.row} templates={templateItems} onClose={() => setModal(null)} onSave={(body) => save({ resource: modal.row ? `workflows/${modal.row.id}` : 'workflows', method: modal.row ? 'PUT' : 'POST', body })} />}{modal?.type === 'campaign' && <CampaignForm key={modal.row?.id || 'new-campaign'} campaign={modal.row} templates={templateItems} onClose={() => setModal(null)} onSave={(body) => save({ resource: modal.row ? `campaigns/${modal.row.id}` : 'campaigns', method: modal.row ? 'PUT' : 'POST', body })} />}{modal?.type === 'schedule' && <ScheduleForm campaign={modal.row} onClose={() => setModal(null)} onSave={(body) => save({ resource: `campaigns/${modal.row.id}/schedule`, body })} />}{modal?.type === 'conversation' && <ConversationPanel conversation={modal.row} canReply={canConversationReply} />}</FormModal>
    <ConfirmModal isOpen={Boolean(confirmation)} onClose={() => setConfirmation(null)} title={confirmation?.title} message={confirmation?.message} onConfirm={confirmAction} isLoading={mutating} confirmLabel="Confirm" />
  </ListPageLayout>;
}
