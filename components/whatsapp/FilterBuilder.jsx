'use client';

import { Button, Input, Select, SelectItem } from '@/lib/heroui';
import { Plus, Trash2 } from '@/lib/icons';

const OPERATOR_LABELS = {
  eq: 'is', in: 'is any of', nin: 'is none of', between: 'between', within_days: 'in the last … days',
  not_within_days: 'not in the last … days', contains: 'contains', gte: 'at least', lte: 'at most', is: 'did', is_not: 'did not',
};
const MAX_DEPTH = 3;

export const emptyGroup = () => ({ op: 'and', rules: [] });

/** A rule with a sensible default value for its field/operator. */
function defaultValue(field, operator) {
  if (!field) return null;
  if (operator === 'within_days' || operator === 'not_within_days' || field.value_type === 'days') return 30;
  if (field.value_type === 'boolean') return true;
  if (field.value_type === 'number_range') return { min: '', max: '' };
  if (field.value_type === 'date_range') return { from: '', to: '' };
  if (field.value_type === 'engagement') return { within_days: 30 };
  if (operator === 'in' || operator === 'nin' || field.value_type.endsWith('_list')) return [];
  if (field.value_type === 'enum' && field.options?.length) return field.options[0].value;
  return '';
}

function ValueEditor({ field, rule, onChange }) {
  const { operator, value } = rule;
  const options = field.options || [];
  if (operator === 'within_days' || operator === 'not_within_days' || field.value_type === 'days') {
    return <Input aria-label="Days" type="number" min={1} value={String(value ?? '')} onValueChange={(v) => onChange(Number(v) || '')} endContent={<span className="text-xs text-gray-500">days</span>} />;
  }
  if (field.value_type === 'boolean') {
    return <Select aria-label="Value" value={value ? 'true' : 'false'} onChange={(v) => onChange(v === 'true')}>
      <SelectItem key="true">Yes</SelectItem><SelectItem key="false">No</SelectItem>
    </Select>;
  }
  if (field.value_type === 'number_range') {
    return <div className="grid grid-cols-2 gap-2">
      <Input aria-label="Minimum" placeholder="Min" type="number" value={String(value?.min ?? '')} onValueChange={(v) => onChange({ ...value, min: v === '' ? null : Number(v) })} />
      <Input aria-label="Maximum" placeholder="Max" type="number" value={String(value?.max ?? '')} onValueChange={(v) => onChange({ ...value, max: v === '' ? null : Number(v) })} />
    </div>;
  }
  if (field.value_type === 'date_range') {
    return <div className="grid grid-cols-2 gap-2">
      <Input aria-label="From" type="date" value={value?.from || ''} onValueChange={(v) => onChange({ ...value, from: v })} />
      <Input aria-label="To" type="date" value={value?.to || ''} onValueChange={(v) => onChange({ ...value, to: v })} />
    </div>;
  }
  if (field.value_type === 'engagement') {
    return <div className="grid gap-2 sm:grid-cols-3">
      <Select aria-label="Campaign" placeholder="Any campaign" value={value?.campaign_id || null} onChange={(v) => onChange({ ...value, campaign_id: v || null })}>
        {(field.campaigns || []).map((c) => <SelectItem key={c.value}>{c.label}</SelectItem>)}
      </Select>
      <Select aria-label="Automation" placeholder="Any automation" value={value?.workflow_id || null} onChange={(v) => onChange({ ...value, workflow_id: v || null })}>
        {(field.workflows || []).map((w) => <SelectItem key={w.value}>{w.label}</SelectItem>)}
      </Select>
      <Input aria-label="Within days" type="number" placeholder="Any time" value={String(value?.within_days ?? '')}
        onValueChange={(v) => onChange({ ...value, within_days: v ? Number(v) : null })} endContent={<span className="text-xs text-gray-500">days</span>} />
    </div>;
  }
  if (options.length && (operator === 'in' || operator === 'nin' || field.value_type.endsWith('_list'))) {
    return <Select aria-label="Values" selectionMode="multiple" placeholder="Choose…" selectedKeys={new Set((value || []).map(String))}
      onSelectionChange={(keys) => onChange([...keys])}>
      {options.map((o) => <SelectItem key={o.value}>{o.label}</SelectItem>)}
    </Select>;
  }
  if (options.length) {
    return <Select aria-label="Value" value={value ?? null} onChange={onChange}>{options.map((o) => <SelectItem key={o.value}>{o.label}</SelectItem>)}</Select>;
  }
  if (field.value_type === 'text_list') {
    return <Input aria-label="Values" placeholder="Comma separated" value={(value || []).join(', ')}
      onValueChange={(v) => onChange(v.split(',').map((x) => x.trim()).filter(Boolean))} />;
  }
  return <Input aria-label="Value" type={field.value_type === 'number' ? 'number' : 'text'} value={String(value ?? '')}
    onValueChange={(v) => onChange(field.value_type === 'number' ? Number(v) : v)} />;
}

function RuleRow({ rule, fields, onChange, onRemove }) {
  const field = fields.find((f) => f.key === rule.field);
  const groups = [...new Set(fields.map((f) => f.group))];
  const pickField = (key) => {
    const next = fields.find((f) => f.key === key);
    const operator = next.operators[0];
    onChange({ field: key, operator, value: defaultValue(next, operator) });
  };
  return (
    <div className="grid gap-2 rounded-xl border border-gray-200 bg-white p-3 md:grid-cols-[14rem_9rem_1fr_auto] md:items-start">
      <Select aria-label="Field" value={rule.field} onChange={pickField}>
        {groups.flatMap((group) => fields.filter((f) => f.group === group).map((f) => <SelectItem key={f.key} textValue={f.label}>{group} · {f.label}</SelectItem>))}
      </Select>
      {field && <Select aria-label="Condition" value={rule.operator} onChange={(operator) => onChange({ ...rule, operator, value: defaultValue(field, operator) })}>
        {field.operators.map((op) => <SelectItem key={op}>{OPERATOR_LABELS[op] || op}</SelectItem>)}
      </Select>}
      {field && <ValueEditor field={field} rule={rule} onChange={(value) => onChange({ ...rule, value })} />}
      <Button isIconOnly variant="light" color="danger" className="min-h-11 min-w-11 justify-self-end" aria-label="Remove condition" onPress={onRemove}><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
}

/** Controlled AND/OR filter tree editor driven by the backend field catalog. */
export default function FilterBuilder({ value, onChange, fields = [], depth = 0 }) {
  const group = value || emptyGroup();
  const setRule = (index, rule) => onChange({ ...group, rules: group.rules.map((r, i) => (i === index ? rule : r)) });
  const remove = (index) => onChange({ ...group, rules: group.rules.filter((_, i) => i !== index) });
  const addRule = () => {
    const field = fields[0];
    if (!field) return;
    onChange({ ...group, rules: [...group.rules, { field: field.key, operator: field.operators[0], value: defaultValue(field, field.operators[0]) }] });
  };
  return (
    <div className={`space-y-2 ${depth ? 'rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-3' : ''}`}>
      <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
        <span>Match</span>
        <Select aria-label="Match all or any" className="w-28" value={group.op} onChange={(op) => onChange({ ...group, op })}>
          <SelectItem key="and">all</SelectItem><SelectItem key="or">any</SelectItem>
        </Select>
        <span>of these conditions</span>
      </div>
      {group.rules.map((rule, index) => ('rules' in rule
        ? <div key={index} className="flex items-start gap-2">
          <div className="min-w-0 flex-1"><FilterBuilder value={rule} fields={fields} depth={depth + 1} onChange={(next) => setRule(index, next)} /></div>
          <Button isIconOnly variant="light" color="danger" className="min-h-11 min-w-11 shrink-0" aria-label="Remove group" onPress={() => remove(index)}><Trash2 className="h-4 w-4" /></Button>
        </div>
        : <RuleRow key={index} rule={rule} fields={fields} onChange={(next) => setRule(index, next)} onRemove={() => remove(index)} />))}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="flat" className="min-h-11 sm:min-h-8" startContent={<Plus className="h-4 w-4" />} onPress={addRule}>Add condition</Button>
        {depth < MAX_DEPTH && <Button size="sm" variant="light" className="min-h-11 sm:min-h-8" onPress={() => onChange({ ...group, rules: [...group.rules, emptyGroup()] })}>Add group</Button>}
      </div>
    </div>
  );
}
