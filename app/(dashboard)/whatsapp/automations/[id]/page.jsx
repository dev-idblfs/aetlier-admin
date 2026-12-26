'use client';

export const dynamic = 'force-dynamic';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Button, Select, SelectItem, Switch } from '@/lib/heroui';
import { ConfirmModal, DataTable, EntityLink } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';
import { ArrowLeft } from '@/lib/icons';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import WorkflowBuilder, { workflowBody, workflowProblems } from '@/components/whatsapp/WorkflowBuilder';
import { STARTERS, fromDefinition, newId } from '@/components/whatsapp/workflowGraph';
import { NoAccess, SectionHeader, StatusChip, dateTime, label, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

const DEFAULT_SETTINGS = { reentry: 'once_per_trigger', exit_goals: [], on_reply: 'pause', respect_quiet_hours: true, send_window_hours: 24 };

/** Old linear workflows (steps with delay_hours) shown as wait → send chains. */
function legacySteps(steps = []) {
  return steps.flatMap((step) => [
    { id: newId('wait'), type: 'wait', mode: 'after_start', hours: step.delay_hours || 0, minutes: 0, at: '' },
    { id: newId('send_template'), type: 'send_template', message: { ...step, delay_hours: undefined } },
  ]).map((s) => (s.message ? { ...s, message: Object.fromEntries(Object.entries(s.message).filter(([, v]) => v !== undefined)) } : s));
}

function toForm(workflow) {
  return {
    name: workflow.name,
    trigger: workflow.trigger || { event: workflow.kind === 'review' ? 'appointment.completed' : 'lead.created' },
    settings: { ...DEFAULT_SETTINGS, ...(workflow.settings || {}) },
    steps: workflow.definition ? fromDefinition(workflow.definition) : legacySteps(workflow.steps),
    useFilter: Boolean(workflow.trigger?.filter?.rules?.length),
  };
}

function blankForm(starterKey) {
  const starter = STARTERS.find((s) => s.key === starterKey);
  const built = starter?.build();
  return {
    name: starter?.name || '',
    trigger: built?.trigger || { event: 'lead.created' },
    settings: { ...DEFAULT_SETTINGS, ...(built?.settings || {}) },
    steps: built?.steps || [],
    useFilter: false,
  };
}

export default function WhatsAppAutomationPage() {
  const { id } = useParams();
  const params = useSearchParams();
  const router = useRouter();
  const access = useWhatsAppAccess();
  const hrefFor = useEntityHref();
  const isNew = id === 'new';
  const workflow = useGetWhatsAppWorkspaceQuery({ resource: `workflows/${id}` }, { skip: isNew || !access.read });
  const stats = useGetWhatsAppWorkspaceQuery({ resource: `workflows/${id}/stats` }, { skip: isNew || !access.read, pollingInterval: 60000 });
  const [enrollmentStatus, setEnrollmentStatus] = useState('');
  const [page, setPage] = useState(1);
  const enrollments = useGetWhatsAppWorkspaceQuery({ resource: `workflows/${id}/enrollments`, page, page_size: 25, ...(enrollmentStatus ? { status: enrollmentStatus } : {}) }, { skip: isNew || !access.read });
  const templates = useGetWhatsAppWorkspaceQuery({ resource: 'templates' });
  const settings = useGetWhatsAppWorkspaceQuery({ resource: 'settings' });
  const [form, setForm] = useState(() => (isNew ? blankForm(params.get('starter')) : null));
  const [problems, setProblems] = useState([]);
  const [stopping, setStopping] = useState(null);
  const [run, { isLoading }] = useWorkspaceAction();

  const [loadedId, setLoadedId] = useState(null);
  if (!isNew && workflow.data && loadedId !== workflow.data.id) {
    setLoadedId(workflow.data.id);
    setForm(toForm(workflow.data));
  }

  const nodeStats = useMemo(() => stats.data?.nodes || {}, [stats.data]);
  if (!access.read) return <NoAccess what="automations" />;
  const row = workflow.data;
  const locked = !isNew && (row?.enabled || !access.automationEdit);

  const save = async () => {
    const found = workflowProblems(form, templates.data?.items || [], settings.data?.effective_link_base_url);
    setProblems(found);
    if (found.length) return;
    try {
      const body = workflowBody(form);
      const saved = await run(isNew ? { resource: 'workflows', body } : { resource: `workflows/${id}`, method: 'PUT', body }, 'Automation saved', { quiet: true });
      if (isNew) router.replace(`/whatsapp/automations/${saved.id}`);
      else setForm(toForm(saved));
    } catch (e) { setProblems([getApiErrorMessage(e, 'Could not save the automation')]); }
  };
  const toggle = async (enabled) => {
    try { await run({ resource: `workflows/${id}/activation`, method: 'PATCH', body: { enabled } }, enabled ? 'Automation is live' : 'Automation paused', { quiet: true }); setProblems([]); }
    catch (e) { setProblems([getApiErrorMessage(e, 'Could not change the automation')]); }
  };

  if (!isNew && workflow.isLoading) return <p className="text-sm text-gray-500">Loading…</p>;
  if (!isNew && workflow.error) return <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(workflow.error, 'Automation not found')}</p>;
  if (!form) return null;

  return (
    <div className="space-y-5">
      <Link href="/whatsapp/automations" className="inline-flex min-h-11 items-center gap-1 text-sm text-gray-600 hover:text-gray-900"><ArrowLeft className="h-4 w-4" />All automations</Link>
      <SectionHeader eyebrow={isNew ? 'New automation' : `Version ${row?.version || 1}`} title={form.name || 'Untitled automation'}
        description={!isNew && stats.data ? `${stats.data.enrollments.active || 0} in progress · ${stats.data.enrollments.completed || 0} finished · ${stats.data.enrollments.stopped || 0} stopped` : 'Build the steps, save, then switch it on.'}
        actions={<>
          {!isNew && access.automationActivate && <Switch isSelected={Boolean(row?.enabled)} onValueChange={toggle} isDisabled={isLoading}>{row?.enabled ? 'Live' : 'Paused'}</Switch>}
          {!locked && access.automationEdit && <Button color="primary" onPress={save} isLoading={isLoading}>Save</Button>}
        </>} />
      {problems.length > 0 && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {problems.length === 1 ? problems[0] : <ul className="list-disc pl-5">{problems.slice(0, 8).map((p) => <li key={p}>{p}</li>)}</ul>}
        </div>
      )}
      <WorkflowBuilder form={form} onChange={setForm} locked={locked} stats={nodeStats} selfId={isNew ? null : id} />

      {!isNew && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-semibold text-gray-900">People in this automation</h2>
              {stats.data && Object.keys(stats.data.exit_reasons || {}).length > 0 && (
                <p className="text-sm text-gray-500">Top stop reasons: {Object.entries(stats.data.exit_reasons).slice(0, 3).map(([r, n]) => `${r} (${n})`).join(', ')}</p>
              )}
            </div>
            <div className="w-full sm:w-48"><Select aria-label="Filter by status" value={enrollmentStatus} onChange={(v) => { setEnrollmentStatus(v || ''); setPage(1); }}>
              {[['', 'Everyone'], ['active', 'In progress'], ['waiting', 'Waiting'], ['completed', 'Finished'], ['stopped', 'Stopped'], ['skipped', 'Skipped']]
                .map(([k, text]) => <SelectItem key={k} textValue={text}>{text}</SelectItem>)}
            </Select></div>
          </div>
          <DataTable data={enrollments.data?.items || []} isLoading={enrollments.isFetching && !enrollments.data} error={enrollments.error} onRetry={enrollments.refetch}
            page={page} totalPages={Math.max(1, Math.ceil((enrollments.data?.total || 0) / 25))} onPageChange={setPage} emptyMessage="Nobody has entered yet"
            columns={[
              { key: 'contact', label: 'Contact', priority: 'primary', render: (e) => <div><EntityLink href={hrefFor('users', e.contact?.id)} className="font-medium">{e.contact?.name || 'Unknown'}</EntityLink><p className="text-xs text-gray-500">{e.contact?.phone}</p></div> },
              { key: 'status', label: 'Status', render: (e) => <StatusChip value={e.status} /> },
              { key: 'current_node_id', label: 'At step', hideBelow: 'lg', render: (e) => (e.current_node_id ? label(e.current_node_id.replace(/_[a-z0-9]+$/, '')) : '—') },
              { key: 'next_run_at', label: 'Next action', hideBelow: 'lg', render: (e) => dateTime(e.next_run_at) },
              { key: 'reason', label: 'Why it stopped', hideBelow: 'xl', render: (e) => e.reason || '—' },
              { key: 'created_at', label: 'Started', hideBelow: 'xl', render: (e) => dateTime(e.created_at) },
            ]}
            actions={(e) => (access.automationActivate && ['active', 'waiting'].includes(e.status) ? [{ key: 'stop', label: 'Stop for this contact', color: 'danger', onClick: () => setStopping(e) }] : [])} />
        </section>
      )}
      <ConfirmModal isOpen={Boolean(stopping)} onClose={() => setStopping(null)} type="danger" title="Stop for this contact?"
        message="They receive no more messages from this automation." confirmLabel="Stop" isLoading={isLoading}
        onConfirm={async () => { try { await run({ resource: `enrollments/${stopping.id}/stop` }, 'Stopped'); setStopping(null); } catch { /* toast */ } }} />
    </div>
  );
}
