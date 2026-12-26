'use client';

import { useRef, useState } from 'react';
import { CreateNewButton } from '@/features/quick-create/QuickCreate';
import { Button, Input, Select, SelectItem } from '@/lib/heroui';
import { Upload } from '@/lib/icons';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { useWorkspaceAction } from './shared';
import TemplatePreview from './TemplatePreview';

const MEDIA = { IMAGE: 'image', VIDEO: 'video', DOCUMENT: 'document' };
const component = (template, type) => (template?.components || []).find((c) => c.type === type) || {};
const placeholders = (text) => [...new Set([...(text || '').matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);

export const emptyMessage = () => ({ template_name: '', language: 'en', parameters: [] });

/** Describe what a template needs filled in, for validation before saving. */
export function messageProblems(message, template, linkBase) {
  if (!template) return ['Choose an approved template'];
  const problems = [];
  const body = placeholders(component(template, 'BODY').text);
  if ((message.parameters || []).length !== body.length || (message.parameters || []).some((p) => !String(p).trim())) {
    problems.push('Fill in every body value');
  }
  const header = component(template, 'HEADER');
  if (header.format === 'TEXT' && /\{\{1\}\}/.test(header.text || '') && !message.header_parameter) problems.push('Fill in the header value');
  if (MEDIA[header.format] && !message.header_media && !message.image_url) problems.push(`Add the header ${MEDIA[header.format]}`);
  const dynamic = (component(template, 'BUTTONS').buttons || []).find((b) => b.type === 'URL' && (b.url || '').includes('{{'));
  if (dynamic) {
    const prefix = dynamic.url.split('{{')[0];
    if (linkBase && prefix === linkBase ? !message.link_url : !message.button_url) problems.push('Fill in the button link');
  }
  if ((message.parameters || []).some((p) => p.includes('{tracked_link}')) && !message.link_url) problems.push('Enter where {tracked_link} should go');
  return problems;
}

function VariableChips({ variables, onInsert }) {
  return (
    <div className="flex flex-wrap gap-1" aria-label="Insert a personalised value">
      {variables.map((v) => (
        <button key={v.key} type="button" onClick={() => onInsert(v.example)} title={v.label}
          className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs sm:px-2 sm:py-0.5 text-gray-600 hover:border-emerald-400 hover:text-emerald-700">
          {v.example}
        </button>
      ))}
    </div>
  );
}

export default function MessageComposer({ value, onChange, templates = [], disabled = false }) {
  const message = value || emptyMessage();
  const settings = useGetWhatsAppWorkspaceQuery({ resource: 'settings' });
  const variables = useGetWhatsAppWorkspaceQuery({ resource: 'variables' });
  const [run, { isLoading: uploading }] = useWorkspaceAction();
  const [uploadError, setUploadError] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileRef = useRef(null);
  const linkBase = settings.data?.effective_link_base_url;
  const approved = templates.filter((t) => t.status === 'APPROVED');
  const template = approved.find((t) => t.name === message.template_name && t.language === message.language);
  const bodyNumbers = placeholders(component(template, 'BODY').text);
  const header = component(template, 'HEADER');
  const dynamic = (component(template, 'BUTTONS').buttons || []).find((b) => b.type === 'URL' && (b.url || '').includes('{{'));
  const tracked = dynamic && linkBase && dynamic.url.split('{{')[0] === linkBase;
  const set = (patch) => onChange({ ...message, ...patch });
  const setParam = (index, text) => {
    const parameters = [...(message.parameters || [])];
    parameters[index] = text;
    set({ parameters });
  };

  const pickTemplate = (key) => {
    const [name, language] = String(key).split('|');
    const next = approved.find((t) => t.name === name && t.language === language);
    const count = placeholders(component(next, 'BODY').text).length;
    onChange({ template_name: name, language, parameters: Array.from({ length: count }, (_, i) => (i === 0 ? '{first_name}' : '')) });
  };

  const upload = async (file) => {
    if (!file) return;
    setUploadError('');
    const form = new FormData();
    form.append('file', file);
    try {
      const result = await run({ resource: 'media', body: form }, null, { quiet: true });
      set({ header_media: { type: result.type, key: result.key, filename: result.filename }, image_url: null });
      setPreviewUrl(result.preview_url);
    } catch (error) {
      setUploadError(getApiErrorMessage(error, 'Upload failed'));
    }
  };

  const sample = Object.fromEntries((variables.data?.items || []).map((v) => [v.key, v.key.includes('link') ? 'https://aetlier.com/…' : v.label]));
  const render = (text) => String(text || '').replace(/\{([a-z_]+)\}/g, (m, key) => (key === 'first_name' ? 'Asha' : sample[key] || m));

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
      <div className="space-y-4">
        <Select label="Approved template" placeholder={approved.length ? 'Choose a template' : 'No approved templates yet'}
          value={template ? `${template.name}|${template.language}` : null} onChange={pickTemplate} isDisabled={disabled}>
          {approved.map((t) => <SelectItem key={`${t.name}|${t.language}`} textValue={`${t.name} (${t.language})`}>{t.name} ({t.language}) · {t.category?.toLowerCase()}</SelectItem>)}
        </Select>
        {!disabled && <CreateNewButton type="template" />}

        {header.format === 'TEXT' && /\{\{1\}\}/.test(header.text || '') && (
          <Input label="Header value" value={message.header_parameter || ''} onValueChange={(v) => set({ header_parameter: v })} isDisabled={disabled} />
        )}

        {MEDIA[header.format] && (
          <div className="space-y-2 rounded-xl border border-gray-200 p-3">
            <p className="text-sm font-medium text-gray-700">Header {MEDIA[header.format]}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input ref={fileRef} type="file" className="hidden" aria-label={`Upload header ${MEDIA[header.format]}`}
                accept={{ IMAGE: 'image/jpeg,image/png', VIDEO: 'video/mp4', DOCUMENT: 'application/pdf' }[header.format]}
                onChange={(e) => upload(e.target.files?.[0])} />
              <Button size="sm" variant="flat" className="min-h-11 sm:min-h-8" startContent={<Upload className="h-4 w-4" />} isLoading={uploading}
                onPress={() => fileRef.current?.click()} isDisabled={disabled}>Upload file</Button>
              {message.header_media?.key && <span className="text-xs text-gray-600">{message.header_media.filename || 'Uploaded'}</span>}
            </div>
            <Input label="…or a public HTTPS link" value={message.header_media?.url || message.image_url || ''} isDisabled={disabled}
              onValueChange={(v) => set({ header_media: v ? { type: MEDIA[header.format], url: v } : null, image_url: null })} />
            {uploadError && <p role="alert" className="text-sm text-danger-600">{uploadError}</p>}
          </div>
        )}

        {bodyNumbers.map((number, index) => (
          <div key={number} className="space-y-1">
            <Input label={`Body value {{${number}}}`} value={message.parameters?.[index] || ''} isDisabled={disabled}
              onValueChange={(v) => setParam(index, v)} />
            <VariableChips variables={variables.data?.items || []} onInsert={(token) => setParam(index, `${message.parameters?.[index] || ''}${token}`)} />
          </div>
        ))}

        {dynamic && (tracked ? (
          <Input label={`“${dynamic.text}” button goes to`} placeholder="https://www.aetlier.com/offers/…" value={message.link_url || ''}
            description="Clicks are counted through a tracked link." onValueChange={(v) => set({ link_url: v })} isDisabled={disabled} />
        ) : (
          <Input label={`“${dynamic.text}” button URL`} value={message.button_url || ''} description={`Must start with ${dynamic.url.split('{{')[0]}`}
            onValueChange={(v) => set({ button_url: v })} isDisabled={disabled} />
        ))}

        {(message.parameters || []).some((p) => p.includes('{tracked_link}')) && !tracked && (
          <Input label="{tracked_link} goes to" value={message.link_url || ''} onValueChange={(v) => set({ link_url: v })} isDisabled={disabled} />
        )}
      </div>

      <TemplatePreview
        header={header.format === 'TEXT' ? { format: 'TEXT', text: (header.text || '').replace('{{1}}', render(message.header_parameter) || '{{1}}') } : { format: header.format }}
        mediaUrl={(message.header_media?.key && previewUrl) || message.header_media?.url || message.image_url}
        body={(component(template, 'BODY').text || 'Choose a template to preview it.').replace(/\{\{(\d+)\}\}/g, (m, n) => render(message.parameters?.[Number(n) - 1]) || m)}
        footer={component(template, 'FOOTER').text}
        buttons={component(template, 'BUTTONS').buttons || []}
      />
    </div>
  );
}
