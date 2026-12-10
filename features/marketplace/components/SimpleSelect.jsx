'use client';

import { Select, SelectItem } from '@/lib/heroui';

/**
 * Single-value select over `{ value, label }` options (string values).
 * `onChange` receives the selected value, or '' when cleared.
 */
export default function SimpleSelect({
    label,
    value,
    onChange,
    options = [],
    placeholder,
    isRequired = false,
    isDisabled = false,
    className = '',
    'aria-label': ariaLabel,
}) {
    return (
        <Select
            label={label}
            aria-label={ariaLabel || label}
            placeholder={placeholder}
            isRequired={isRequired}
            isDisabled={isDisabled}
            className={className}
            selectedKeys={value ? [String(value)] : []}
            onSelectionChange={(keys) => onChange?.([...keys][0] ?? '')}
        >
            {options.map((option) => (
                <SelectItem key={String(option.value)} value={String(option.value)}>
                    {option.label}
                </SelectItem>
            ))}
        </Select>
    );
}
