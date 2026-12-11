'use client';

import { Copy, ExternalLink, FileText, Image as ImageIcon, MessageSquare, Phone, Video } from '@/lib/icons';

const MEDIA_ICONS = { IMAGE: ImageIcon, VIDEO: Video, DOCUMENT: FileText };
const BUTTON_ICONS = { URL: ExternalLink, PHONE_NUMBER: Phone, COPY_CODE: Copy, QUICK_REPLY: MessageSquare };

/** WhatsApp-style bubble preview of a template (pure; driven by props). */
export default function TemplatePreview({ header = {}, mediaUrl, body, footer, buttons = [] }) {
  const MediaIcon = MEDIA_ICONS[header.format];
  return (
    <figure className="self-start rounded-2xl bg-[#e5ddd5] p-3" aria-label="Message preview">
      <figcaption className="mb-2 text-xs font-medium text-gray-600">Preview</figcaption>
      <div className="max-w-xs overflow-hidden rounded-lg rounded-tl-none bg-white shadow-sm">
        {MediaIcon && (mediaUrl && header.format === 'IMAGE'
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={mediaUrl} alt="Header" className="h-36 w-full object-cover" />
          : <div className="flex h-28 items-center justify-center bg-gray-100 text-gray-400"><MediaIcon className="h-8 w-8" aria-hidden="true" /></div>)}
        <div className="space-y-1 px-3 py-2">
          {header.format === 'TEXT' && header.text && <p className="font-semibold text-gray-900">{header.text}</p>}
          <p className="whitespace-pre-wrap break-words text-sm text-gray-900">{body}</p>
          {footer && <p className="text-xs text-gray-500">{footer}</p>}
          <p className="text-right text-[10px] text-gray-400">12:00</p>
        </div>
        {buttons.length > 0 && (
          <div className="divide-y divide-gray-100 border-t border-gray-100">
            {buttons.map((button, index) => {
              const Icon = BUTTON_ICONS[button.type] || MessageSquare;
              return (
                <p key={`${button.text}-${index}`} className="flex items-center justify-center gap-2 py-2 text-sm font-medium text-sky-600">
                  <Icon className="h-4 w-4" aria-hidden="true" />{button.text || 'Button'}
                </p>
              );
            })}
          </div>
        )}
      </div>
    </figure>
  );
}
