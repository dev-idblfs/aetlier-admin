'use client';

export const dynamic = 'force-dynamic';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Spinner } from '@/lib/heroui';
import { ArrowLeft } from '@/lib/icons';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import TemplateBuilder, { templateToForm } from '@/components/whatsapp/TemplateBuilder';
import { NoAccess, useWhatsAppAccess, useWorkspaceAction } from '@/components/whatsapp/shared';

export default function WhatsAppTemplateEditorPage() {
  const { id } = useParams();
  const from = useSearchParams().get('from');
  const router = useRouter();
  const access = useWhatsAppAccess();
  const isNew = id === 'new';
  const sourceId = isNew ? from : id;
  const source = useGetWhatsAppWorkspaceQuery({ resource: `templates/${sourceId}` }, { skip: !sourceId || !access.templateManage });
  const settings = useGetWhatsAppWorkspaceQuery({ resource: 'settings' }, { skip: !access.templateManage });
  const [run, { isLoading }] = useWorkspaceAction();
  if (!access.templateManage) return <NoAccess what="template editing" />;
  if ((sourceId && source.isLoading) || settings.isLoading) return <div className="flex min-h-64 items-center justify-center"><Spinner /></div>;

  const linkBase = settings.data?.effective_link_base_url;
  let initial;
  if (source.data) {
    initial = templateToForm(source.data, linkBase);
    if (isNew) initial = { ...initial, name: `${initial.name}_copy` };
  }
  const submit = async (payload) => {
    await run(isNew ? { resource: 'templates', body: payload } : { resource: `templates/${id}`, method: 'PUT', body: payload },
      'Submitted to Meta for review', { quiet: true });
    router.push('/whatsapp/templates');
  };

  return (
    <div className="space-y-4">
      <Link href="/whatsapp/templates" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-gray-600 hover:text-gray-900"><ArrowLeft className="h-4 w-4" /> Templates</Link>
      <h2 className="text-xl font-bold text-gray-900">{isNew ? 'New template' : `Edit ${source.data?.name}`}</h2>
      {!isNew && source.data?.status === 'REJECTED' && source.data?.rejected_reason && (
        <p className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">Meta rejected this template: {source.data.rejected_reason}</p>
      )}
      <TemplateBuilder key={`${id}-${source.data?.id || ''}`} initial={initial} existing={!isNew} linkBase={linkBase} onSubmit={submit} submitting={isLoading} />
    </div>
  );
}
