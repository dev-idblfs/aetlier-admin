/**
 * Clinic signup. Public: the one-time token in the link is the credential.
 * The clinic enters its details; a platform operator approves before anything is created.
 */

'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input, Spinner } from '@/lib/heroui';
import { Alert, FormSectionCard } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { GST_STATE_OPTIONS } from '@/features/platform/constants';
import { BRAND_SLUG_PATTERN, clinicSignupSchema, compactBrandPayload } from '@/lib/validation/platform';
import { useCheckSignupSlugQuery, useGetClinicSignupQuery, useSubmitClinicSignupMutation } from '@/redux/services/api';

const EMPTY = {
  legal_name: '', trade_name: '', slug: '', gstin: '', pan: '', state_code: '',
  billing_address: '', billing_phone: '', admin_name: '',
};

const TEXT_FIELDS = {
  business: [
    ['legal_name', 'Legal name', { isRequired: true }],
    ['trade_name', 'Clinic name shown to patients'],
    ['gstin', 'GSTIN', { description: 'Leave empty if not GST registered' }],
    ['pan', 'PAN', { description: 'Needed before you go live' }],
    ['billing_phone', 'Phone', { isRequired: true, inputMode: 'tel', autoComplete: 'tel' }],
    ['billing_address', 'Address', { isRequired: true, className: 'sm:col-span-2' }],
  ],
  owner: [
    ['admin_name', 'Your name', { isRequired: true, autoComplete: 'name' }],
    ['admin_email', 'Your email', { isRequired: true, type: 'email', autoComplete: 'email' }],
  ],
};

function Message({ variant = 'info', title, message }) {
  return (
    <main className="mx-auto max-w-lg p-6">
      <Alert variant={variant} title={title} message={message} />
    </main>
  );
}

export default function ClinicSignupPage() {
  const { token } = useParams();
  const { data: signup, error, isLoading } = useGetClinicSignupQuery(token);

  if (isLoading) return <div className="flex justify-center py-16"><Spinner /></div>;
  if (error) {
    return error.status === 410
      ? <Message variant="danger" title="This link is no longer valid" message="It has expired or was withdrawn. Ask for a new one." />
      : <Message variant="danger" title="Link not found" message="Check the link you were sent, or try again." />;
  }
  if (signup.status === 'open') return <SignupForm token={token} signup={signup} />;
  if (signup.status === 'rejected') {
    return <Message variant="danger" title="Your signup was not approved" message={signup.rejection_reason || ''} />;
  }
  if (signup.status === 'approved') {
    return <Message variant="success" title="Approved" message="Check your email for the invitation to set your password." />;
  }
  return <Submitted />;
}

function Submitted() {
  return <Message variant="success" title="Details received" message="We will review them and email you an invitation to set your password." />;
}

function SignupForm({ token, signup }) {
  const [submit, { isLoading, error, isSuccess }] = useSubmitClinicSignupMutation();
  const [slugToCheck, setSlugToCheck] = useState('');
  const { control, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(clinicSignupSchema),
    defaultValues: { ...EMPTY, admin_email: signup.email || '' },
  });
  const slugCheck = useCheckSignupSlugQuery({ token, slug: slugToCheck }, { skip: !slugToCheck });
  const slugTaken = Boolean(slugToCheck) && slugCheck.data?.available === false;

  if (isSuccess) return <Submitted />;

  const onSubmit = (values) => submit({ token, ...compactBrandPayload(values) });
  const textField = ([name, label, props = {}]) => (
    <Controller key={name} name={name} control={control} render={({ field }) => (
      <Input label={label} value={field.value} onValueChange={field.onChange}
        isInvalid={Boolean(errors[name])} errorMessage={errors[name]?.message} {...props} />
    )} />
  );

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-xl font-semibold text-gray-900">Set up your clinic</h1>
        <p className="text-sm text-gray-600">This link expires {new Date(`${signup.expires_at}Z`).toLocaleString('en-IN')}.</p>
      </header>
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormSectionCard title="Your web address" description="Where your team signs in. It cannot be changed later.">
          <Controller name="slug" control={control} render={({ field }) => (
            <Input label="Name" isRequired value={field.value}
              onValueChange={(value) => field.onChange(value.toLowerCase())}
              onBlur={() => setSlugToCheck(BRAND_SLUG_PATTERN.test(field.value) ? field.value : '')}
              description={`${field.value || 'yourclinic'}.${signup.web_address_suffix}`}
              isInvalid={Boolean(errors.slug) || slugTaken}
              errorMessage={errors.slug?.message || (slugTaken ? 'That name is taken. Choose another.' : undefined)} />
          )} />
        </FormSectionCard>
        <FormSectionCard title="Business" description="Used on your invoices.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Controller name="state_code" control={control} render={({ field }) => (
              <div>
                <SimpleSelect label="State" value={field.value} onChange={field.onChange} options={GST_STATE_OPTIONS} isRequired placeholder="Select state" />
                {errors.state_code && <p className="mt-1 text-xs text-danger-600">{errors.state_code.message}</p>}
              </div>
            )} />
            {TEXT_FIELDS.business.map(textField)}
          </div>
        </FormSectionCard>
        <FormSectionCard title="Owner" description="This person manages the clinic and receives the invitation.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{TEXT_FIELDS.owner.map(textField)}</div>
        </FormSectionCard>
        <ApiErrorNotice error={error} title="Could not send your details" />
        <Button type="submit" color="primary" isLoading={isLoading}>Send for approval</Button>
      </form>
    </main>
  );
}
