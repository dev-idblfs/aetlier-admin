'use client';

import { useState } from 'react';
import { Button } from '@/components/ui';
import { TERM_GROUPS, groupTerms, makeTerm, isDuplicate } from '@/lib/trends/searchTerms';

/** Grouped search terms: add, edit, remove, switch on or off, and reset to the website list. */
export default function SearchTermsEditor({ terms, onChange, onReset, isResetting = false }) {
  const grouped = groupTerms(terms);
  const update = (id, patch) => onChange(terms.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const remove = (id) => onChange(terms.filter((t) => t.id !== id));
  const add = (group, text) => onChange([...terms, makeTerm(group, text)]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-default-500">
          The daily research searches terms that are switched on, lowest run order first. Under the daily cap,
          the top of the list always runs.
        </p>
        <Button size="sm" variant="outline" className="min-h-11 sm:min-h-8" isLoading={isResetting} onPress={onReset}>
          Reset to website list
        </Button>
      </div>

      {TERM_GROUPS.map((group) => (
        <section key={group.key} className="rounded-xl border border-default-200 p-3 space-y-3">
          <header>
            <h4 className="text-sm font-semibold text-default-900">{group.label}</h4>
            <p className="text-xs text-default-500">{group.hint}</p>
          </header>

          {grouped[group.key].length === 0 && (
            <p className="text-xs text-default-500">No terms yet.</p>
          )}

          <ul className="divide-y divide-default-200">
            {grouped[group.key].map((t) => (
              <TermRow
                key={t.id}
                term={t}
                onToggle={(enabled) => update(t.id, { enabled })}
                onEdit={(text) => update(t.id, { term: text })}
                onPriority={(priority) => update(t.id, { priority })}
                onRemove={() => remove(t.id)}
              />
            ))}
          </ul>

          <AddTerm
            onAdd={(text) => add(group.key, text)}
            isDuplicate={(text) => isDuplicate(terms, group.key, text)}
          />
        </section>
      ))}
    </div>
  );
}

function TermRow({ term, onToggle, onEdit, onPriority, onRemove }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 sm:py-2">
      <label className="flex items-center gap-2 text-xs text-default-600">
        <input
          type="checkbox"
          className="h-4 w-4 accent-primary-600"
          checked={term.enabled}
          onChange={(e) => onToggle(e.target.checked)}
          aria-label={`Search ${term.term}`}
        />
        On
      </label>
      <input
        className="min-w-0 flex-1 min-h-11 rounded-lg border border-default-200 px-3 py-2 text-sm sm:min-h-0 sm:px-2 sm:py-1"
        value={term.term}
        onChange={(e) => onEdit(e.target.value)}
        aria-label="Search term"
      />
      <label className="flex items-center gap-1 text-xs text-default-600">
        Run order
        <input
          type="number"
          min={1}
          max={999}
          className="w-16 min-h-11 rounded-lg border border-default-200 px-3 py-2 text-sm sm:min-h-0 sm:px-2 sm:py-1"
          value={term.priority ?? 100}
          onChange={(e) => onPriority(Number(e.target.value) || 100)}
          aria-label="Run order"
        />
      </label>
      <span className="text-xs text-default-500 truncate max-w-full sm:max-w-xs" title={term.source_label}>
        {term.source_label || 'No source'}
        {term.source_slug ? ` · ${term.source_slug}` : ''}
      </span>
      <button type="button" className="min-h-11 px-2 text-xs text-danger-700 underline sm:min-h-0 sm:px-0" onClick={onRemove}>
        Remove
      </button>
    </li>
  );
}

function AddTerm({ onAdd, isDuplicate: duplicate }) {
  const [text, setText] = useState('');
  const trimmed = text.trim();
  const clash = trimmed && duplicate(trimmed);

  // Not a <form>: this editor sits inside the settings <form>, and nested forms are invalid HTML.
  const submit = () => {
    if (!trimmed || clash) return;
    onAdd(trimmed);
    setText('');
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        className="min-w-0 flex-1 min-h-11 rounded-lg border border-default-200 px-3 py-2 text-sm sm:min-h-0 sm:px-2 sm:py-1"
        placeholder="Add a search term"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submit();
          }
        }}
        aria-label="New search term"
      />
      <Button size="sm" type="button" variant="outline" className="min-h-11 sm:min-h-8" isDisabled={!trimmed || Boolean(clash)} onPress={submit}>
        Add
      </Button>
      {clash && <span className="text-xs text-warning-800">Already in this group.</span>}
    </div>
  );
}
