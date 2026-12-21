/**
 * Lab catalog — master tests & packages (one page per test, many lab prices),
 * plus the condition / organ / lifestyle tags that drive discovery pages.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Chip, Input, Pagination, Tab, Tabs, Textarea, useDisclosure } from '@/lib/heroui';
import { Edit, Eye, Plus } from '@/lib/icons';
import { Alert, FilterBar, FormModal, ListPageLayout, ResponsiveTable, StatusBadge } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import RowLink from '@/features/marketplace/components/RowLink';
import { useGetDxCatalogItemsQuery, useGetDxTagsQuery, useSaveDxTagMutation } from '@/redux/services/marketplaceApi';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { DX_TAG_TYPES } from '@/features/marketplace/constants';
import { apiError, formatInstant, humanize, toOptions } from '@/features/marketplace/format';

const PAGE_SIZE = 25;
const EMPTY_TAG = { tag_type: 'condition', name: '', slug: '', description: '', seo_title: '', seo_description: '', sort_order: '0', is_active: true };

function CatalogItemsList({ canManage, canView }) {
    const router = useRouter();
    const [search, setSearch] = useState('');
    const [type, setType] = useState('');
    const [published, setPublished] = useState('');
    const [page, setPage] = useState(1);
    const debouncedSearch = useDebounce(search, 300);

    const { data, isLoading, error } = useGetDxCatalogItemsQuery({
        q: debouncedSearch, type, published, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE,
    }, { skip: !canView });
    const items = data?.items || [];
    const total = data?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const columns = [
        {
            key: 'name',
            label: 'Name',
            render: (r) => (
                <div>
                    <RowLink href={`/lab-catalog/${r.id}`}>{r.name}</RowLink>
                    <p className="text-xs text-gray-500">/{r.item_type === 'package' ? 'health-packages' : 'lab-tests'}/{r.slug}</p>
                </div>
            ),
        },
        { key: 'type', label: 'Type', render: (r) => humanize(r.item_type) },
        { key: 'category', label: 'Category', render: (r) => r.category_name || '—' },
        { key: 'labs', label: 'Labs', render: (r) => r.offering_count },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.is_published ? 'published' : 'unpublished'} label={r.is_published ? 'Published' : 'Draft'} /> },
        { key: 'updated', label: 'Updated', render: (r) => formatInstant(r.updated_at) },
    ];

    return (
        <div className="space-y-4">
            <FilterBar
                searchValue={search}
                onSearchChange={(v) => { setSearch(v); setPage(1); }}
                searchPlaceholder="Search tests, packages or aliases…"
                activeFiltersCount={[type, published].filter(Boolean).length}
                onClearAll={() => { setSearch(''); setType(''); setPublished(''); setPage(1); }}
            >
                <div className="flex flex-wrap gap-2 col-span-full min-w-0">
                    {[['', 'All types'], ['test', 'Tests'], ['package', 'Packages']].map(([value, label]) => (
                        <Chip key={value || 'all'} className="cursor-pointer min-h-9 px-3 sm:min-h-0" variant={type === value ? 'solid' : 'bordered'}
                            color={type === value ? 'primary' : 'default'} onClick={() => { setType(value); setPage(1); }}>
                            {label}
                        </Chip>
                    ))}
                    <span className="hidden sm:block w-px bg-gray-200 mx-1" />
                    {[['', 'Any status'], ['true', 'Published'], ['false', 'Drafts']].map(([value, label]) => (
                        <Chip key={value || 'any'} className="cursor-pointer min-h-9 px-3 sm:min-h-0" variant={published === value ? 'solid' : 'bordered'}
                            color={published === value ? 'primary' : 'default'} onClick={() => { setPublished(value); setPage(1); }}>
                            {label}
                        </Chip>
                    ))}
                </div>
            </FilterBar>
            {error && <Alert variant="danger" title="Failed to load catalog" message={apiError(error)} />}
            <div className="text-sm text-gray-500">{total} item{total === 1 ? '' : 's'}</div>
            <ResponsiveTable
                columns={columns}
                data={items}
                isLoading={isLoading}
                onRowClick={(r) => router.push(`/lab-catalog/${r.id}`)}
                emptyState={{
                    icon: 'inbox',
                    title: 'No catalog items',
                    description: canManage ? 'Create the first master test.' : 'Nothing matches these filters.',
                    ...(search || type || published
                        ? { onAction: () => { setSearch(''); setType(''); setPublished(''); setPage(1); }, actionLabel: 'Clear filters' }
                        : canManage ? { onAction: () => router.push('/lab-catalog/new'), actionLabel: 'New test / package' } : {}),
                }}
                actions={[{ label: 'Open', icon: <Eye className="w-4 h-4" />, onClick: (r) => router.push(`/lab-catalog/${r.id}`) }]}
            />
            {totalPages > 1 && (
                <div className="flex justify-center mt-6 max-w-full overflow-x-auto pb-1">
                    <Pagination total={totalPages} page={page} onChange={setPage} showControls />
                </div>
            )}
        </div>
    );
}

function TagsList({ canManage, canView }) {
    const { data: tags = [], isLoading } = useGetDxTagsQuery(undefined, { skip: !canView });
    const [saveTag, { isLoading: saving }] = useSaveDxTagMutation();
    const modal = useDisclosure();
    const [tag, setTag] = useState(EMPTY_TAG);
    const set = (key) => (value) => setTag((p) => ({ ...p, [key]: value }));

    const handleSave = async () => {
        const { id, ...rest } = tag;
        try {
            await saveTag({
                id,
                tag_type: rest.tag_type,
                name: rest.name.trim(),
                slug: rest.slug || null,
                description: rest.description || null,
                seo_title: rest.seo_title || null,
                seo_description: rest.seo_description || null,
                sort_order: Number(rest.sort_order) || 0,
                is_active: rest.is_active,
            }).unwrap();
            toast.success('Tag saved');
            modal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not save tag'));
        }
    };

    const columns = [
        { key: 'name', label: 'Name', render: (r) => <span className="font-medium">{r.name}</span> },
        { key: 'type', label: 'Type', render: (r) => humanize(r.tag_type) },
        { key: 'slug', label: 'Page', render: (r) => <span className="text-xs text-gray-500">/lab-tests/{r.tag_type === 'organ' ? 'organs' : 'conditions'}/{r.slug}</span> },
        { key: 'active', label: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} /> },
    ];

    return (
        <div className="space-y-4">
            {canManage && (
                <div className="flex justify-end">
                    <Button size="sm" color="primary" className="min-h-11 sm:min-h-9" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setTag(EMPTY_TAG); modal.onOpen(); }}>
                        Add tag
                    </Button>
                </div>
            )}
            <ResponsiveTable
                columns={columns}
                data={tags}
                isLoading={isLoading}
                emptyState={{ icon: 'inbox', title: 'No tags', description: 'Add conditions like Diabetes or organs like Thyroid.' }}
                actions={canManage ? [{
                    label: 'Edit',
                    icon: <Edit className="w-4 h-4" />,
                    onClick: (r) => {
                        setTag({
                            ...EMPTY_TAG, ...r,
                            description: r.description || '', seo_title: r.seo_title || '', seo_description: r.seo_description || '',
                            sort_order: String(r.sort_order ?? 0),
                        });
                        modal.onOpen();
                    },
                }] : []}
            />
            <FormModal
                isOpen={modal.isOpen}
                onOpenChange={modal.onOpenChange}
                title={tag.id ? 'Edit tag' : 'Add tag'}
                onSubmit={handleSave}
                isLoading={saving}
                isDisabled={tag.name.trim().length < 2}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Type" value={tag.tag_type} options={toOptions(DX_TAG_TYPES)} onChange={(v) => set('tag_type')(v || 'condition')} />
                    <Input label="Name" isRequired value={tag.name} onValueChange={set('name')} />
                    <Input label="URL slug" value={tag.slug} onValueChange={set('slug')} description="Leave empty to generate" />
                    <Textarea label="Intro (landing page)" minRows={3} value={tag.description} onValueChange={set('description')} />
                    <Input label="SEO title" maxLength={70} value={tag.seo_title} onValueChange={set('seo_title')} />
                    <Textarea label="Meta description" maxLength={170} minRows={2} value={tag.seo_description} onValueChange={set('seo_description')} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:items-end">
                        <Input label="Sort order" type="number" value={tag.sort_order} onValueChange={set('sort_order')} />
                        <label className="flex min-h-11 items-center gap-2 text-sm">
                            <input type="checkbox" className="h-5 w-5" checked={tag.is_active} onChange={(e) => set('is_active')(e.target.checked)} />
                            Active
                        </label>
                    </div>
                </div>
            </FormModal>
        </div>
    );
}

export default function LabCatalogPage() {
    const router = useRouter();
    const user = useSelector((state) => state.auth.user);
    const canManage = hasPermission(user, PERMISSIONS.DX_CATALOG_MANAGE_ANY);
    const canView = hasPermission(user, PERMISSIONS.DX_CATALOG_READ_ANY);
    const [tab, setTab] = useState('items');

    return (
        <ListPageLayout
            title="Lab catalog"
            breadcrumbs={[{ label: 'Lab catalog' }]}
            actions={canManage && tab === 'items' ? (
                <Button color="primary" size="sm" className="min-h-11 sm:min-h-9" startContent={<Plus className="w-4 h-4" />} onPress={() => router.push('/lab-catalog/new')}>
                    <span className="hidden sm:inline">New test / package</span>
                    <span className="sm:hidden">New</span>
                </Button>
            ) : null}
        >
            {!canView && <Alert variant="warning" message="You do not have permission to view the lab catalog." />}
            <Tabs aria-label="Catalog sections" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))} variant="underlined" classNames={{ tab: 'min-h-11' }}>
                <Tab key="items" title="Tests & packages">
                    <div className="pt-4"><CatalogItemsList canManage={canManage} canView={canView} /></div>
                </Tab>
                <Tab key="tags" title="Tags">
                    <div className="pt-4"><TagsList canManage={canManage} canView={canView} /></div>
                </Tab>
            </Tabs>
        </ListPageLayout>
    );
}
