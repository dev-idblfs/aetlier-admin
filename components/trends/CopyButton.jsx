'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';
import { Check, Copy } from '@/lib/icons';

/** Copies text to the clipboard and confirms with a short "Copied" label. */
export default function CopyButton({ text, label = 'Copy', disabled = false }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="ghost"
      className="border border-default-200 bg-content1 text-default-700 hover:bg-default-100"
      isDisabled={disabled || !text}
      onPress={copy}
      aria-label={copied ? `${label} copied` : label}
      leftIcon={copied ? <Check className="w-4 h-4 text-success-600" /> : <Copy className="w-4 h-4" />}
    >
      {copied ? 'Copied' : label}
    </Button>
  );
}
