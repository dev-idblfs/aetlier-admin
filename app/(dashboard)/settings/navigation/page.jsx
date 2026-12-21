/**
 * Navigation Management Page
 * Admin interface to manage sidebar navigation items
 */

'use client';

import { useState, useMemo } from 'react';
import {
    Card,
    CardBody,
    Button,
    Checkbox,
    Chip,
    Input,
    Switch,
    useDisclosure,
    Spinner,
    Select,
    SelectItem,
} from '@/lib/heroui';
import {
    Menu,
    Plus,
    Edit,
    Trash2,
    GripVertical,
    ChevronRight,
    ChevronDown,
    LayoutDashboard,
    Calendar,
    Users,
    UserCog,
    Briefcase,
    Settings,
    Shield,
    Key,
    Wallet,
    FileText,
    Receipt,
    Contact,
    BarChart3,
    Target,
} from '@/lib/icons';
import { toast } from 'react-hot-toast';
import { ListPageLayout, ConfirmModal, FormModal, BulkActionBar } from '@/components/ui';
import {
    useGetAllNavigationQuery,
    useCreateNavigationItemMutation,
    useUpdateNavigationItemMutation,
    useDeleteNavigationItemMutation,
    useBulkDeleteNavigationMutation,
    useUpdateNavigationPermissionsMutation,
    useReorderNavigationMutation,
    useGetPermissionsQuery,
    useGetNavigationPermissionPresetsQuery,
} from '@/redux/services/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
    getPresetPermissionsForHref,
    getPresetPermissionsForLabel,
} from '@/utils/routeAccess';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';

// Available icons for navigation items
const AVAILABLE_ICONS = [
    { name: 'LayoutDashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { name: 'Calendar', icon: Calendar, label: 'Calendar' },
    { name: 'Users', icon: Users, label: 'Users' },
    { name: 'UserCog', icon: UserCog, label: 'User Settings' },
    { name: 'Briefcase', icon: Briefcase, label: 'Briefcase' },
    { name: 'Settings', icon: Settings, label: 'Settings' },
    { name: 'Shield', icon: Shield, label: 'Shield' },
    { name: 'Key', icon: Key, label: 'Key' },
    { name: 'Wallet', icon: Wallet, label: 'Wallet' },
    { name: 'FileText', icon: FileText, label: 'Document' },
    { name: 'Receipt', icon: Receipt, label: 'Receipt' },
    { name: 'Contact', icon: Contact, label: 'Contact' },
    { name: 'BarChart3', icon: BarChart3, label: 'Chart' },
    { name: 'Menu', icon: Menu, label: 'Menu' },
    { name: 'Target', icon: Target, label: 'Target' },
];

const ICON_MAP = Object.fromEntries(
    AVAILABLE_ICONS.map(({ name, icon }) => [name, icon])
);

const getIcon = (iconName) => {
    return ICON_MAP[iconName] || LayoutDashboard;
};

/**
 * Navigation Item Card Component
 */
function NavigationItemCard({ item, onEdit, onDelete, onManagePermissions, onToggleSelect, selectedIds, level = 0 }) {
    const [isExpanded, setIsExpanded] = useState(true);
    const IconComponent = getIcon(item.icon);
    const hasChildren = item.children && item.children.length > 0;

    return (
        <div className={`${level > 0 ? 'ml-3 border-l-2 border-gray-200 pl-2 sm:ml-6 sm:pl-4' : ''}`}>
            <Card className="mb-2">
                <CardBody className="p-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:flex-nowrap sm:gap-3">
                        {/* Drag Handle — visual only; reorder via sort_order field when editing */}
                        <GripVertical className="hidden h-4 w-4 shrink-0 text-gray-400 sm:block" />
                        <Checkbox
                            isSelected={selectedIds.includes(item.id)}
                            onValueChange={() => onToggleSelect(item.id)}
                            aria-label={`Select ${item.label}`}
                        />

                        {/* Expand/Collapse for items with children */}
                        {hasChildren ? (
                            <button
                                onClick={() => setIsExpanded(!isExpanded)}
                                aria-label={isExpanded ? 'Collapse' : 'Expand'}
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded hover:bg-gray-100 sm:h-8 sm:w-8"
                            >
                                {isExpanded ? (
                                    <ChevronDown className="w-4 h-4 text-gray-500" />
                                ) : (
                                    <ChevronRight className="w-4 h-4 text-gray-500" />
                                )}
                            </button>
                        ) : (
                            <div className="hidden w-8 shrink-0 sm:block" />
                        )}

                        {/* Icon */}
                        <div className={`shrink-0 p-2 rounded-lg ${item.is_active ? 'bg-primary-50' : 'bg-gray-100'}`}>
                            <IconComponent className={`w-4 h-4 ${item.is_active ? 'text-primary-600' : 'text-gray-400'}`} />
                        </div>

                        {/* Label & Info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className={`break-words font-medium ${!item.is_active ? 'text-gray-400' : ''}`}>
                                    {item.label}
                                </span>
                                {!item.is_active && (
                                    <Chip size="sm" variant="flat" color="default">
                                        Inactive
                                    </Chip>
                                )}
                            </div>
                            <p className="text-xs text-gray-500 truncate">
                                {item.href || 'Parent item (no link)'}
                            </p>
                        </div>

                        {/* Permissions count */}
                        <Chip
                            size="sm"
                            variant="flat"
                            color="secondary"
                            className="order-last ml-1 cursor-pointer sm:order-none sm:ml-0"
                            onClick={() => onManagePermissions(item)}
                        >
                            {item.permissions?.length || 0} permissions
                        </Chip>

                        {/* Actions */}
                        <div className="flex shrink-0 items-center gap-1">
                            <Button
                                isIconOnly
                                size="sm"
                                variant="light"
                                aria-label="Edit"
                                className="h-11 w-11 min-w-11 sm:h-8 sm:w-8 sm:min-w-8"
                                onPress={() => onEdit(item)}
                            >
                                <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                                isIconOnly
                                size="sm"
                                variant="light"
                                color="danger"
                                aria-label="Delete"
                                className="h-11 w-11 min-w-11 sm:h-8 sm:w-8 sm:min-w-8"
                                onPress={() => onDelete(item)}
                            >
                                <Trash2 className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                </CardBody>
            </Card>

            {/* Children */}
            <AnimatePresence>
                {hasChildren && isExpanded && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        {item.children.map((child) => (
                            <NavigationItemCard
                                key={child.id}
                                item={child}
                                onEdit={onEdit}
                                onDelete={onDelete}
                                onManagePermissions={onManagePermissions}
                                onToggleSelect={onToggleSelect}
                                selectedIds={selectedIds}
                                level={level + 1}
                            />
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default function NavigationManagementPage() {
    // API hooks
    const { data: navItems = [], isLoading, isError, refetch } = useGetAllNavigationQuery();
    const { data: permissionsData } = useGetPermissionsQuery();
    const { data: navPresets } = useGetNavigationPermissionPresetsQuery();
    const [createNavItem, { isLoading: isCreating }] = useCreateNavigationItemMutation();
    const [updateNavItem, { isLoading: isUpdating }] = useUpdateNavigationItemMutation();
    const [deleteNavItem, { isLoading: isDeleting }] = useDeleteNavigationItemMutation();
    const [updatePermissions, { isLoading: isUpdatingPermissions }] = useUpdateNavigationPermissionsMutation();
    const [reorderNavigation] = useReorderNavigationMutation();

    // Modal states
    const createModal = useDisclosure();
    const editModal = useDisclosure();
    const deleteModal = useDisclosure();
    const permissionsModal = useDisclosure();

    // Form states
    const [selectedItem, setSelectedItem] = useState(null);
    const [formData, setFormData] = useState({
        label: '',
        href: '',
        icon: 'LayoutDashboard',
        parent_id: '',
        sort_order: 0,
        is_active: true,
    });
    const [selectedPermissions, setSelectedPermissions] = useState([]);
    const [labelError, setLabelError] = useState('');
    const {
        selectedIds,
        onSelectionChange,
        clearSelection,
        selectedCount,
    } = useBulkSelection(navItems, 1, navItems.length || 1);
    const {
        isBulkOpen,
        onBulkOpen,
        onBulkOpenChange,
        handleBulkConfirm,
        isBulkLoading,
    } = useBulkDeleteAction(useBulkDeleteNavigationMutation, 'navigation items');

    // Get flat list of parent items for parent selection
    const parentOptions = useMemo(() => {
        const options = [{ id: '', label: 'None (Top Level)' }];
        navItems.forEach((item) => {
            options.push({ id: item.id, label: item.label });
        });
        return options;
    }, [navItems]);

    // Permissions list
    // GET /admin/permissions returns a bare array of { id, name, description, ... }
    const allPermissions = useMemo(
        () => (Array.isArray(permissionsData) ? permissionsData : []).map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
        })),
        [permissionsData],
    );

    const presetHint = useMemo(() => {
        const hrefPerms = getPresetPermissionsForHref(formData.href, navPresets);
        const labelPerms = !formData.href
            ? getPresetPermissionsForLabel(formData.label, navPresets)
            : [];
        const perms = hrefPerms.length ? hrefPerms : labelPerms;
        if (!perms.length) {
            return 'No preset for this path — assign permissions manually after save.';
        }
        return `Auto-configured on save (any of): ${perms.join(', ')}`;
    }, [formData.href, formData.label, navPresets]);

    // Handlers
    const resetForm = () => {
        setFormData({
            label: '',
            href: '',
            icon: 'LayoutDashboard',
            parent_id: '',
            sort_order: 0,
            is_active: true,
        });
        setSelectedItem(null);
        setLabelError('');
    };

    const handleCreate = async () => {
        if (!formData.label?.trim()) {
            setLabelError('Label is required');
            return;
        }
        setLabelError('');

        try {
            await createNavItem({
                label: formData.label,
                href: formData.href || null,
                icon: formData.icon,
                parent_id: formData.parent_id || null,
                sort_order: parseInt(formData.sort_order) || 0,
                is_active: formData.is_active,
            }).unwrap();
            toast.success(
                getPresetPermissionsForHref(formData.href, navPresets).length ||
                    getPresetPermissionsForLabel(formData.label, navPresets).length
                    ? 'Navigation item created with permissions'
                    : 'Navigation item created',
            );
            createModal.onClose();
            resetForm();
        } catch (error) {
            toast.error('Failed to create navigation item');
        }
    };

    const handleEdit = (item) => {
        setSelectedItem(item);
        setFormData({
            label: item.label,
            href: item.href || '',
            icon: item.icon || 'LayoutDashboard',
            parent_id: item.parent_id || '',
            sort_order: item.sort_order || 0,
            is_active: item.is_active !== false,
        });
        editModal.onOpen();
    };

    const handleUpdate = async () => {
        if (!selectedItem || !formData.label?.trim()) {
            setLabelError('Label is required');
            return;
        }
        setLabelError('');

        try {
            await updateNavItem({
                id: selectedItem.id,
                label: formData.label,
                href: formData.href || null,
                icon: formData.icon,
                parent_id: formData.parent_id || null,
                sort_order: parseInt(formData.sort_order) || 0,
                is_active: formData.is_active,
            }).unwrap();
            toast.success('Navigation item updated');
            editModal.onClose();
            resetForm();
        } catch (error) {
            toast.error('Failed to update navigation item');
        }
    };

    const handleDelete = (item) => {
        setSelectedItem(item);
        deleteModal.onOpen();
    };

    const confirmDelete = async () => {
        if (!selectedItem) return;

        try {
            await deleteNavItem(selectedItem.id).unwrap();
            toast.success('Navigation item deleted');
            deleteModal.onClose();
            setSelectedItem(null);
        } catch (error) {
            toast.error('Failed to delete navigation item');
        }
    };

    const handleManagePermissions = (item) => {
        setSelectedItem(item);
        setSelectedPermissions(item.permissions?.map((p) => p.id) || []);
        permissionsModal.onOpen();
    };

    const handleSavePermissions = async () => {
        if (!selectedItem) return;

        try {
            await updatePermissions({
                id: selectedItem.id,
                permission_ids: selectedPermissions,
            }).unwrap();
            toast.success('Permissions updated');
            permissionsModal.onClose();
            setSelectedItem(null);
        } catch (error) {
            toast.error('Failed to update permissions');
        }
    };

    const togglePermission = (permId) => {
        setSelectedPermissions((prev) =>
            prev.includes(permId)
                ? prev.filter((id) => id !== permId)
                : [...prev, permId]
        );
    };
    const handleToggleSelect = (id) => {
        onSelectionChange(
            selectedIds.includes(id)
                ? selectedIds.filter((selectedId) => selectedId !== id)
                : [...selectedIds, id]
        );
    };

    const handleReorder = async (reorderedItems) => {
        try {
            await reorderNavigation(reorderedItems).unwrap();
            toast.success('Navigation order updated');
        } catch (error) {
            toast.error('Failed to reorder navigation');
        }
    };

    // Navigation Form Fields
    const formFields = (
        <div className="space-y-4">
            <Input
                label="Label"
                placeholder="e.g., Dashboard"
                value={formData.label}
                onChange={(e) => {
                    setFormData({ ...formData, label: e.target.value });
                    if (labelError) setLabelError('');
                }}
                isRequired
                isInvalid={!!labelError}
                errorMessage={labelError}
            />
            <Input
                label="URL Path"
                placeholder="e.g., /dashboard"
                value={formData.href}
                onChange={(e) => setFormData({ ...formData, href: e.target.value })}
                description={presetHint}
            />
            <Select
                label="Icon"
                selectedKeys={formData.icon ? [formData.icon] : []}
                onSelectionChange={(keys) => setFormData({ ...formData, icon: Array.from(keys)[0] })}
            >
                {AVAILABLE_ICONS.map((iconItem) => {
                    const IconComp = iconItem.icon;
                    return (
                        <SelectItem key={iconItem.name} startContent={<IconComp className="w-4 h-4" />}>
                            {iconItem.label}
                        </SelectItem>
                    );
                })}
            </Select>
            <Select
                label="Parent Item"
                selectedKeys={formData.parent_id ? [formData.parent_id] : ['']}
                onSelectionChange={(keys) => setFormData({ ...formData, parent_id: Array.from(keys)[0] || '' })}
            >
                {parentOptions.map((option) => (
                    <SelectItem key={option.id}>{option.label}</SelectItem>
                ))}
            </Select>
            <Input
                label="Sort Order"
                type="number"
                placeholder="0"
                value={formData.sort_order.toString()}
                onChange={(e) => setFormData({ ...formData, sort_order: parseInt(e.target.value) || 0 })}
            />
            <div className="flex items-center justify-between">
                <span className="text-sm">Active</span>
                <Switch
                    isSelected={formData.is_active}
                    onValueChange={(val) => setFormData({ ...formData, is_active: val })}
                />
            </div>
        </div>
    );

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Spinner size="lg" />
            </div>
        );
    }

    if (isError) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-500 mb-4">Failed to load navigation items</p>
                <Button onPress={refetch}>Try Again</Button>
            </div>
        );
    }

    return (
        <ListPageLayout
            title="Navigation Management"
            breadcrumbs={[
                { label: 'Settings', href: '/settings' },
                { label: 'Navigation' },
            ]}
            actions={
                <Button
                    color="primary"
                    size="sm"
                    className="min-h-11 sm:min-h-8"
                    startContent={<Plus className="w-4 h-4" />}
                    onPress={() => {
                        resetForm();
                        createModal.onOpen();
                    }}
                >
                    Add Item
                </Button>
            }
        >
            <BulkActionBar
                count={selectedCount}
                onDelete={onBulkOpen}
                onClear={clearSelection}
                canDelete
            />

            {/* Navigation Items List */}
            <div className="space-y-2">
                {navItems.length === 0 ? (
                    <Card>
                        <CardBody className="py-12 text-center">
                            <Menu className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                            <p className="text-gray-500 mb-4">No navigation items configured</p>
                            <Button
                                color="primary"
                                variant="flat"
                                startContent={<Plus className="w-4 h-4" />}
                                onPress={() => {
                                    resetForm();
                                    createModal.onOpen();
                                }}
                            >
                                Add First Item
                            </Button>
                        </CardBody>
                    </Card>
                ) : (
                    navItems.map((item) => (
                        <NavigationItemCard
                            key={item.id}
                            item={item}
                            onEdit={handleEdit}
                            onDelete={handleDelete}
                            onManagePermissions={handleManagePermissions}
                            onToggleSelect={handleToggleSelect}
                            selectedIds={selectedIds}
                        />
                    ))
                )}
            </div>

            {/* Create Modal */}
            <FormModal
                isOpen={createModal.isOpen}
                onClose={createModal.onClose}
                title="Add Navigation Item"
                onSubmit={handleCreate}
                isLoading={isCreating}
                submitLabel="Create"
            >
                {formFields}
            </FormModal>

            {/* Edit Modal */}
            <FormModal
                isOpen={editModal.isOpen}
                onClose={() => {
                    editModal.onClose();
                    resetForm();
                }}
                title="Edit Navigation Item"
                onSubmit={handleUpdate}
                isLoading={isUpdating}
                submitLabel="Save Changes"
            >
                {formFields}
            </FormModal>

            {/* Delete Confirmation Modal */}
            <ConfirmModal
                isOpen={deleteModal.isOpen}
                onClose={() => {
                    deleteModal.onClose();
                    setSelectedItem(null);
                }}
                title="Delete Navigation Item"
                message={`Are you sure you want to delete "${selectedItem?.label}"? ${selectedItem?.children?.length > 0
                        ? `This will also delete ${selectedItem.children.length} child item(s).`
                        : ''
                    }`}
                confirmLabel="Delete"
                confirmColor="danger"
                onConfirm={confirmDelete}
                isLoading={isDeleting}
            />

            <ConfirmModal
                isOpen={isBulkOpen}
                onClose={() => onBulkOpenChange(false)}
                onConfirm={() => handleBulkConfirm(selectedIds, clearSelection)}
                title={`Delete ${selectedCount} navigation items?`}
                message="Selected navigation items will be soft-deleted."
                confirmLabel="Delete"
                type="danger"
                isLoading={isBulkLoading}
            />

            {/* Permissions Modal */}
            <FormModal
                isOpen={permissionsModal.isOpen}
                onClose={() => {
                    permissionsModal.onClose();
                    setSelectedItem(null);
                }}
                title={`Permissions for "${selectedItem?.label}"`}
                onSubmit={handleSavePermissions}
                isLoading={isUpdatingPermissions}
                submitLabel="Save Permissions"
                size="2xl"
            >
                <div className="space-y-2 max-h-[55dvh] overflow-y-auto sm:max-h-96">
                    <p className="text-sm text-gray-500 mb-4">
                        Select which permissions are required to view this navigation item.
                        Users with any of the selected permissions will see this item.
                    </p>
                    {allPermissions.length === 0 ? (
                        <p className="text-gray-400 text-center py-4">No permissions available</p>
                    ) : (
                        allPermissions.map((perm) => (
                            <Card
                                key={perm.id}
                                isPressable
                                onPress={() => togglePermission(perm.id)}
                                className={`${selectedPermissions.includes(perm.id)
                                        ? 'border-primary-500 bg-primary-50'
                                        : ''
                                    }`}
                            >
                                <CardBody className="p-3">
                                    <div className="flex items-center gap-3">
                                        <Checkbox
                                            isSelected={selectedPermissions.includes(perm.id)}
                                            onValueChange={() => togglePermission(perm.id)}
                                            aria-label={`Select permission ${perm.name}`}
                                        />
                                        <div className="min-w-0">
                                            <p className="break-all font-mono text-sm">{perm.name}</p>
                                            {perm.description && (
                                                <p className="text-xs text-gray-500">{perm.description}</p>
                                            )}
                                        </div>
                                    </div>
                                </CardBody>
                            </Card>
                        ))
                    )}
                </div>
            </FormModal>
        </ListPageLayout>
    );
}
