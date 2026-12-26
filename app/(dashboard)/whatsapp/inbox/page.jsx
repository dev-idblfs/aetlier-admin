'use client';

export const dynamic = 'force-dynamic';

import { bookingHref, saveBookingDraft } from '@/features/appointments/bookingLink';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Input, Select, SelectItem, Switch, Textarea } from '@/lib/heroui';
import { ArrowLeft, Send } from '@/lib/icons';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { useDebounce } from '@/hooks/useDebounce';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import MessageComposer, { emptyMessage, messageProblems } from '@/components/whatsapp/MessageComposer';
import { KeyValue, NoAccess, StatusChip, dateTime, label, shortTime, toDate, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

const FILTERS = [
  { key: 'open', label: 'Open' },
  { key: 'unread', label: 'Unread' },
  { key: 'mine', label: 'Assigned to me' },
  { key: 'unassigned', label: 'Unassigned' },
  { key: 'pending', label: 'Pending' },
  { key: 'closed', label: 'Closed' },
  { key: 'all', label: 'All' },
];
const filterParams = (key) => ({
  open: { status: 'open' }, unread: { unread: true }, mine: { assigned: 'me' }, unassigned: { assigned: 'unassigned' },
  pending: { status: 'pending' }, closed: { status: 'closed' }, all: {},
}[key]);
const TICKS = { sent: '✓', delivered: '✓✓', read: '✓✓' };
const AD_SOURCE_FILTERS = [
  { key: 'all', label: 'All sources' }, { key: 'any', label: 'From ads' }, { key: 'none', label: 'Organic' },
];

function windowLeft(expiresAt) {
  const end = toDate(expiresAt);
  if (!end) return null;
  const ms = end - Date.now();
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3600000);
  return h >= 1 ? `${h}h left to reply freely` : `${Math.max(1, Math.round(ms / 60000))}m left to reply freely`;
}

/** Meta ad that started the chat. The headline is ad copy, so it is shown as plain text only. */
function AdBadge({ ad }) {
  const name = ad.ad_name || ad.headline || `Ad ${ad.ad_id}`;
  return (
    <span className="mt-1 flex min-w-0 items-center gap-1 text-xs text-sky-700" title={name}>
      <span className="shrink-0 rounded bg-sky-100 px-1 font-semibold">Ad</span>
      <span className="truncate">{name}</span>
    </span>
  );
}

function AdSourcePanel({ ad }) {
  const safeUrl = /^https?:\/\//i.test(ad.source_url || '') ? ad.source_url : null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Came from ad</p>
      <div className="rounded-lg bg-sky-50 p-3 text-sm">
        <p className="font-medium text-gray-900">{ad.ad_name || ad.headline || 'Untitled ad'}</p>
        {ad.ad_name && ad.headline && ad.headline !== ad.ad_name && <p className="mt-1 text-gray-700">Ad copy: {ad.headline}</p>}
        {ad.body && <p className="mt-1 whitespace-pre-wrap text-gray-700">{ad.body}</p>}
        <div className="mt-2 divide-y divide-sky-100">
          {ad.campaign_name && <KeyValue label="Campaign">{ad.campaign_name}</KeyValue>}
          {ad.adset_name && <KeyValue label="Ad set">{ad.adset_name}</KeyValue>}
          <KeyValue label="Ad ID">{ad.ad_id}</KeyValue>
          <KeyValue label="First message">{dateTime(ad.first_seen_at)}</KeyValue>
        </div>
        {safeUrl && <a className="mt-2 inline-block text-emerald-700 hover:underline" href={safeUrl} target="_blank" rel="noopener noreferrer">Open ad link</a>}
      </div>
    </div>
  );
}

function ConversationList({ items, selected, onSelect }) {
  return (
    <ul className="divide-y divide-gray-100">
      {items.map((c) => (
        <li key={c.id}>
          <button type="button" onClick={() => onSelect(c.id)} aria-current={selected === c.id ? 'true' : undefined}
            className={`flex w-full gap-3 px-3 py-3 text-left hover:bg-gray-50 ${selected === c.id ? 'bg-emerald-50' : ''}`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800">{(c.display_name || c.phone || '?').charAt(0).toUpperCase()}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className={`truncate text-sm ${c.unread_count ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>{c.display_name || c.phone}</span>
                <span className="shrink-0 text-xs text-gray-400">{shortTime(c.last_message_at)}</span>
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-xs text-gray-500">{c.last_message_preview || '—'}</span>
                {c.unread_count > 0 && <span className="rounded-full bg-emerald-600 px-1.5 text-xs font-semibold text-white">{c.unread_count}</span>}
              </span>
              {c.ad_source && <AdBadge ad={c.ad_source} />}
              {(c.paused || c.opted_out) && <span className="mt-1 block text-xs text-amber-700">{c.opted_out ? 'Opted out' : 'Automation paused'}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function MediaLink({ conversationId, message }) {
  const [run, { isLoading }] = useWorkspaceAction();
  const open = async () => {
    try {
      const { url } = await run({ resource: `conversations/${conversationId}/messages/${message.id}/media`, method: 'GET' }, null);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch { /* toast */ }
  };
  return <Button size="sm" variant="flat" isLoading={isLoading} onPress={open}>Open {message.media_type || 'attachment'}</Button>;
}

function Bubble({ message, conversationId }) {
  const outbound = message.direction !== 'inbound';
  return (
    <li className={`flex ${outbound ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[88%] space-y-1 sm:max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm ${outbound ? 'rounded-br-sm bg-emerald-100 text-gray-900' : 'rounded-bl-sm bg-white text-gray-900'}`}>
        {(message.source_label || message.from_phone_app || message.template_name) && (
          <p className="text-xs font-medium text-emerald-800">
            {[message.from_phone_app && 'Sent from phone', message.source_label, message.template_name && !message.source_label && `Template ${message.template_name}`].filter(Boolean).join(' · ')}
          </p>
        )}
        {message.has_media && <MediaLink conversationId={conversationId} message={message} />}
        {(message.text || message.caption) && <p className="whitespace-pre-wrap break-words">{message.text || message.caption}</p>}
        {message.button_payload && !message.text && <p className="italic text-gray-600">Tapped a button</p>}
        <p className="flex items-center justify-end gap-1 text-[11px] text-gray-500">
          {shortTime(message.at)}
          {outbound && message.status === 'failed' && <span className="text-red-600" title={message.error || ''}>failed</span>}
          {outbound && TICKS[message.status] && <span className={message.status === 'read' ? 'text-blue-600' : ''} aria-label={message.status}>{TICKS[message.status]}</span>}
        </p>
      </div>
    </li>
  );
}

function Composer({ conversation, canReply }) {
  const [mode, setMode] = useState('text');
  const [text, setText] = useState('');
  const [template, setTemplate] = useState(emptyMessage());
  const [error, setError] = useState('');
  const quick = useGetWhatsAppWorkspaceQuery({ resource: 'quick-replies' });
  const templates = useGetWhatsAppWorkspaceQuery({ resource: 'templates' });
  const settings = useGetWhatsAppWorkspaceQuery({ resource: 'settings' });
  const [run, { isLoading }] = useWorkspaceAction();
  const open = Boolean(windowLeft(conversation.window_expires_at));
  const useTemplate = mode === 'template' || !open;

  if (!canReply) return <p className="border-t border-gray-200 p-3 text-sm text-gray-500">You can read this chat but not reply.</p>;
  if (conversation.opted_out) return <p className="border-t border-gray-200 p-3 text-sm text-amber-800">This contact opted out (STOP). They must message START before you can write again.</p>;

  const send = async () => {
    let body;
    if (useTemplate) {
      const chosen = (templates.data?.items || []).find((t) => t.name === template.template_name && t.language === template.language && t.status === 'APPROVED');
      const problem = messageProblems(template, chosen, settings.data?.effective_link_base_url)[0];
      if (problem) { setError(problem); return; }
      body = { template };
    } else {
      if (!text.trim()) return;
      body = { text: text.trim() };
    }
    try {
      await run({ resource: `conversations/${conversation.id}/messages`, body }, null, { quiet: true });
      setText(''); setTemplate(emptyMessage()); setError('');
    } catch (e) { setError(getApiErrorMessage(e, 'Could not send')); }
  };

  return (
    <div className="max-h-[60%] shrink-0 space-y-2 overflow-y-auto overscroll-contain border-t border-gray-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {open
          ? <>
            <span className="text-emerald-700">{windowLeft(conversation.window_expires_at)}</span>
            <Button size="sm" className="min-h-11 sm:min-h-8" variant={mode === 'text' ? 'solid' : 'light'} onPress={() => setMode('text')}>Text</Button>
            <Button size="sm" className="min-h-11 sm:min-h-8" variant={mode === 'template' ? 'solid' : 'light'} onPress={() => setMode('template')}>Template</Button>
          </>
          : <span className="text-amber-700">No message from them in 24 hours: only an approved template can be sent.</span>}
        {!useTemplate && (quick.data?.items || []).length > 0 && (
          <div className="w-full sm:ml-auto sm:w-48"><Select aria-label="Insert a saved reply" placeholder="Saved replies" value="" onChange={(id) => {
            const q = quick.data.items.find((x) => x.id === id);
            if (q) setText((t) => (t ? `${t}\n${q.text}` : q.text));
          }}>
            {quick.data.items.map((q) => <SelectItem key={q.id} textValue={q.title}>{q.title}</SelectItem>)}
          </Select></div>
        )}
      </div>
      {useTemplate
        ? <MessageComposer value={template} onChange={setTemplate} templates={templates.data?.items || []} />
        : <Textarea aria-label="Reply" minRows={2} value={text} onValueChange={setText} placeholder="Write a reply…"
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(); }} />}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-gray-500">Replying pauses automations for this contact so they don&apos;t talk over you.</p>
        <Button color="primary" className="min-h-11 w-full sm:w-auto" startContent={<Send className="h-4 w-4" />} onPress={send} isLoading={isLoading}>Send</Button>
      </div>
    </div>
  );
}

/** Sync this chat to the user list. Unlinked: creates a verified patient. Linked: verifies the linked account's phone if it matches. Records no consent. */
function SyncToUsers({ conversationId, linked }) {
  const [run, { isLoading }] = useWorkspaceAction();
  const sync = () => run({ resource: `conversations/${conversationId}/save-user` }, 'Synced to users').catch(() => { });
  return (
    <div className="mt-2 space-y-1">
      <Button size="sm" variant="flat" isLoading={isLoading} onPress={sync}>Sync to users</Button>
      <p className="text-xs text-gray-500">
        {linked
          ? 'Marks the linked account’s phone verified when this number matches it. No marketing consent is recorded.'
          : 'Adds this number as a patient account, marked verified. No marketing consent is recorded.'}
      </p>
    </div>
  );
}

/** Preview, then save, every chat that is not yet on the user list. Nothing is saved until confirmed. */
function BulkSaveContacts() {
  const [run, { isLoading }] = useWorkspaceAction();
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const request = (dryRun) => run({ resource: 'conversations/sync-contacts', body: { dry_run: dryRun } },
    dryRun ? null : 'Contacts saved to users', { quiet: true })
    .then((result) => { setPreview(dryRun ? result : null); setError(''); })
    .catch((e) => setError(getApiErrorMessage(e, 'Could not sync contacts')));
  const c = preview?.counts || {};
  const toSave = (c.create || 0) + (c.link || 0);
  return (
    <div className="space-y-2 rounded-xl bg-gray-50 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-gray-700">Chats not on the user list</span>
        <Button size="sm" variant="light" isLoading={isLoading} onPress={() => request(true)}>Preview</Button>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {preview && (
        <div className="space-y-2">
          <p className="text-gray-700" aria-live="polite">
            {preview.candidates} chats: {c.create || 0} new, {c.link || 0} matched to an existing account,
            {' '}{c.ambiguous || 0} need a choice, {c.archived || 0} archived, {c.invalid || 0} without a valid number.
            {preview.capped ? ' Only the first 10,000 are included.' : ''}
          </p>
          {toSave > 0 && <Button size="sm" color="primary" isLoading={isLoading} onPress={() => request(false)}>Save {toSave} to users</Button>}
        </div>
      )}
    </div>
  );
}

/** Book a visit for the person in this chat, with their details already filled in. */
function BookButton({ conversation, access, className = '' }) {
  const router = useRouter();
  if (!hasPermission(access.user, PERMISSIONS.APPOINTMENT_CREATE)) return null;
  const contactId = conversation.contact?.id;
  const book = () => {
    if (!contactId) saveBookingDraft({ name: conversation.display_name, phone: conversation.phone });
    router.push(bookingHref(contactId));
  };
  return (
    <Button size="sm" color="primary" className={`min-h-11 shrink-0 ${className}`} onPress={book}>Book appointment</Button>
  );
}

function ContactPanel({ conversation, access }) {
  const [run, { isLoading }] = useWorkspaceAction();
  const [notes, setNotes] = useState(conversation.notes || '');
  const [tags, setTags] = useState((conversation.tags || []).join(', '));
  const patch = (body, msg = 'Saved') => run({ resource: `conversations/${conversation.id}`, method: 'PATCH', body }, msg).catch(() => { });
  const contact = conversation.contact;
  const me = access.user?.id;
  const edit = access.conversationReply;
  const canOpenUser = hasPermission(access.user, PERMISSIONS.USER_READ_ANY);
  const canOpenLead = hasPermission(access.user, PERMISSIONS.LEAD_READ_ANY);

  return (
    <div className="space-y-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <BookButton conversation={conversation} access={access} className="w-full" />
      <div>
        <p className="font-semibold text-gray-900">{conversation.display_name || conversation.phone}</p>
        <p className="text-sm text-gray-500">{conversation.phone}</p>
        {contact && (
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            {contact.lead && canOpenLead && <Link className="text-emerald-700 hover:underline" href={`/leads/${contact.lead.id}`}>Lead · {label(contact.lead.status)}</Link>}
            {canOpenUser && <Link className="inline-flex min-h-11 items-center text-emerald-700 hover:underline" href={`/users/${contact.id}`}>Profile</Link>}
            {access.messageRead && <Link className="inline-flex min-h-11 items-center text-emerald-700 hover:underline" href="/whatsapp/delivery">Delivery log</Link>}
          </div>
        )}
        {!contact && <p className="mt-1 text-xs text-gray-500">Not linked to an account (no single account has this number).</p>}
        {access.conversationReply && <SyncToUsers conversationId={conversation.id} linked={!!contact} />}
      </div>
      <div className="divide-y divide-gray-100">
        <KeyValue label="Marketing">{contact?.consent ? (contact.consent.opted_out ? 'Stopped all messages (STOP ALL)' : contact.consent.marketing ? 'Opted in' : 'Not opted in') : 'Unknown'}</KeyValue>
        <KeyValue label="Phone verified">{contact ? (contact.phone_verified ? 'Yes' : 'No') : '—'}</KeyValue>
        <KeyValue label="Source">{label(conversation.source)}</KeyValue>
        <KeyValue label="Last message from them">{dateTime(conversation.last_inbound_at)}</KeyValue>
      </div>
      {conversation.ad_source && <AdSourcePanel ad={conversation.ad_source} />}
      {edit && (
        <div className="space-y-3">
          <Select label="Status" value={conversation.status} onChange={(status) => status && patch({ status }, 'Status updated')}>
            <SelectItem key="open" textValue="Open">Open</SelectItem>
            <SelectItem key="pending" textValue="Pending">Pending</SelectItem>
            <SelectItem key="closed" textValue="Closed">Closed</SelectItem>
          </Select>
          <div className="flex flex-wrap gap-2">
            {conversation.assigned_to !== me && <Button size="sm" variant="flat" isLoading={isLoading} onPress={() => patch({ assigned_to: me }, 'Assigned to you')}>Assign to me</Button>}
            {conversation.assigned_to && <Button size="sm" variant="light" isLoading={isLoading} onPress={() => patch({ unassign: true }, 'Unassigned')}>Unassign</Button>}
          </div>
          <Switch isSelected={conversation.paused} isDisabled={conversation.opted_out} onValueChange={(paused) => patch({ paused }, paused ? 'Automations paused' : 'Automations resumed')}>
            Pause automations{conversation.paused && conversation.paused_reason ? ` (${label(conversation.paused_reason)})` : ''}
          </Switch>
          <Input label="Tags" value={tags} onValueChange={setTags} onBlur={() => {
            const next = tags.split(',').map((t) => t.trim()).filter(Boolean);
            if (next.join(',') !== (conversation.tags || []).join(',')) patch({ tags: next }, 'Tags saved');
          }} description="Comma separated. Usable in audiences and automations." />
          <Textarea label="Internal notes" minRows={3} value={notes} onValueChange={setNotes}
            onBlur={() => notes !== (conversation.notes || '') && patch({ notes }, 'Notes saved')} />
        </div>
      )}
      {conversation.campaigns?.length > 0 && (
        <div><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Campaigns received</p>
          <ul className="mt-1 space-y-1 text-sm">{conversation.campaigns.map((c) => <li key={c.id}><Link className="text-emerald-700 hover:underline" href={`/whatsapp/campaigns/${c.id}`}>{c.name}</Link></li>)}</ul></div>
      )}
      {conversation.enrollments?.length > 0 && (
        <div><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">In automations</p>
          <ul className="mt-1 space-y-1 text-sm">{conversation.enrollments.map((e) => <li key={e.id}><Link className="text-emerald-700 hover:underline" href={`/whatsapp/automations/${e.workflow_id}`}>{e.workflow}</Link></li>)}</ul></div>
      )}
    </div>
  );
}

function Thread({ id, access, onBack }) {
  const [limit, setLimit] = useState(50);
  const detail = useGetWhatsAppWorkspaceQuery({ resource: `conversations/${id}` }, { pollingInterval: 10000 });
  const messages = useGetWhatsAppWorkspaceQuery({ resource: `conversations/${id}/messages`, limit }, { pollingInterval: 10000 });
  const [run] = useWorkspaceAction();
  const [showContact, setShowContact] = useState(false);
  const bottom = useRef(null);
  const unread = detail.data?.unread_count;
  const count = messages.data?.items?.length || 0;

  useEffect(() => {
    if (unread) run({ resource: `conversations/${id}/read` }, null, { quiet: true }).catch(() => { });
  }, [id, unread]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (limit === 50) bottom.current?.scrollIntoView({ block: 'end' }); }, [count, id, limit]);

  if (detail.error) return <p role="alert" className="p-4 text-sm text-red-700">{getApiErrorMessage(detail.error, 'Could not open this chat')}</p>;
  if (!detail.data) return <p className="p-4 text-sm text-gray-500">Loading…</p>;
  const conversation = detail.data;
  // Remount the side panel when saved notes/tags change so its inputs show the stored values.
  const panelKey = `${conversation.id}:${conversation.notes || ''}:${(conversation.tags || []).join(',')}`;

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-gray-200 bg-white px-3 py-2">
          <Button isIconOnly size="sm" variant="light" className="min-h-11 min-w-11 lg:hidden" aria-label="Back to chats" onPress={onBack}><ArrowLeft className="h-4 w-4" /></Button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-gray-900">{conversation.display_name || conversation.phone}</p>
            <p className="flex flex-wrap items-center gap-2 text-xs text-gray-500"><StatusChip value={conversation.status} />{conversation.paused && <span className="text-amber-700">Automations paused</span>}</p>
          </div>
          <BookButton conversation={conversation} access={access} className="xl:hidden" />
          <Button size="sm" variant="flat" className="min-h-11 shrink-0 xl:hidden" onPress={() => setShowContact((v) => !v)}>{showContact ? 'Chat' : 'Contact'}</Button>
        </div>
        {showContact
          ? <div className="min-h-0 flex-1 overflow-y-auto xl:hidden"><ContactPanel key={panelKey} conversation={conversation} access={access} /></div>
          : <>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#efeae2] p-3">
              {messages.data?.has_more && <div className="mb-3 text-center"><Button size="sm" variant="flat" onPress={() => setLimit((l) => Math.min(200, l + 50))} isDisabled={limit >= 200}>Load earlier messages</Button></div>}
              <ol className="space-y-2" aria-live="polite">
                {(messages.data?.items || []).map((m) => <Bubble key={m.id} message={m} conversationId={id} />)}
              </ol>
              <div ref={bottom} />
            </div>
            <Composer conversation={conversation} canReply={access.conversationReply} />
          </>}
      </div>
      <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-gray-200 bg-white xl:block"><ContactPanel key={panelKey} conversation={conversation} access={access} /></aside>
    </div>
  );
}

export default function WhatsAppInboxPage() {
  const access = useWhatsAppAccess();
  const router = useRouter();
  const params = useSearchParams();
  const selected = params.get('conversation');
  const [filter, setFilter] = useState('open');
  const [adSource, setAdSource] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounce(search, 350);
  const list = useGetWhatsAppWorkspaceQuery({ resource: 'conversations', page, page_size: 30, ...filterParams(filter), ...(adSource !== 'all' ? { ad: adSource } : {}), ...(q ? { q } : {}) },
    { skip: !access.conversationRead, pollingInterval: 10000 });
  if (!access.conversationRead) return <NoAccess what="the inbox" />;
  const select = (id) => router.replace(id ? `/whatsapp/inbox?conversation=${id}` : '/whatsapp/inbox');
  const total = list.data?.total || 0;

  return (
    <div className="flex h-[calc(var(--vvh,100dvh)-9.5rem)] min-h-[20rem] sm:h-[calc(var(--vvh,100dvh)-12rem)] lg:min-h-[32rem] overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className={`w-full shrink-0 flex-col border-r border-gray-200 lg:flex lg:w-80 ${selected ? 'hidden' : 'flex'}`}>
        <div className="space-y-2 border-b border-gray-200 p-3">
          <Input aria-label="Search chats" placeholder="Search name or number" value={search} onValueChange={(v) => { setSearch(v); setPage(1); }} />
          {access.conversationReply && <BulkSaveContacts />}
          <div className="grid grid-cols-2 gap-2">
            <Select aria-label="Filter chats" value={filter} onChange={(v) => { setFilter(v || 'open'); setPage(1); }}>
              {FILTERS.map((f) => <SelectItem key={f.key} textValue={f.label}>{f.label}</SelectItem>)}
            </Select>
            <Select aria-label="Filter by source" value={adSource} onChange={(v) => { setAdSource(v || 'all'); setPage(1); }}>
              {AD_SOURCE_FILTERS.map((f) => <SelectItem key={f.key} textValue={f.label}>{f.label}</SelectItem>)}
            </Select>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {list.error && <p role="alert" className="p-3 text-sm text-red-700">{getApiErrorMessage(list.error, 'Could not load chats')}</p>}
          {list.data && !list.data.items.length && <p className="p-4 text-sm text-gray-500">No chats here. Messages to your WhatsApp number, including ones sent from the phone app, show up automatically.</p>}
          <ConversationList items={list.data?.items || []} selected={selected} onSelect={select} />
          {total > page * 30 && <div className="p-3 text-center"><Button size="sm" variant="flat" onPress={() => setPage((p) => p + 1)}>Next page</Button></div>}
          {page > 1 && <div className="p-3 text-center"><Button size="sm" variant="light" onPress={() => setPage((p) => p - 1)}>Previous page</Button></div>}
        </div>
      </div>
      <div className={`min-h-0 min-w-0 flex-1 ${selected ? 'block' : 'hidden lg:block'}`}>
        {selected ? <Thread key={selected} id={selected} access={access} onBack={() => select(null)} />
          : <div className="flex h-full items-center justify-center p-6 text-center text-sm text-gray-500">Choose a chat to read and reply.</div>}
      </div>
    </div>
  );
}
