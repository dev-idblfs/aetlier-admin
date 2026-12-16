'use client';

import { useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Spinner } from '@/lib/heroui';
import { ChevronDown, ImageIcon, Trash2, Upload } from '@/lib/icons';
import { cn } from '@/utils/cn';

const DEFAULT_MAX_IMAGES = 20;
const DEFAULT_MAX_MB = 5;
const ACCEPT = 'image/png,image/jpeg,image/webp';

/**
 * Multi-image uploader for a list of image URLs (e.g. a service gallery).
 *
 * Files are uploaded as soon as they are picked, so the form only ever stores
 * URLs returned by the server. The first image is the cover. Order is changed
 * with the move buttons. Uploads run in parallel, each tile shows its own state.
 *
 * @param {string[]} value - current image URLs
 * @param {(urls: string[]) => void} onChange
 * @param {(file: File) => Promise<string>} onUpload - uploads one file, resolves to its URL
 */
export default function FormImageGallery({
    value = [],
    onChange,
    onUpload,
    label = 'Gallery',
    description,
    maxImages = DEFAULT_MAX_IMAGES,
    maxSizeMb = DEFAULT_MAX_MB,
    disabled = false,
    className = '',
}) {
    const inputRef = useRef(null);
    const [pending, setPending] = useState([]); // { id, name, previewUrl }
    const urls = Array.isArray(value) ? value : [];
    const isBusy = pending.length > 0;
    const remaining = maxImages - urls.length - pending.length;

    const move = (index, delta) => {
        const target = index + delta;
        if (target < 0 || target >= urls.length) return;
        const next = [...urls];
        [next[index], next[target]] = [next[target], next[index]];
        onChange(next);
    };

    const remove = (index) => onChange(urls.filter((_, i) => i !== index));

    const handleFiles = async (event) => {
        const picked = Array.from(event.target.files || []);
        event.target.value = '';
        if (picked.length === 0) return;

        const maxBytes = maxSizeMb * 1024 * 1024;
        const tooBig = picked.filter((f) => f.size > maxBytes);
        if (tooBig.length) toast.error(`${tooBig.length} file(s) over ${maxSizeMb}MB were skipped`);
        const valid = picked.filter((f) => f.size <= maxBytes);

        const allowed = valid.slice(0, Math.max(remaining, 0));
        if (allowed.length < valid.length) {
            toast.error(`You can add up to ${maxImages} images`);
        }
        if (allowed.length === 0) return;

        const tickets = allowed.map((file, i) => ({
            id: `${Date.now()}-${i}-${file.name}`,
            name: file.name,
            previewUrl: URL.createObjectURL(file),
            file,
        }));
        setPending((prev) => [...prev, ...tickets.map(({ file, ...t }) => t)]);

        const results = await Promise.allSettled(tickets.map((t) => onUpload(t.file)));
        const uploaded = [];
        results.forEach((result, i) => {
            if (result.status === 'fulfilled' && result.value) {
                uploaded.push(result.value);
            } else {
                toast.error(`Could not upload ${tickets[i].name}`);
            }
        });
        tickets.forEach((t) => URL.revokeObjectURL(t.previewUrl));
        setPending((prev) => prev.filter((p) => !tickets.some((t) => t.id === p.id)));
        if (uploaded.length) onChange([...urls, ...uploaded]);
    };

    return (
        <div className={cn('space-y-2', className)}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                    <p className="text-sm font-medium text-gray-900">{label}</p>
                    {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
                </div>
                <span className="text-xs text-gray-400">
                    {urls.length}/{maxImages}
                </span>
            </div>

            <input
                ref={inputRef}
                type="file"
                accept={ACCEPT}
                multiple
                className="hidden"
                disabled={disabled || isBusy || remaining <= 0}
                onChange={handleFiles}
            />

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {urls.map((url, index) => (
                    <div
                        key={url}
                        className="group relative aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50"
                    >
                        <img src={url} alt={`Gallery image ${index + 1}`} className="absolute inset-0 w-full h-full object-cover" />
                        {index === 0 && (
                            <span className="absolute top-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                                Cover
                            </span>
                        )}
                        {!disabled && (
                            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/50 px-1 py-0.5">
                                <Button
                                    isIconOnly
                                    size="sm"
                                    variant="light"
                                    className="text-white min-w-8 w-8 h-8"
                                    aria-label={`Move image ${index + 1} earlier`}
                                    isDisabled={index === 0}
                                    onPress={() => move(index, -1)}
                                >
                                    <ChevronDown className="w-4 h-4 rotate-180" />
                                </Button>
                                <Button
                                    isIconOnly
                                    size="sm"
                                    variant="light"
                                    color="danger"
                                    className="min-w-8 w-8 h-8"
                                    aria-label={`Remove image ${index + 1}`}
                                    onPress={() => remove(index)}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                                <Button
                                    isIconOnly
                                    size="sm"
                                    variant="light"
                                    className="text-white min-w-8 w-8 h-8"
                                    aria-label={`Move image ${index + 1} later`}
                                    isDisabled={index === urls.length - 1}
                                    onPress={() => move(index, 1)}
                                >
                                    <ChevronDown className="w-4 h-4" />
                                </Button>
                            </div>
                        )}
                    </div>
                ))}

                {pending.map((item) => (
                    <div
                        key={item.id}
                        className="relative aspect-square rounded-lg overflow-hidden border border-dashed border-gray-300 bg-gray-50"
                    >
                        <img src={item.previewUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-50" />
                        <div className="absolute inset-0 flex items-center justify-center">
                            <Spinner size="sm" />
                        </div>
                    </div>
                ))}

                {!disabled && remaining > 0 && (
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={isBusy}
                        className="aspect-square rounded-lg border border-dashed border-gray-300 bg-gray-50 hover:bg-gray-100 transition-colors flex flex-col items-center justify-center gap-1 text-gray-500 disabled:opacity-60"
                    >
                        {urls.length === 0 && pending.length === 0 ? (
                            <ImageIcon className="w-5 h-5" />
                        ) : (
                            <Upload className="w-4 h-4" />
                        )}
                        <span className="text-xs">Add images</span>
                    </button>
                )}
            </div>

            {urls.length === 0 && pending.length === 0 && (
                <p className="text-xs text-gray-400">
                    PNG, JPEG or WebP · up to {maxSizeMb}MB each · the first image is the cover.
                </p>
            )}
        </div>
    );
}
