'use client';

import { useEffect } from 'react';

const FIELD = 'input, textarea, select, [contenteditable="true"]';

/**
 * Tracks the on-screen keyboard via visualViewport and exposes it as CSS vars:
 *   --kb-inset : px the keyboard covers at the bottom (0 when closed)
 *   --vvh      : visible viewport height
 * and sets `data-kb-open` on <html>. A focused field is scrolled into view once
 * the keyboard has settled. Mount once (AdminLayout).
 */
export default function useKeyboardInset() {
    useEffect(() => {
        const vv = window.visualViewport;
        const root = document.documentElement;
        let timer;

        const update = () => {
            const inset = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
            const open = inset > 120;
            root.style.setProperty('--kb-inset', open ? `${inset}px` : '0px');
            root.style.setProperty('--vvh', `${Math.round(vv ? vv.height : window.innerHeight)}px`);
            if (open) root.setAttribute('data-kb-open', '');
            else root.removeAttribute('data-kb-open');
        };

        const reveal = () => {
            const el = document.activeElement;
            if (!el || !el.matches?.(FIELD)) return;
            el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        };

        const onFocusIn = (e) => {
            if (!e.target.matches?.(FIELD)) return;
            clearTimeout(timer);
            timer = setTimeout(reveal, 320);
        };

        update();
        vv?.addEventListener('resize', update);
        vv?.addEventListener('scroll', update);
        document.addEventListener('focusin', onFocusIn);
        return () => {
            clearTimeout(timer);
            vv?.removeEventListener('resize', update);
            vv?.removeEventListener('scroll', update);
            document.removeEventListener('focusin', onFocusIn);
            root.removeAttribute('data-kb-open');
        };
    }, []);
}
