'use client';

import { useState } from 'react';
import { CreateNewButton } from '@/features/quick-create/QuickCreate';
import { Button, Checkbox, Input, Select, SelectItem, Switch, Textarea } from '@/lib/heroui';
import { Plus, Trash2 } from '@/lib/icons';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import FilterBuilder from './FilterBuilder';
import MessageComposer, { messageProblems } from './MessageComposer';
import { BRANCHING, STEP_TYPES, allSteps, newStep, toDefinition, updateStep } from './workflowGraph';

export const TRIGGERS = [
  { key: 'lead.created', label: 'A new lead arrives' },
  { key: 'lead.status_changed', label: 'A lead changes status' },
  { key: 'appointment.booked', label: 'An appointment is booked' },
  { key: 'appointment.confirmed', label: 'An appointment is confirmed' },
  { key: 'appointment.completed', label: 'A visit is completed' },
  { key: 'appointment.cancelled', label: 'An appointment is cancelled' },
  { key: 'appointment.no_show', label: 'A patient misses an appointment' },
  { key: 'invoice.paid', label: 'An invoice is paid' },
  { key: 'whatsapp.keyword', label: 'Someone sends a keyword on WhatsApp' },
  { key: 'whatsapp.campaign_clicked', label: 'Someone clicks a campaign link' },
  { key: 'whatsapp.campaign_replied', label: 'Someone replies to a campaign' },
  { key: 'audience.member_added', label: 'Someone is added to an audience' },
  { key: 'whatsapp.ad_click', label: 'A chat starts from a Meta ad' },
];
const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'];
const GOALS = [
  { key: 'appointment_booked', label: 'They book an appointment' },
  { key: 'lead_converted', label: 'The lead is converted' },
  { key: 'review_received', label: 'They leave a review' },
];
const EVENTS = { reply: 'reply', click: 'click a link', booking: 'book' };
const STEP_LABEL = Object.fromEntries(STEP_TYPES.map((s) => [s.type, s.label]));
const csv = (list) => (list || []).join(', ');
const fromCsv = (text) => text.split(',').map((t) => t.trim()).filter(Boolean);

function AddStep({ onAdd }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-dashed sm:min-h-0 border-gray-300 px-3 py-1 text-xs text-gray-600 hover:border-emerald-500 hover:text-emerald-700"><Plus className="h-3 w-3" />Add step</button>;
  }
  return (
    <div className="grid gap-1 rounded-xl border border-gray-200 bg-white p-2 sm:grid-cols-2">
      {STEP_TYPES.map((s) => (
        <button key={s.type} type="button" onClick={() => { onAdd(newStep(s.type)); setOpen(false); }}
          className="rounded-lg px-3 py-2 text-left text-sm hover:bg-emerald-50">
          <span className="font-medium text-gray-900">{s.label}</span><span className="block text-xs text-gray-500">{s.hint}</span>
        </button>
      ))}
      <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg px-3 py-2 text-left text-sm text-gray-500 hover:bg-gray-50">Cancel</button>
    </div>
  );
}

function StepStats({ stats }) {
  if (!stats) return null;
  const parts = [['entered', 'reached'], ['waiting', 'waiting here'], ['sent', 'sent'], ['read', 'read'], ['clicked', 'clicked'], ['replied', 'replied']]
    .filter(([k]) => stats[k]).map(([k, text]) => `${stats[k]} ${text}`);
  return parts.length ? <p className="mt-2 text-xs text-emerald-700">{parts.join(' · ')}</p> : null;
}

function StepFields({ step, set, ctx }) {
  switch (step.type) {
    case 'send_template':
      return <MessageComposer value={step.message} onChange={(message) => set({ message })} templates={ctx.templates} disabled={ctx.locked} />;
    case 'send_text':
      return <Textarea label="Message" value={step.text} onValueChange={(text) => set({ text })} minRows={3} isDisabled={ctx.locked}
        description="Skipped if the contact has not messaged you in the last 24 hours. Use {first_name} and other variables." />;
    case 'wait':
      return (
        <div className="grid gap-3 sm:grid-cols-3">
          <Select label="Wait" value={step.mode} onChange={(mode) => set({ mode })} isDisabled={ctx.locked}>
            <SelectItem key="duration" textValue="For a while">For a while</SelectItem>
            <SelectItem key="until_time" textValue="Until a time of day">Until a time of day</SelectItem>
            <SelectItem key="after_start" textValue="Until N hours after start">Until N hours after start</SelectItem>
          </Select>
          {step.mode === 'until_time'
            ? <Input type="time" label="Time (clinic time)" value={step.at || ''} onValueChange={(at) => set({ at })} isDisabled={ctx.locked} />
            : <>
              <Input type="number" min={0} label="Hours" value={String(step.hours ?? 0)} onValueChange={(hours) => set({ hours })} isDisabled={ctx.locked} />
              <Input type="number" min={0} max={59} label="Minutes" value={String(step.minutes ?? 0)} onValueChange={(minutes) => set({ minutes })} isDisabled={ctx.locked} />
            </>}
        </div>
      );
    case 'wait_for_event':
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Wait until they" value={step.event} onChange={(event) => set({ event })} isDisabled={ctx.locked}>
            {Object.entries(EVENTS).map(([k, text]) => <SelectItem key={k} textValue={text}>{text}</SelectItem>)}
          </Select>
          <Input type="number" min={1} label="Give up after (hours)" value={String(step.timeout_hours)} onValueChange={(timeout_hours) => set({ timeout_hours })} isDisabled={ctx.locked} />
        </div>
      );
    case 'condition':
      return <FilterBuilder value={step.filter} onChange={(filter) => set({ filter })} fields={ctx.fields} />;
    case 'update_lead':
      return (
        <Select label="Set lead status to" value={step.status || ''} onChange={(status) => set({ status })} isDisabled={ctx.locked}>
          {LEAD_STATUSES.map((s) => <SelectItem key={s} textValue={s}>{s.toLowerCase()}</SelectItem>)}
        </Select>
      );
    case 'tag_contact':
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Add tags" placeholder="hot, botox" value={csv(step.add)} onValueChange={(v) => set({ add: fromCsv(v) })} isDisabled={ctx.locked} />
          <Input label="Remove tags" value={csv(step.remove)} onValueChange={(v) => set({ remove: fromCsv(v) })} isDisabled={ctx.locked} />
        </div>
      );
    case 'notify_staff':
      return <Input label="Notification" value={step.message} onValueChange={(message) => set({ message })} isDisabled={ctx.locked}
        description="Goes to the lead's assigned staff member in the admin inbox." />;
    case 'enroll_workflow':
      return (
        <Select label="Automation" value={step.workflow_id} onChange={(workflow_id) => set({ workflow_id })} isDisabled={ctx.locked}>
          {ctx.workflows.map((w) => <SelectItem key={w.id} textValue={w.name}>{w.name}</SelectItem>)}
        </Select>
      );
    default:
      return <p className="text-sm text-gray-500">The automation ends for this contact.</p>;
  }
}

function branchTitles(step) {
  if (step.type === 'condition') return ['If yes', 'Otherwise'];
  const hours = Number(step.timeout_hours) || 0;
  return [`If they ${EVENTS[step.event]}`, `If not within ${hours} hour${hours === 1 ? '' : 's'}`];
}

function Lane({ steps, onChange, ctx, depth = 0 }) {
  const set = (id, patch) => onChange(updateStep(steps, id, (s) => ({ ...s, ...patch })));
  const remove = (id) => onChange(updateStep(steps, id, () => null));
  const insert = (index, step) => onChange([...steps.slice(0, index), step, ...steps.slice(index)]);
  return (
    <ol className="space-y-2">
      {steps.map((step, index) => (
        <li key={step.id} className="space-y-2">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900"><span className="mr-2 text-xs font-normal text-gray-400">{index + 1}</span>{STEP_LABEL[step.type]}</p>
              {!ctx.locked && <Button isIconOnly size="sm" variant="light" className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8" aria-label={`Remove ${STEP_LABEL[step.type]} step`} onPress={() => remove(step.id)}><Trash2 className="h-4 w-4" /></Button>}
            </div>
            <StepFields step={step} set={(patch) => set(step.id, patch)} ctx={ctx} />
            <StepStats stats={ctx.stats?.[step.id]} />
          </div>
          {BRANCHING[step.type] && (
            <div className="grid gap-3 border-l-2 border-emerald-200 pl-3 md:grid-cols-2">
              {branchTitles(step).map((title, laneIndex) => (
                <div key={title} className="space-y-2 rounded-xl bg-gray-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</p>
                  <Lane depth={depth + 1} steps={step.lanes[laneIndex]} ctx={ctx}
                    onChange={(lane) => set(step.id, { lanes: step.lanes.map((l, i) => (i === laneIndex ? lane : l)) })} />
                  {step.lanes[laneIndex].length === 0 && <p className="text-xs text-gray-500">Nothing extra; continues with the next step.</p>}
                </div>
              ))}
            </div>
          )}
          {!ctx.locked && <AddStep onAdd={(s) => insert(index + 1, s)} />}
        </li>
      ))}
      {steps.length === 0 && !ctx.locked && <li><AddStep onAdd={(s) => insert(0, s)} /></li>}
    </ol>
  );
}

/** Problems that block saving, in plain words. */
export function workflowProblems(form, templates, linkBase) {
  const problems = [];
  if (!form.name.trim()) problems.push('Name the automation');
  const t = form.trigger;
  if (t.event === 'whatsapp.keyword' && !(t.keywords || []).length) problems.push('Add at least one keyword');
  if (t.event === 'lead.status_changed' && !(t.statuses || []).length) problems.push('Choose the lead statuses that start it');
  if (t.event === 'audience.member_added' && !t.audience_id) problems.push('Choose the audience');
  const steps = allSteps(form.steps);
  if (!steps.length) problems.push('Add at least one step');
  steps.forEach((s, i) => {
    const where = `Step ${STEP_LABEL[s.type]} (${i + 1})`;
    if (s.type === 'send_template') {
      const template = templates.find((x) => x.name === s.message.template_name && x.language === s.message.language && x.status === 'APPROVED');
      const issue = messageProblems(s.message, template, linkBase)[0];
      if (issue) problems.push(`${where}: ${issue}`);
    }
    if (s.type === 'send_text' && !s.text.trim()) problems.push(`${where}: write the message`);
    if (s.type === 'wait' && s.mode === 'until_time' && !s.at) problems.push(`${where}: choose a time`);
    if (s.type === 'wait' && s.mode === 'duration' && !Number(s.hours) && !Number(s.minutes)) problems.push(`${where}: set a duration`);
    if (s.type === 'notify_staff' && !s.message.trim()) problems.push(`${where}: write the notification`);
    if (s.type === 'enroll_workflow' && !s.workflow_id) problems.push(`${where}: choose the automation`);
  });
  return problems;
}

/** Request body for POST/PUT /workflows. */
export function workflowBody(form) {
  const trigger = { event: form.trigger.event };
  if (form.trigger.event === 'lead.status_changed') trigger.statuses = form.trigger.statuses;
  if (form.trigger.event === 'whatsapp.keyword') Object.assign(trigger, { keywords: form.trigger.keywords, keyword_match: form.trigger.keyword_match || 'exact' });
  if (form.trigger.event.startsWith('whatsapp.campaign_') && form.trigger.campaign_id) trigger.campaign_id = form.trigger.campaign_id;
  if (form.trigger.event === 'audience.member_added') trigger.audience_id = form.trigger.audience_id;
  if (form.useFilter && form.trigger.filter?.rules?.length) trigger.filter = form.trigger.filter;
  return {
    name: form.name.trim(), trigger, definition: toDefinition(form.steps),
    settings: { ...form.settings, send_window_hours: Number(form.settings.send_window_hours) || 24 },
  };
}

export default function WorkflowBuilder({ form, onChange, locked, stats, selfId }) {
  const templates = useGetWhatsAppWorkspaceQuery({ resource: 'templates' });
  const fields = useGetWhatsAppWorkspaceQuery({ resource: 'audiences/fields' });
  const audiences = useGetWhatsAppWorkspaceQuery({ resource: 'audiences', page_size: 100 });
  const campaigns = useGetWhatsAppWorkspaceQuery({ resource: 'campaigns', page_size: 100 });
  const workflows = useGetWhatsAppWorkspaceQuery({ resource: 'workflows', page_size: 100 });
  const set = (patch) => onChange({ ...form, ...patch });
  const setTrigger = (patch) => set({ trigger: { ...form.trigger, ...patch } });
  const setSettings = (patch) => set({ settings: { ...form.settings, ...patch } });
  const ctx = {
    locked, stats,
    templates: templates.data?.items || [],
    fields: fields.data?.items || [],
    workflows: (workflows.data?.items || []).filter((w) => w.id !== selfId),
  };
  const t = form.trigger;

  return (
    <div className="grid gap-5 xl:grid-cols-[22rem_1fr]">
      <div className="space-y-4">
        <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          <h2 className="font-semibold text-gray-900">When it starts</h2>
          <Input label="Automation name" value={form.name} onValueChange={(name) => set({ name })} isDisabled={locked} isRequired />
          <Select label="Trigger" value={t.event} onChange={(event) => setTrigger({ event })} isDisabled={locked}>
            {TRIGGERS.map((x) => <SelectItem key={x.key} textValue={x.label}>{x.label}</SelectItem>)}
          </Select>
          {t.event === 'lead.status_changed' && (
            <fieldset className="space-y-1"><legend className="text-sm text-gray-600">Changed to</legend>
              {LEAD_STATUSES.map((s) => <Checkbox key={s} isDisabled={locked} isSelected={(t.statuses || []).includes(s)}
                onValueChange={(on) => setTrigger({ statuses: on ? [...(t.statuses || []), s] : (t.statuses || []).filter((x) => x !== s) })}>{s.toLowerCase()}</Checkbox>)}
            </fieldset>
          )}
          {t.event === 'whatsapp.keyword' && <>
            <Input label="Keywords" placeholder="price, offer" value={csv(t.keywords)} onValueChange={(v) => setTrigger({ keywords: fromCsv(v) })} isDisabled={locked} />
            <Select label="Match" value={t.keyword_match || 'exact'} onChange={(keyword_match) => setTrigger({ keyword_match })} isDisabled={locked}>
              <SelectItem key="exact" textValue="Whole message is the keyword">Whole message is the keyword</SelectItem>
              <SelectItem key="contains" textValue="Message contains the keyword">Message contains the keyword</SelectItem>
            </Select>
          </>}
          {t.event.startsWith('whatsapp.campaign_') && (
            <Select label="Campaign" value={t.campaign_id || ''} onChange={(campaign_id) => setTrigger({ campaign_id: campaign_id || null })} placeholder="Any campaign" isDisabled={locked}>
              {(campaigns.data?.items || []).map((c) => <SelectItem key={c.id} textValue={c.name}>{c.name}</SelectItem>)}
            </Select>
          )}
          {t.event === 'audience.member_added' && (
            <Select label="Audience" value={t.audience_id || ''} onChange={(audience_id) => setTrigger({ audience_id })} isDisabled={locked}>
              {(audiences.data?.items || []).filter((a) => a.kind === 'static').map((a) => <SelectItem key={a.id} textValue={a.name}>{a.name}</SelectItem>)}
            </Select>
          )}
          {t.event === 'audience.member_added' && !locked && (
            <CreateNewButton type="audience" label="New list" options={{ kind: 'static' }} onCreated={(a) => setTrigger({ audience_id: a.id })} />
          )}
          <Switch isSelected={form.useFilter} onValueChange={(useFilter) => set({ useFilter })} isDisabled={locked}>Only for some contacts</Switch>
          {form.useFilter && <FilterBuilder value={t.filter || { op: 'and', rules: [] }} onChange={(filter) => setTrigger({ filter })} fields={ctx.fields} />}
        </section>

        <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          <h2 className="font-semibold text-gray-900">When it stops</h2>
          <fieldset className="space-y-1"><legend className="text-sm text-gray-600">Stop as soon as</legend>
            {GOALS.map((g) => <Checkbox key={g.key} isDisabled={locked} isSelected={form.settings.exit_goals.includes(g.key)}
              onValueChange={(on) => setSettings({ exit_goals: on ? [...form.settings.exit_goals, g.key] : form.settings.exit_goals.filter((x) => x !== g.key) })}>{g.label}</Checkbox>)}
            <p className="text-xs text-gray-500">Opt-outs (STOP) always end it.</p>
          </fieldset>
          <Select label="When they reply" value={form.settings.on_reply} onChange={(on_reply) => setSettings({ on_reply })} isDisabled={locked}>
            <SelectItem key="pause" textValue="Pause and hand to staff">Pause and hand to staff</SelectItem>
            <SelectItem key="continue" textValue="Keep going">Keep going</SelectItem>
            <SelectItem key="exit" textValue="End the automation">End the automation</SelectItem>
          </Select>
          <Select label="Can someone go through it again?" value={form.settings.reentry} onChange={(reentry) => setSettings({ reentry })} isDisabled={locked}>
            <SelectItem key="once_per_trigger" textValue="Once per trigger">Once per lead / appointment</SelectItem>
            <SelectItem key="once_per_contact" textValue="Once per contact">Only once per contact, ever</SelectItem>
            <SelectItem key="after_completion" textValue="After finishing">Again after they finish it</SelectItem>
          </Select>
          <Switch isSelected={form.settings.respect_quiet_hours} onValueChange={(respect_quiet_hours) => setSettings({ respect_quiet_hours })} isDisabled={locked}>Hold messages during quiet hours</Switch>
          <Input type="number" min={1} max={72} label="Skip a message that is this many hours late" value={String(form.settings.send_window_hours)}
            onValueChange={(send_window_hours) => setSettings({ send_window_hours })} isDisabled={locked} />
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold text-gray-900">Steps</h2>
        {locked && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Pause this automation to edit it. People already in it keep the version they started on.</p>}
        <Lane steps={form.steps} onChange={(steps) => set({ steps })} ctx={ctx} />
      </section>
    </div>
  );
}
