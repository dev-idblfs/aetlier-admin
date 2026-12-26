/**
 * Package form fields, shared by the create/edit pages and the "Custom package" drawer.
 * The price follows the list total until the user types their own.
 */

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm, useFieldArray, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { Plus, Trash2 } from '@/lib/icons';
import { Button, Input, SearchableSelect, Switch, Textarea } from '@/lib/heroui';
import FormFileUpload from '@/components/ui/FormFileUpload';
import { packageSchema } from '@/lib/validation/package';
import { useGetServicesQuery, useUploadCatalogImageMutation } from '@/redux/services/api';
import { serviceOptions } from '@/utils/pickerOptions';
import { normalizeApiList } from '@/utils/normalizeApiList';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { formatInr, listTotal, packageFormValues } from '../packageUtils';

const IMAGE_FOLDER = 'service-images';

// Controller, not register(): the HeroUI field is controlled, so values set through a ref are lost.
function Field({ control, name, component: Component = Input, ...props }) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <Component
                    {...props}
                    name={field.name}
                    value={String(field.value ?? '')}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    isInvalid={Boolean(fieldState.error)}
                    errorMessage={fieldState.error?.message}
                />
            )}
        />
    );
}

/** Form state plus the service catalog (which also keeps services already in the package). */
export function usePackageForm(pkg, defaults) {
    const methods = useForm({
        resolver: zodResolver(packageSchema),
        defaultValues: packageFormValues(pkg, defaults),
    });
    const { data } = useGetServicesQuery({ activeOnly: true });
    const services = useMemo(() => {
        const active = normalizeApiList(data);
        const known = new Set(active.map((s) => String(s.id)));
        return [...active, ...(pkg?.services || []).filter((s) => !known.has(String(s.id)))];
    }, [data, pkg]);
    return { methods, services };
}

export default function PackageFields({ methods, services, compact = false }) {
    const { control, setValue, formState: { errors, dirtyFields } } = methods;
    const { fields, append, remove } = useFieldArray({ control, name: 'services' });
    const rows = useWatch({ control, name: 'services' });
    const price = useWatch({ control, name: 'final_price' });
    const [priceTouched, setPriceTouched] = useState(false);
    const [uploadImage, { isLoading: isUploading }] = useUploadCatalogImageMutation();

    const total = listTotal(rows, services);
    const items = useMemo(() => serviceOptions(services), [services]);
    const followsTotal = !priceTouched && !dirtyFields.final_price && !methods.formState.defaultValues?.final_price;

    useEffect(() => {
        if (followsTotal && total > 0) setValue('final_price', String(total));
    }, [followsTotal, total, setValue]);

    const handleImage = useCallback(async (file) => {
        if (!file) return;
        try {
            const { url } = await uploadImage({ file, folder: IMAGE_FOLDER }).unwrap();
            setValue('image_url', url, { shouldDirty: true });
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Failed to upload image'));
        }
    }, [setValue, uploadImage]);

    const saving = total > 0 && Number(price) > 0 ? Math.round((1 - Number(price) / total) * 100) : 0;
    const servicesError = errors.services?.root?.message || errors.services?.message;

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <p className="text-sm font-medium text-gray-900">Services and sittings</p>
                {fields.map((field, index) => (
                    <div key={field.id} className="flex items-end gap-2">
                        <Controller
                            control={control}
                            name={`services.${index}.service_id`}
                            render={({ field: f, fieldState }) => (
                                <SearchableSelect
                                    aria-label={`Service ${index + 1}`}
                                    placeholder="Search service"
                                    items={items}
                                    selectedKey={f.value}
                                    onSelectionChange={(key) => f.onChange(key || '')}
                                    errorMessage={fieldState.error?.message}
                                    className="flex-1"
                                />
                            )}
                        />
                        <Field
                            control={control}
                            name={`services.${index}.quantity`}
                            type="number"
                            min={1}
                            aria-label="Number of sittings"
                            className="w-20 shrink-0"
                        />
                        <Button
                            isIconOnly
                            type="button"
                            variant="light"
                            aria-label="Remove service"
                            isDisabled={fields.length === 1}
                            onPress={() => remove(index)}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                ))}
                {servicesError ? <p className="text-xs text-danger" role="alert">{servicesError}</p> : null}
                <Button
                    type="button"
                    size="sm"
                    variant="flat"
                    startContent={<Plus className="h-4 w-4" />}
                    onPress={() => append({ service_id: '', quantity: 1 })}
                >
                    Add service
                </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Controller
                    control={control}
                    name="final_price"
                    render={({ field, fieldState }) => (
                        <Input
                            label="Package price (₹)"
                            type="number"
                            min={0}
                            step="0.01"
                            isRequired
                            value={String(field.value ?? '')}
                            onValueChange={(v) => { setPriceTouched(true); field.onChange(v); }}
                            errorMessage={fieldState.error?.message}
                            isInvalid={Boolean(fieldState.error)}
                            description={total > 0 ? `List price ${formatInr(total)}${saving > 0 ? ` · ${saving}% off` : ''}` : undefined}
                        />
                    )}
                />
                <Field control={control} name="valid_for_days" label="Valid for (days)" type="number" min={1} placeholder="No expiry" />
            </div>

            <Field control={control} name="name" label="Name" placeholder={compact ? 'Named from the services if empty' : 'e.g. Glow package'} />

            <Controller
                control={control}
                name="image_url"
                render={({ field }) => (
                    <FormFileUpload
                        compact
                        label="Image"
                        description="PNG, JPEG, WebP · 5MB"
                        value={field.value}
                        onChange={field.onChange}
                        onFileSelect={handleImage}
                        disabled={isUploading}
                    />
                )}
            />

            {compact ? null : (
                <>
                    <Field control={control} name="description" component={Textarea} label="Description" minRows={2} />
                    <Field control={control} name="category" label="Category" />
                    <Field control={control} name="terms_and_conditions" component={Textarea} label="Terms and conditions" minRows={2} />
                </>
            )}

            <div className="space-y-2">
                <Controller
                    control={control}
                    name="is_template"
                    render={({ field }) => (
                        <Switch isSelected={field.value} onValueChange={field.onChange}>
                            Reusable package (shown in the catalog)
                        </Switch>
                    )}
                />
                {compact ? null : (
                    <Controller
                        control={control}
                        name="is_active"
                        render={({ field }) => (
                            <Switch isSelected={field.value} onValueChange={field.onChange}>Active</Switch>
                        )}
                    />
                )}
            </div>
        </div>
    );
}
