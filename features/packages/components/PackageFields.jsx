/**
 * Package form fields, shared by the create/edit pages and the "Custom package" drawer.
 * The price follows the list total until the user types their own.
 */

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm, useFieldArray, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { Minus, Plus, Trash2 } from '@/lib/icons';
import { Button, Input, SearchableSelect, Switch, Textarea } from '@/lib/heroui';
import FormFileUpload from '@/components/ui/FormFileUpload';
import { CreateNewButton } from '@/features/quick-create/QuickCreate';
import { cn } from '@/utils/cn';
import { packageSchema } from '@/lib/validation/package';
import { useGetServicesQuery, useUploadCatalogImageMutation } from '@/redux/services/api';
import { serviceOptions } from '@/utils/pickerOptions';
import { normalizeApiList } from '@/utils/normalizeApiList';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { formatInr, listTotal, packageFormValues, percentOff, sittingCount } from '../packageUtils';

const IMAGE_FOLDER = 'service-images';
const DISCOUNTS = [0, 10, 15, 20, 25];
const VALIDITY = [['30', '1 month'], ['90', '3 months'], ['180', '6 months'], ['365', '1 year'], ['', 'No expiry']];

function Choice({ isSelected, children, onClick }) {
    return (
        <button
            type="button"
            aria-pressed={isSelected}
            onClick={onClick}
            className={cn(
                'min-h-11 rounded-full border px-3 text-xs font-medium sm:min-h-8',
                isSelected ? 'border-primary-600 bg-primary-50 text-primary-800' : 'border-gray-200 text-gray-600 hover:border-primary-300',
            )}
        >
            {children}
        </button>
    );
}

function Section({ title, hint, children }) {
    return (
        <section className="space-y-3 rounded-xl border border-gray-200 p-3 sm:p-4">
            <div>
                <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
                {hint ? <p className="text-xs text-gray-500">{hint}</p> : null}
            </div>
            {children}
        </section>
    );
}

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
    const { control, setValue, formState: { errors } } = methods;
    const { fields, append, remove } = useFieldArray({ control, name: 'services' });
    const rows = useWatch({ control, name: 'services' });
    const price = useWatch({ control, name: 'final_price' });
    const validity = useWatch({ control, name: 'valid_for_days' });
    // A saved price stays put; a new one follows the list total until staff set their own.
    // (RHF's dirtyFields can't tell: editing a service row marks every changed field dirty.)
    const [priceTouched, setPriceTouched] = useState(() => Boolean(methods.formState.defaultValues?.final_price));
    const [uploadImage, { isLoading: isUploading }] = useUploadCatalogImageMutation();

    const total = listTotal(rows, services);
    const items = useMemo(() => serviceOptions(services), [services]);

    useEffect(() => {
        if (!priceTouched && total > 0) setValue('final_price', String(total));
    }, [priceTouched, total, setValue]);

    const handleImage = useCallback(async (file) => {
        if (!file) return;
        try {
            const { url } = await uploadImage({ file, folder: IMAGE_FOLDER }).unwrap();
            setValue('image_url', url, { shouldDirty: true });
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Failed to upload image'));
        }
    }, [setValue, uploadImage]);

    const saving = percentOff(total, price);
    const sittings = sittingCount(rows);
    const byId = useMemo(() => new Map(services.map((svc) => [String(svc.id), svc])), [services]);
    const setPrice = (value) => {
        setPriceTouched(true);
        setValue('final_price', String(value), { shouldDirty: true, shouldValidate: true });
    };
    const servicesError = errors.services?.root?.message || errors.services?.message;

    return (
        <div className="space-y-3">
            <Section title="1. Services and sittings" hint="What the customer gets.">
                {fields.map((field, index) => {
                    const picked = byId.get(String(rows?.[index]?.service_id));
                    const quantity = Number(rows?.[index]?.quantity) || 0;
                    const setQuantity = (value) =>
                        setValue(`services.${index}.quantity`, Math.max(1, value), { shouldDirty: true, shouldValidate: true });
                    return (
                        <div key={field.id} className="space-y-2 rounded-lg bg-gray-50 p-2">
                            <div className="flex items-start gap-2">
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
                                            withImages
                                        />
                                    )}
                                />
                                <Button isIconOnly type="button" variant="light" aria-label={`Remove service ${index + 1}`}
                                    isDisabled={fields.length === 1} onPress={() => remove(index)}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button isIconOnly size="sm" type="button" variant="flat" aria-label="One sitting fewer"
                                    isDisabled={quantity <= 1} onPress={() => setQuantity(quantity - 1)}>
                                    <Minus className="h-4 w-4" />
                                </Button>
                                <div className="w-16 shrink-0">
                                    <Field control={control} name={`services.${index}.quantity`} type="number" min={1}
                                        aria-label="Number of sittings" />
                                </div>
                                <Button isIconOnly size="sm" type="button" variant="flat" aria-label="One sitting more"
                                    onPress={() => setQuantity(quantity + 1)}>
                                    <Plus className="h-4 w-4" />
                                </Button>
                                {[3, 5, 7].map((n) => (
                                    <Choice key={n} isSelected={quantity === n} onClick={() => setQuantity(n)}>{n} sittings</Choice>
                                ))}
                                {picked ? (
                                    <span className="ms-auto text-xs text-gray-500">
                                        {formatInr(picked.price)} × {quantity} = <strong className="text-gray-900">{formatInr(Number(picked.price) * quantity)}</strong>
                                    </span>
                                ) : null}
                            </div>
                        </div>
                    );
                })}
                {servicesError ? <p className="text-xs text-danger" role="alert">{servicesError}</p> : null}
                <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="flat" startContent={<Plus className="h-4 w-4" />}
                        onPress={() => append({ service_id: '', quantity: 1 })}>
                        Add another service
                    </Button>
                    <CreateNewButton type="service" onCreated={(service) => {
                        const empty = (rows || []).findIndex((row) => !row.service_id);
                        if (empty >= 0) setValue(`services.${empty}.service_id`, String(service.id), { shouldDirty: true });
                        else append({ service_id: String(service.id), quantity: 1 });
                    }} />
                </div>
            </Section>

            <Section title="2. Price and validity" hint={total > 0 ? `List price ${formatInr(total)} for ${sittings} sitting${sittings === 1 ? '' : 's'}` : 'Pick a service to see the list price.'}>
                <div className="flex flex-wrap gap-2">
                    {DISCOUNTS.map((off) => (
                        <Choice key={off} isSelected={total > 0 && Number(price) === Math.round(total * (100 - off) / 100)}
                            onClick={() => total > 0 && setPrice(Math.round(total * (100 - off) / 100))}>
                            {off ? `${off}% off` : 'List price'}
                        </Choice>
                    ))}
                </div>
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
                            onValueChange={(v) => {
                                if (v !== String(field.value ?? '')) setPriceTouched(true);
                                field.onChange(v);
                            }}
                            errorMessage={fieldState.error?.message}
                            isInvalid={Boolean(fieldState.error)}
                            description={Number(price) > 0 && sittings > 0
                                ? `${formatInr(Number(price) / sittings)} per sitting${saving > 0 ? ` · customer saves ${formatInr(total - Number(price))} (${saving}%)` : ''}`
                                : undefined}
                        />
                    )}
                />
                <div className="flex flex-wrap gap-2" role="group" aria-label="Validity">
                    {VALIDITY.map(([days, label]) => (
                        <Choice key={label} isSelected={String(validity ?? '') === days}
                            onClick={() => setValue('valid_for_days', days, { shouldDirty: true, shouldValidate: true })}>
                            {label}
                        </Choice>
                    ))}
                </div>
                <Field control={control} name="valid_for_days" label="Valid for (days)" type="number" min={1} placeholder="No expiry" />
            </Section>

            <Section title="3. Name and picture" hint="Optional. The name is taken from the services if left empty.">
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

            </Section>

            {compact ? null : (
                <Section title="4. Details" hint="Shown to customers.">
                    <Field control={control} name="description" component={Textarea} label="Description" minRows={2} />
                    <Field control={control} name="category" label="Category" />
                    <Field control={control} name="terms_and_conditions" component={Textarea} label="Terms and conditions" minRows={2} />
                </Section>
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
