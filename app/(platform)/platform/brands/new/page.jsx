/**
 * Platform console: create a brand. The backend records it as draft and starts provisioning.
 */

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import { FormPageLayout, FormSectionCard } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { GST_STATE_OPTIONS } from '@/features/platform/constants';
import { brandCreateSchema, compactBrandPayload } from '@/lib/validation/platform';
import { useCreatePlatformBrandMutation } from '@/redux/services/api';

const EMPTY = {
  legal_name: '', trade_name: '', slug: '', gstin: '', pan: '', state_code: '',
  billing_address: '', billing_email: '', billing_phone: '', admin_name: '', admin_email: '',
};

export default function NewBrandPage() {
  const router = useRouter();
  const [createBrand, { isLoading, error }] = useCreatePlatformBrandMutation();
  const [submitError, setSubmitError] = useState(null);
  const { control, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(brandCreateSchema),
    defaultValues: EMPTY,
  });

  const onSubmit = async (values) => {
    setSubmitError(null);
    try {
      const run = await createBrand(compactBrandPayload(values)).unwrap();
      toast.success('Brand created. Provisioning has started.');
      router.push(`/platform/brands/${run.brand_id}`);
    } catch (err) {
      setSubmitError(err);
    }
  };

  const fieldProps = (name) => (field) => ({
    label: name,
    value: field.value,
    onValueChange: field.onChange,
    isInvalid: Boolean(errors[name]),
    errorMessage: errors[name]?.message,
  });

  return (
    <FormPageLayout
      title="New brand"
      breadcrumbs={[{ label: 'Brands', href: '/platform/brands' }, { label: 'New brand' }]}
      actions={
        <Button color="primary" size="sm" className="min-h-11 sm:min-h-8" isLoading={isLoading} onPress={handleSubmit(onSubmit)}>
          Create brand
        </Button>
      }
    >
      <form className="space-y-4 max-w-3xl" onSubmit={handleSubmit(onSubmit)} noValidate>
        <ApiErrorNotice error={submitError || error} title="Could not create the brand" />
        <FormSectionCard title="Business" description="Legal details used on invoices and the GST return.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Controller name="legal_name" control={control} render={({ field }) => <Input {...fieldProps('legal_name')(field)} isRequired />} />
            <Controller name="trade_name" control={control} render={({ field }) => <Input {...fieldProps('trade_name')(field)} />} />
            <Controller name="slug" control={control} render={({ field }) => <Input {...fieldProps('slug')(field)} isRequired description="Used in the brand's subdomain" />} />
            <Controller name="state_code" control={control} render={({ field }) => (
              <SimpleSelect label="State" value={field.value} onChange={field.onChange} options={GST_STATE_OPTIONS} isRequired placeholder="Select state" />
            )} />
            <Controller name="gstin" control={control} render={({ field }) => <Input {...fieldProps('gstin')(field)} description="Leave empty if not GST registered" />} />
            <Controller name="pan" control={control} render={({ field }) => <Input {...fieldProps('pan')(field)} />} />
          </div>
        </FormSectionCard>
        <FormSectionCard title="Billing contact">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Controller name="billing_email" control={control} render={({ field }) => <Input {...fieldProps('billing_email')(field)} type="email" />} />
            <Controller name="billing_phone" control={control} render={({ field }) => <Input {...fieldProps('billing_phone')(field)} />} />
            <Controller name="billing_address" control={control} render={({ field }) => <Input {...fieldProps('billing_address')(field)} className="sm:col-span-2" />} />
          </div>
        </FormSectionCard>
        <FormSectionCard title="First brand admin" description="Receives the invitation to set a password and enable two-factor sign-in.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Controller name="admin_name" control={control} render={({ field }) => <Input {...fieldProps('admin_name')(field)} />} />
            <Controller name="admin_email" control={control} render={({ field }) => <Input {...fieldProps('admin_email')(field)} type="email" isRequired />} />
          </div>
        </FormSectionCard>
      </form>
    </FormPageLayout>
  );
}
