'use client';

export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { StatsCard } from '@/components/ui';
import { AlertCircle, AlertTriangle, ArrowRight, Clock, MessageCircle, Send, ShieldCheck, Users, Zap } from '@/lib/icons';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { MiniBars, NoAccess, useWhatsAppAccess } from '@/components/whatsapp/shared';

function ActionLink({ href, icon: Icon, title, description, action, disabled }) {
  const body = (
    <span className="flex min-h-[122px] w-full items-start gap-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-gray-900">{title}</span>
        <span className="mt-1 block text-sm leading-5 text-gray-500">{description}</span>
        <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">{action}<ArrowRight className="h-4 w-4" /></span>
      </span>
    </span>
  );
  return disabled ? <span className="opacity-50" aria-disabled="true">{body}</span> : <Link href={href} className="group block">{body}</Link>;
}

export default function WhatsAppOverviewPage() {
  const access = useWhatsAppAccess();
  const overview = useGetWhatsAppWorkspaceQuery({ resource: 'overview' }, { skip: !access.read });
  const metrics = useGetWhatsAppWorkspaceQuery({ resource: 'metrics', days: 14 }, { skip: !access.read });
  const connection = useGetWhatsAppWorkspaceQuery({ resource: 'connection' }, { skip: !access.integrationRead });
  if (!access.read) return <NoAccess what="WhatsApp automation" />;

  const data = overview.data || {};
  const engagement = data.engagement_7d || {};
  const warnings = connection.data?.health?.warnings || [];
  const points = (metrics.data?.days || []).map((day) => ({ ...day, label: day.date.slice(5) }));

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-[28px] bg-slate-950 px-5 py-7 text-white shadow-xl sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-400 text-slate-950"><MessageCircle className="h-6 w-6" aria-hidden="true" /></span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Company WhatsApp</p>
            <h1 className="mt-1 text-2xl break-words font-bold tracking-tight">{connection.data?.health?.phone?.verified_name || 'Aetlier'} {connection.data?.health?.phone?.display_phone_number ? `· ${connection.data.health.phone.display_phone_number}` : ''}</h1>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300">
          Your team keeps chatting from the WhatsApp Business app. Campaigns, automations and replies from this workspace go out from the same number, and every reply and click is tracked back to what caused it.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="h-4 w-4 text-emerald-300" /> Consent, opt-out and staff takeover are checked before every send</p>
      </section>

      {warnings.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4" role="status">
          <p className="flex items-center gap-2 font-semibold text-amber-900"><AlertTriangle className="h-4 w-4" /> Connection needs attention</p>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-amber-900">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          {access.integrationRead && <Link href="/whatsapp/connection" className="mt-3 inline-flex text-sm font-semibold text-amber-900 underline">Open connection</Link>}
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="Unread conversations" value={data.unread_conversations ?? '—'} icon={MessageCircle} iconBg="bg-emerald-100" iconColor="text-emerald-700" />
        <StatsCard title="Active automations" value={data.active_workflows ?? '—'} icon={Zap} iconBg="bg-violet-100" iconColor="text-violet-700" />
        <StatsCard title="Queued messages" value={data.jobs?.pending ?? 0} icon={Clock} iconBg="bg-blue-100" iconColor="text-blue-700" />
        <StatsCard title="Needs attention" value={(data.jobs?.failed || 0) + (data.jobs?.unknown || 0)} icon={AlertCircle} iconBg="bg-amber-100" iconColor="text-amber-700" />
      </div>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 lg:col-span-2">
          <h2 className="font-semibold text-gray-900">Last 14 days</h2>
          <p className="mb-4 text-sm text-gray-500">Messages delivered and read, links clicked, and replies received.</p>
          {points.length ? <MiniBars points={points} series={[
            { key: 'delivered', label: 'Delivered', className: 'bg-emerald-300' },
            { key: 'read', label: 'Read', className: 'bg-emerald-600' },
            { key: 'clicked', label: 'Clicked', className: 'bg-blue-500' },
            { key: 'replied', label: 'Replied', className: 'bg-violet-500' },
          ]} /> : <p className="text-sm text-gray-500">No activity yet.</p>}
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900">This week</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            {[['Sent', engagement.sent], ['Delivered', engagement.delivered], ['Read', engagement.read], ['Clicked', engagement.clicked],
              ['Replied', (engagement.replied || 0) + (engagement.button || 0)], ['Opted out', engagement.opted_out]].map(([name, value]) => (
              <div key={name} className="rounded-xl bg-gray-50 p-3"><dt className="text-gray-500">{name}</dt><dd className="text-lg font-bold tabular-nums text-gray-900">{value || 0}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <div>
        <h2 className="mb-3 text-xl font-bold text-gray-900">Next steps</h2>
        <div className="grid gap-3 lg:grid-cols-3">
          <ActionLink href="/whatsapp/automations/new" icon={Zap} title="Automate follow-ups" description="Lead nurture, review requests, no-show recovery or your own branching flow." action="New automation" disabled={!access.automationEdit} />
          <ActionLink href="/whatsapp/campaigns?new=1" icon={Send} title="Send a campaign" description="Pick a saved audience, cap how many people get it, and track clicks and replies." action="New campaign" disabled={!access.campaignEdit} />
          <ActionLink href="/whatsapp/audiences" icon={Users} title="Build an audience" description="Filter leads and patients, hand-pick contacts or import a CSV." action="Audiences" disabled={!access.audienceRead} />
        </div>
      </div>
    </div>
  );
}
