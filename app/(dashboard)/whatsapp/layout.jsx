'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/lib/heroui';
import { ListPageLayout } from '@/components/ui';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { NoAccess, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

/** Connection alerts (account events, token, phone-app estimate) shown on every WhatsApp page. */
function ConnectionAlerts({ enabled }) {
  const alerts = useGetWhatsAppWorkspaceQuery({ resource: 'connection/alerts' }, { skip: !enabled, pollingInterval: 60000 });
  const [run, { isLoading }] = useWorkspaceAction();
  const items = alerts.data?.items || [];
  if (!items.length) return null;
  const acknowledge = (id) => run({ resource: `connection/alerts/${id}/ack` }, null, { quiet: true })
    .then(() => alerts.refetch()).catch(() => {});
  return (
    <section role="alert" aria-label="WhatsApp connection alerts" className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      {items.map((alert) => (
        <div key={`${alert.kind}-${alert.id || alert.event}`} className="flex flex-wrap items-center justify-between gap-2">
          <p>
            <span className="font-semibold">{alert.kind === 'account' ? 'Meta account update' : alert.kind === 'token' ? 'Access token' : 'Phone app'}: </span>
            {alert.detail || alert.event}
          </p>
          {alert.kind === 'account'
            ? <Button size="sm" variant="flat" isLoading={isLoading} onPress={() => acknowledge(alert.id)}>Got it</Button>
            : <Link className="font-semibold underline" href="/whatsapp/connection">Open connection</Link>}
        </div>
      ))}
    </section>
  );
}

const SECTIONS = [
  { href: '/whatsapp', label: 'Overview', allow: (a) => a.read },
  { href: '/whatsapp/inbox', label: 'Inbox', allow: (a) => a.conversationRead, badge: true },
  { href: '/whatsapp/campaigns', label: 'Campaigns', allow: (a) => a.read },
  { href: '/whatsapp/audiences', label: 'Audiences', allow: (a) => a.audienceRead },
  { href: '/whatsapp/consent', label: 'Consent', allow: (a) => a.audienceRead },
  { href: '/whatsapp/automations', label: 'Automations', allow: (a) => a.read },
  { href: '/whatsapp/templates', label: 'Templates', allow: (a) => a.templateRead },
  { href: '/whatsapp/delivery', label: 'Delivery', allow: (a) => a.messageRead },
  { href: '/whatsapp/connection', label: 'Connection', allow: (a) => a.integrationRead },
];

export default function WhatsAppLayout({ children }) {
  const pathname = usePathname();
  const access = useWhatsAppAccess();
  const unread = useGetWhatsAppWorkspaceQuery({ resource: 'conversations/unread' },
    { skip: !access.conversationRead, pollingInterval: 30000 });
  const sections = SECTIONS.filter((section) => section.allow(access));
  const current = [...SECTIONS].reverse().find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`)) || SECTIONS[0];
  const unreadTotal = unread.data?.unread_total || 0;

  if (!sections.length) {
    return <ListPageLayout title="WhatsApp"><NoAccess what="the WhatsApp workspace" /></ListPageLayout>;
  }

  return (
    <ListPageLayout title={current.label === 'Overview' ? 'WhatsApp' : `WhatsApp · ${current.label}`}
      breadcrumbs={[{ label: 'WhatsApp', href: '/whatsapp' }, ...(current.href !== '/whatsapp' ? [{ label: current.label }] : [])]}>
      <nav aria-label="WhatsApp sections" className="-mx-1 flex gap-1 overflow-x-auto border-b border-gray-200 px-1">
        {sections.map((section) => {
          const active = section.href === current.href;
          return (
            <Link key={section.href} href={section.href} aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-t-xl px-4 text-sm font-semibold transition ${active ? 'border-b-2 border-emerald-600 text-emerald-700' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
              {section.label}
              {section.badge && unreadTotal > 0 && (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white" aria-label={`${unreadTotal} unread conversations`}>
                  {unreadTotal > 99 ? '99+' : unreadTotal}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-3 pt-2">
        <ConnectionAlerts enabled={Boolean(access.integrationRead)} />
        {children}
      </div>
    </ListPageLayout>
  );
}
