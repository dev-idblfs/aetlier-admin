'use client';

import { useRef, useState } from 'react';
import { Button, Input, Select, SelectItem, Switch, Textarea } from '@/lib/heroui';
import { Plus, Trash2, Upload } from '@/lib/icons';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { firstIssue, whatsappTemplateSchema } from '@/lib/validation/whatsapp';
import { useWorkspaceAction } from './shared';
import TemplatePreview from './TemplatePreview';

const LANGUAGES = [['en', 'English'], ['en_US', 'English (US)'], ['en_GB', 'English (UK)'], ['hi', 'Hindi'], ['mr', 'Marathi'],
  ['gu', 'Gujarati'], ['ta', 'Tamil'], ['te', 'Telugu'], ['kn', 'Kannada'], ['bn', 'Bengali'], ['ml', 'Malayalam'], ['pa', 'Punjabi']];
const BUTTON_TYPES = [['QUICK_REPLY', 'Quick reply'], ['URL', 'Link'], ['PHONE_NUMBER', 'Call'], ['COPY_CODE', 'Copy code']];
const numbers = (text) => [...new Set([...(text || '').matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);

export const blankTemplate = () => ({
  name: '', language: 'en', category: 'MARKETING',
  header: { format: 'NONE', text: '', example: '', media_handle: '' },
  body: 'Hi {{1}}, ', body_examples: ['Asha'], footer: '', buttons: [],
});

/** Admin template view (Meta components) → builder state. Media samples must be re-uploaded on edit. */
export function templateToForm(view, linkBase) {
  const find = (type) => (view.components || []).find((c) => c.type === type) || {};
  const header = find('HEADER');
  const body = find('BODY');
  return {
    name: view.name, language: view.language, category: view.category === 'UTILITY' ? 'UTILITY' : 'MARKETING',
    header: { format: header.format || 'NONE', text: header.text || '', example: header.example?.header_text?.[0] || '', media_handle: '' },
    body: body.text || '', body_examples: body.example?.body_text?.[0] || numbers(body.text).map(() => ''),
    footer: find('FOOTER').text || '',
    buttons: (find('BUTTONS').buttons || []).map((b) => {
      const tracked = b.type === 'URL' && linkBase && (b.url || '').startsWith(linkBase);
      return { type: b.type, text: b.text, url: tracked ? '' : b.url || '', url_example: b.example?.[0] || '', track_clicks: Boolean(tracked),
        phone_number: b.phone_number || '', code_example: b.example?.[0] || '' };
    }),
  };
}

function clean(form) {
  const blank = (v) => (v ? v : null);
  return {
    ...form,
    header: { format: form.header.format, text: blank(form.header.text), example: blank(form.header.example), media_handle: blank(form.header.media_handle) },
    footer: blank(form.footer),
    buttons: form.buttons.map((b) => ({
      type: b.type, text: b.text, track_clicks: b.type === 'URL' && b.track_clicks,
      url: b.type === 'URL' ? blank(b.url) : null, url_example: b.type === 'URL' ? blank(b.url_example) : null,
      phone_number: b.type === 'PHONE_NUMBER' ? blank(b.phone_number) : null,
      code_example: b.type === 'COPY_CODE' ? blank(b.code_example) : null,
    })),
  };
}

export default function TemplateBuilder({ initial, existing, linkBase, onSubmit, submitting }) {
  const [form, setForm] = useState(initial || blankTemplate());
  const [error, setError] = useState('');
  const [run, { isLoading: uploading }] = useWorkspaceAction();
  const fileRef = useRef(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setHeader = (patch) => setForm((f) => ({ ...f, header: { ...f.header, ...patch } }));
  const setButton = (index, patch) => setForm((f) => ({ ...f, buttons: f.buttons.map((b, i) => (i === index ? { ...b, ...patch } : b)) }));
  const bodyNumbers = numbers(form.body);

  const setBody = (body) => {
    const count = numbers(body).length;
    setForm((f) => ({ ...f, body, body_examples: Array.from({ length: count }, (_, i) => f.body_examples[i] || '') }));
  };
  const addVariable = () => setBody(`${form.body}{{${bodyNumbers.length + 1}}}`);

  const uploadSample = async (file) => {
    if (!file) return;
    const data = new FormData();
    data.append('file', file);
    try {
      const result = await run({ resource: 'templates/media', body: data }, 'Sample uploaded');
      setHeader({ media_handle: result.header_handle, sample_name: file.name });
    } catch { /* toast shown */ }
  };

  const submit = async () => {
    const payload = clean(form);
    const problem = firstIssue(whatsappTemplateSchema.safeParse(payload));
    if (problem) return setError(problem);
    setError('');
    try { await onSubmit(payload); } catch (e) { setError(getApiErrorMessage(e, 'Meta did not accept this template')); }
  };

  const previewBody = form.body.replace(/\{\{(\d+)\}\}/g, (m, n) => form.body_examples[Number(n) - 1] || m);
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-5">
        {error && <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900">Basics</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Name" value={form.name} onValueChange={(v) => set({ name: v.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
              isDisabled={existing} description="Lowercase, numbers and _" />
            <Select label="Language" value={form.language} onChange={(v) => set({ language: v })} isDisabled={existing}>
              {LANGUAGES.map(([code, name]) => <SelectItem key={code}>{name}</SelectItem>)}
            </Select>
            <Select label="Category" value={form.category} onChange={(v) => set({ category: v })} isDisabled={existing}>
              <SelectItem key="MARKETING">Marketing</SelectItem><SelectItem key="UTILITY">Utility</SelectItem>
            </Select>
          </div>
          <p className="text-xs text-gray-500">Marketing: offers, follow-ups and campaigns. Utility: updates about something the customer started, such as a booking. Meta decides the final category.</p>
        </section>

        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900">Header <span className="font-normal text-gray-500">(optional)</span></h2>
          <Select label="Header type" value={form.header.format} onChange={(v) => setHeader({ format: v, media_handle: '' })}>
            {[['NONE', 'None'], ['TEXT', 'Text'], ['IMAGE', 'Image'], ['VIDEO', 'Video'], ['DOCUMENT', 'Document (PDF)']].map(([k, v]) => <SelectItem key={k}>{v}</SelectItem>)}
          </Select>
          {form.header.format === 'TEXT' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Header text" value={form.header.text} onValueChange={(v) => setHeader({ text: v })} description="Up to 60 characters; may use {{1}}" />
              {/\{\{1\}\}/.test(form.header.text) && <Input label="Sample for {{1}}" value={form.header.example} onValueChange={(v) => setHeader({ example: v })} />}
            </div>
          )}
          {['IMAGE', 'VIDEO', 'DOCUMENT'].includes(form.header.format) && (
            <div className="flex flex-wrap items-center gap-3">
              <input ref={fileRef} type="file" className="hidden" aria-label="Upload a sample file"
                accept={{ IMAGE: 'image/jpeg,image/png', VIDEO: 'video/mp4', DOCUMENT: 'application/pdf' }[form.header.format]}
                onChange={(e) => uploadSample(e.target.files?.[0])} />
              <Button variant="flat" className="min-h-11" startContent={<Upload className="h-4 w-4" />} isLoading={uploading} onPress={() => fileRef.current?.click()}>
                Upload sample for review
              </Button>
              <span className="text-sm text-gray-600">{form.header.media_handle ? `Uploaded${form.header.sample_name ? `: ${form.header.sample_name}` : ''}` : 'Meta reviews this sample; each send can use a different file.'}</span>
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-gray-900">Message</h2>
            <Button size="sm" variant="flat" className="min-h-11 sm:min-h-8" startContent={<Plus className="h-4 w-4" />} onPress={addVariable}>Add variable</Button>
          </div>
          <Textarea label="Body" minRows={5} value={form.body} onValueChange={setBody}
            description="Use {{1}}, {{2}}… for values filled in per contact (name, link, date). Up to 1024 characters." />
          {bodyNumbers.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {bodyNumbers.map((n, i) => (
                <Input key={n} label={`Sample for {{${n}}}`} value={form.body_examples[i] || ''}
                  onValueChange={(v) => set({ body_examples: form.body_examples.map((e, j) => (j === i ? v : e)) })} />
              ))}
            </div>
          )}
          <Input label="Footer (optional)" value={form.footer} onValueChange={(v) => set({ footer: v })} description="Up to 60 characters, e.g. Reply STOP to opt out" />
        </section>

        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-gray-900">Buttons <span className="font-normal text-gray-500">(up to 10)</span></h2>
            <Button size="sm" variant="flat" className="min-h-11 sm:min-h-8" startContent={<Plus className="h-4 w-4" />} isDisabled={form.buttons.length >= 10}
              onPress={() => set({ buttons: [...form.buttons, { type: 'QUICK_REPLY', text: '', url: '', url_example: '', track_clicks: false, phone_number: '', code_example: '' }] })}>
              Add button
            </Button>
          </div>
          {form.buttons.length === 0 && <p className="text-sm text-gray-500">Quick-reply buttons tell you exactly which campaign a reply came from. Tracked link buttons count clicks.</p>}
          {form.buttons.map((button, index) => (
            <div key={index} className="space-y-3 rounded-xl border border-gray-200 p-3">
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
                <Select label="Type" value={button.type} onChange={(v) => setButton(index, { type: v })}>
                  {BUTTON_TYPES.map(([k, v]) => <SelectItem key={k}>{v}</SelectItem>)}
                </Select>
                <Input label="Button text" value={button.text} onValueChange={(v) => setButton(index, { text: v })} />
                <Button isIconOnly variant="light" color="danger" className="min-h-11 min-w-11 justify-self-end" aria-label="Remove button"
                  onPress={() => set({ buttons: form.buttons.filter((_, i) => i !== index) })}><Trash2 className="h-4 w-4" /></Button>
              </div>
              {button.type === 'URL' && (
                <>
                  <Switch isSelected={button.track_clicks} onValueChange={(v) => setButton(index, { track_clicks: v })}>
                    Track clicks{linkBase ? '' : ' (set a link base in Connection → Settings first)'}
                  </Switch>
                  <Input label={button.track_clicks ? 'Example destination' : 'URL'} value={button.url}
                    description={button.track_clicks ? `Sent as ${linkBase || '<link base>'}{{1}}; each campaign chooses where it goes.` : 'End with {{1}} for a per-send suffix'}
                    onValueChange={(v) => setButton(index, { url: v })} />
                  {!button.track_clicks && (button.url || '').includes('{{') && (
                    <Input label="Full example URL" value={button.url_example} onValueChange={(v) => setButton(index, { url_example: v })} />
                  )}
                </>
              )}
              {button.type === 'PHONE_NUMBER' && <Input label="Phone number" placeholder="+919876543210" value={button.phone_number} onValueChange={(v) => setButton(index, { phone_number: v })} />}
              {button.type === 'COPY_CODE' && <Input label="Sample code" value={button.code_example} onValueChange={(v) => setButton(index, { code_example: v })} />}
            </div>
          ))}
        </section>

        <div className="flex justify-end">
          <Button color="primary" className="min-h-11 w-full sm:w-auto" onPress={submit} isLoading={submitting}>{existing ? 'Resubmit to Meta' : 'Submit to Meta for review'}</Button>
        </div>
      </div>
      <div className="lg:sticky lg:top-20 lg:self-start">
        <TemplatePreview header={{ format: form.header.format, text: form.header.text.replace('{{1}}', form.header.example || '{{1}}') }}
          body={previewBody} footer={form.footer} buttons={form.buttons} />
      </div>
    </div>
  );
}
