/**
 * HeroUI v3 compatibility layer for existing v2 call sites.
 * Maps color/variant, compound structure, and removed hooks so screens
 * keep working while later phases restyle onto native v3 primitives.
 */
'use client';

import { Children, createContext, isValidElement, useContext, useState } from 'react';
import {
  Avatar as HeroAvatar,
  Button as HeroButton,
  Card as HeroCard,
  Checkbox as HeroCheckbox,
  CheckboxGroup,
  Chip as HeroChip,
  ComboBox as HeroComboBox,
  Description,
  Drawer,
  Dropdown as HeroDropdown,
  FieldError,
  Input as HeroInput,
  InputGroup,
  Label,
  ListBox,
  Modal as HeroModal,
  Pagination as HeroPagination,
  ProgressBar,
  ProgressCircle,
  Radio as HeroRadio,
  RadioGroup as HeroRadioGroup,
  Select as HeroSelect,
  Separator,
  Switch as HeroSwitch,
  Tabs as HeroTabs,
  TextArea as HeroTextArea,
  TextField,
  Tooltip as HeroTooltip,
  useOverlayState,
} from '@heroui/react';
import { parseDate } from '@internationalized/date';
import { cn } from '@/utils/cn';

export {
  CheckboxGroup,
  Description,
  Drawer,
  FieldError,
  InputGroup,
  Label,
  ListBox,
  TextField,
  useOverlayState,
};

export function HeroUIProvider({ children }) {
  return children;
}

export function useDisclosure(props = {}) {
  const state = useOverlayState(props);
  return {
    isOpen: state.isOpen,
    onOpen: state.open,
    onClose: state.close,
    onToggle: state.toggle,
    onOpenChange: state.setOpen,
  };
}

const V3_BUTTON_VARIANTS = new Set([
  'primary',
  'secondary',
  'tertiary',
  'outline',
  'ghost',
  'danger',
  'danger-soft',
]);

function mapButtonVariant(color, variant) {
  if (V3_BUTTON_VARIANTS.has(variant) && !color) return variant;
  if (variant === 'light' || variant === 'flat') {
    return color === 'danger' ? 'danger-soft' : 'tertiary';
  }
  if (variant === 'bordered' || variant === 'faded' || variant === 'outline') {
    return color === 'danger' ? 'danger-soft' : 'outline';
  }
  if (variant === 'ghost') return 'ghost';
  if (color === 'danger' || variant === 'danger') return 'danger';
  if (color === 'secondary' || variant === 'secondary') return 'secondary';
  if (color === 'default' && (variant === 'solid' || !variant)) return 'secondary';
  return 'primary';
}

function SpinnerGlyph({ size = 'sm', className, color }) {
  const mapped = color === 'primary' || color === 'current' ? 'accent' : color;
  return (
    <ProgressCircle
      isIndeterminate
      aria-label="Loading"
      size={size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm'}
      color={mapped === 'accent' || mapped === 'success' || mapped === 'warning' || mapped === 'danger' ? mapped : 'accent'}
      className={className}
    >
      <ProgressCircle.Track>
        <ProgressCircle.TrackCircle />
        <ProgressCircle.FillCircle />
      </ProgressCircle.Track>
    </ProgressCircle>
  );
}

export function Spinner({ size, color, className, label = 'Loading' }) {
  return <SpinnerGlyph size={size} color={color} className={className} aria-label={label} />;
}

export function Button({
  color,
  variant,
  isLoading,
  isPending,
  startContent,
  endContent,
  children,
  className,
  href,
  fullWidth,
  classNames,
  disableRipple,
  disableAnimation,
  radius,
  spinner,
  spinnerPlacement,
  as: _as,
  ...rest
}) {
  const pending = Boolean(isPending || isLoading);
  const v3variant = mapButtonVariant(color, variant);
  return (
    <HeroButton
      variant={v3variant}
      isPending={pending}
      href={href}
      // Touch target: every button is at least 44px tall on phones (incl. size="sm");
      // icon-only buttons are 44px wide too. Desktop keeps the compact size.
      className={cn('max-sm:min-h-11', rest.isIconOnly && 'max-sm:min-w-11', fullWidth && 'w-full', classNames?.base, className)}
      {...rest}
    >
      {(renderProps) => (
        <>
          {(pending || renderProps?.isPending) && (
            <SpinnerGlyph size="sm" className="size-4" />
          )}
          {startContent}
          {typeof children === 'function' ? children(renderProps) : children}
          {endContent}
        </>
      )}
    </HeroButton>
  );
}
Button.displayName = 'Button';

function flattenButtonTrigger(node) {
  if (!isValidElement(node)) {
    return { content: node, triggerProps: {} };
  }
  const type = node.type;
  const isNative = type === 'button';
  const isCompatButton = type === Button || type?.displayName === 'Button';
  if (!isNative && !isCompatButton) {
    return { content: node, triggerProps: {} };
  }
  const { children, className, isDisabled, disabled, 'aria-label': ariaLabel } = node.props;
  return {
    content: children,
    triggerProps: {
      className,
      isDisabled: Boolean(isDisabled || disabled),
      'aria-label': ariaLabel,
    },
  };
}

function mapChipColor(color) {
  if (color === 'primary') return 'accent';
  if (color === 'secondary') return 'default';
  return color || 'default';
}

function mapChipVariant(variant) {
  if (variant === 'solid' || variant === 'shadow') return 'primary';
  if (variant === 'bordered' || variant === 'faded') return 'secondary';
  if (variant === 'light') return 'soft';
  if (variant === 'flat') return 'tertiary';
  if (variant === 'primary' || variant === 'secondary' || variant === 'tertiary' || variant === 'soft') {
    return variant;
  }
  return 'soft';
}

export function Chip({
  color,
  variant,
  startContent,
  endContent,
  children,
  className,
  classNames,
  onClose,
  avatar,
  radius,
  isDisabled,
  ...rest
}) {
  return (
    <HeroChip
      color={mapChipColor(color)}
      variant={mapChipVariant(variant)}
      className={cn(classNames?.base, className)}
      {...rest}
    >
      {avatar}
      {startContent}
      {children}
      {endContent}
    </HeroChip>
  );
}

export function Card(props) {
  return <HeroCard {...props} />;
}
export function CardHeader(props) {
  return <HeroCard.Header {...props} />;
}
export function CardBody(props) {
  return <HeroCard.Content {...props} />;
}
export function CardFooter(props) {
  return <HeroCard.Footer {...props} />;
}

export function Divider({ className, orientation = 'horizontal', ...rest }) {
  return <Separator orientation={orientation} className={className} {...rest} />;
}

/**
 * Dialog width per v2 size. HeroUI v3 only ships xs–lg, and its container is
 * `sm:w-fit`, which shrink-wraps the dialog on tablets; we widen the container
 * and cap the dialog ourselves so sizes behave the same on phone, iPad and desktop.
 * `sheet` = phone bottom sheet (auto height, rounded top, safe-area aware).
 */
const MODAL_DIALOG_WIDTH = {
  xs: 'max-w-xs',
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
  '5xl': 'max-w-5xl',
};

const ModalSlotsContext = createContext({ classNames: {}, size: 'md', hideCloseButton: false });

export function Modal({
  isOpen,
  onOpenChange,
  onClose,
  size = 'md',
  placement = 'center',
  backdrop = 'opaque',
  children,
  className,
  classNames,
  hideCloseButton = false,
  isDismissable = true,
  scrollBehavior,
  motionProps: _motion,
  ...rest
}) {
  const handleOpenChange = (open) => {
    onOpenChange?.(open);
    if (!open) onClose?.();
  };
  const isSheet = size === 'sheet';
  const isFull = size === 'full';
  const slots = { classNames: { ...classNames, base: cn(classNames?.base, className) }, size, hideCloseButton };
  return (
    <HeroModal>
      <HeroModal.Backdrop
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        isDismissable={isDismissable}
        variant={backdrop === 'blur' ? 'blur' : backdrop === 'transparent' ? 'transparent' : 'opaque'}
        className={classNames?.backdrop}
        {...rest}
      >
        <HeroModal.Container
          size={isFull ? 'full' : 'md'}
          placement={isSheet || placement === 'bottom' ? 'bottom' : placement === 'top' ? 'top' : 'center'}
          scroll={scrollBehavior === 'outside' ? 'outside' : 'inside'}
          className={cn(
            !isFull && 'sm:w-full',
            isSheet ? 'p-0 pt-6 sm:p-0 sm:pt-6' : !isFull && 'sm:px-6 sm:py-6 lg:p-10',
          )}
        >
          <ModalSlotsContext.Provider value={slots}>{children}</ModalSlotsContext.Provider>
        </HeroModal.Container>
      </HeroModal.Backdrop>
    </HeroModal>
  );
}

export function ModalContent({ children }) {
  const { classNames, size, hideCloseButton } = useContext(ModalSlotsContext);
  const isSheet = size === 'sheet';
  return (
    <HeroModal.Dialog
      className={cn(
        isSheet
          ? 'max-w-none rounded-t-2xl rounded-b-none px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6'
          : size !== 'full' && cn(MODAL_DIALOG_WIDTH[size] || 'max-w-md', 'p-4 sm:p-6'),
        // Never taller than the *visible* viewport (keyboard-aware); body scrolls inside.
        size !== 'full' && 'flex max-h-[calc(var(--vvh,100dvh)-1rem)] flex-col overflow-hidden',
        classNames?.base,
      )}
    >
      {(opts) => (
        <>
          {!hideCloseButton && <HeroModal.CloseTrigger aria-label="Close" className="end-3 top-3 sm:end-4 sm:top-4" />}
          {typeof children === 'function' ? children(opts?.close) : children}
        </>
      )}
    </HeroModal.Dialog>
  );
}

export function ModalHeader({ children, className }) {
  const { classNames, hideCloseButton } = useContext(ModalSlotsContext);
  const isPlain = typeof children === 'string' || typeof children === 'number';
  return (
    <HeroModal.Header className={cn(!hideCloseButton && 'pe-10', classNames?.header, className)}>
      {isPlain ? <HeroModal.Heading>{children}</HeroModal.Heading> : children}
    </HeroModal.Header>
  );
}

export function ModalBody({ className, ...props }) {
  const { classNames } = useContext(ModalSlotsContext);
  return <HeroModal.Body className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', classNames?.body, className)} {...props} />;
}

export function ModalFooter({ className, ...props }) {
  const { classNames } = useContext(ModalSlotsContext);
  return <HeroModal.Footer className={cn(classNames?.footer, className)} {...props} />;
}

function firstKey(keys) {
  if (keys == null) return null;
  if (typeof keys === 'string' || typeof keys === 'number') return keys;
  if (keys instanceof Set) return [...keys][0] ?? null;
  if (Array.isArray(keys)) return keys[0] ?? null;
  return null;
}

function itemId(child, index) {
  const candidates = [
    child?.props?.value,
    child?.props?.id,
    child?.key,
  ];
  for (const candidate of candidates) {
    if (candidate == null) continue;
    let id = String(candidate)
      .replace(/^(\.\$)+/, '')
      .replace(/^\.+/, '')
      .replace(/^\d+:\$/, '');
    // Empty string keys break ListBox selection — map to sentinel
    if (!id.length) id = 'all';
    return id;
  }
  return String(index);
}

export function Select({
  children,
  selectedKeys,
  onSelectionChange,
  value,
  onChange,
  label,
  placeholder,
  description,
  errorMessage,
  isInvalid,
  isRequired,
  isDisabled,
  className,
  classNames,
  selectionMode = 'single',
  labelPlacement: _lp,
  variant: _variant,
  color: _color,
  size: _size,
  ...rest
}) {
  const current = value ?? firstKey(selectedKeys);
  const handleChange = (next) => {
    onChange?.(next);
    if (onSelectionChange) {
      if (selectionMode === 'multiple') {
        onSelectionChange(new Set(Array.isArray(next) ? next : next == null ? [] : [next]));
      } else {
        onSelectionChange(new Set(next == null ? [] : [next]));
      }
    }
  };
  const items = Children.toArray(children).filter(isValidElement);
  const selectAriaLabel = rest['aria-label'] || label || (!label && placeholder) || undefined;
  return (
    <div className={cn('w-full min-w-0 flex flex-col gap-1', classNames?.base, className)}>
      {label ? (
        <span className="text-xs font-medium text-gray-600 leading-none">{label}</span>
      ) : null}
      <HeroSelect
        value={current ?? null}
        onChange={handleChange}
        placeholder={placeholder}
        isRequired={isRequired}
        isDisabled={isDisabled}
        isInvalid={isInvalid}
        className="w-full min-w-0"
        {...rest}
        aria-label={selectAriaLabel}
      >
        <HeroSelect.Trigger className={cn('min-h-11 sm:min-h-10', classNames?.trigger)}>
          <HeroSelect.Value />
          <HeroSelect.Indicator />
        </HeroSelect.Trigger>
        {description ? <Description>{description}</Description> : null}
        <HeroSelect.Popover className="max-h-[min(24rem,calc(var(--vvh,100dvh)-6rem))] overflow-y-auto">
          <ListBox>
            {items.map((child, index) => {
              const id = itemId(child, index);
              const text =
                child.props.textValue ||
                (typeof child.props.children === 'string' ? child.props.children : String(id));
              return (
                <ListBox.Item key={id} id={id} textValue={text}>
                  {child.props.children}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              );
            })}
          </ListBox>
        </HeroSelect.Popover>
        {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
      </HeroSelect>
    </div>
  );
}

/**
 * Small image for picker options: round for people, rounded square for things.
 * Falls back to initials (people) or a neutral tile (things) when there is no
 * image or it fails to load.
 */
export function OptionImage({ src, name, shape = 'circle', className }) {
  const [failed, setFailed] = useState(false);
  const round = shape === 'circle' ? 'rounded-full' : 'rounded-md';
  const base = cn('size-8 shrink-0 border border-gray-200 bg-gray-100', round, className);
  if (src && !failed) {
    return <img src={src} alt="" className={cn(base, 'object-cover')} onError={() => setFailed(true)} loading="lazy" />;
  }
  const initials = String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  return (
    <span aria-hidden className={cn(base, 'flex items-center justify-center text-[11px] font-semibold text-gray-500')}>
      {initials || '•'}
    </span>
  );
}

/** One picker option: optional image, label, and a muted description line. */
export function OptionLabel({ item, withImage = false }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {withImage ? <OptionImage src={item.imageUrl} name={item.label} shape={item.imageShape} /> : null}
      <div className="flex min-w-0 flex-col">
        <span className="truncate">{item.label}</span>
        {item.description ? <span className="truncate text-xs text-gray-500">{item.description}</span> : null}
      </div>
    </div>
  );
}

/**
 * Type-to-filter single select (HeroUI ComboBox). Popover renders in a portal,
 * so it is not clipped inside scrollable tables or modals.
 * items: [{ id, label, description?, imageUrl?, imageShape?: 'circle' | 'square' }]
 * Pass `withImages` to reserve an image slot (fallback initials) for every option;
 * the selected option's image is also shown inside the field.
 */
export function SearchableSelect({
  items = [],
  selectedKey,
  onSelectionChange,
  label,
  placeholder = 'Search…',
  emptyLabel = 'No matches',
  description,
  errorMessage,
  isInvalid,
  isDisabled,
  isRequired,
  withImages = false,
  className,
  'aria-label': ariaLabel,
}) {
  const key = selectedKey == null || selectedKey === '' ? null : String(selectedKey);
  const selected = key ? items.find((item) => String(item.id) === key) : null;
  const showImages = withImages || items.some((item) => item.imageUrl);
  return (
    <div className={cn('w-full min-w-0 flex flex-col gap-1', className)}>
      {label ? (
        <span className="text-xs font-medium text-gray-600 leading-none">
          {label}
          {isRequired ? <span className="text-danger"> *</span> : null}
        </span>
      ) : null}
      <HeroComboBox
        fullWidth
        aria-label={ariaLabel || label || placeholder}
        selectedKey={key}
        onSelectionChange={(next) => onSelectionChange?.(next == null ? null : String(next))}
        isDisabled={isDisabled}
        isRequired={isRequired}
        isInvalid={isInvalid || Boolean(errorMessage)}
      >
        <HeroComboBox.InputGroup>
          {showImages && selected ? (
            <span className="flex items-center ps-2">
              <OptionImage src={selected.imageUrl} name={selected.label} shape={selected.imageShape} className="size-6" />
            </span>
          ) : null}
          <HeroInput placeholder={placeholder} className="min-h-11 sm:min-h-10" />
          <HeroComboBox.Trigger />
        </HeroComboBox.InputGroup>
        <HeroComboBox.Popover className="max-h-[min(20rem,calc(var(--vvh,100dvh)-6rem))] overflow-y-auto">
          <ListBox renderEmptyState={() => <div className="px-3 py-2 text-sm text-gray-500">{emptyLabel}</div>}>
            {items.map((item) => (
              <ListBox.Item key={String(item.id)} id={String(item.id)} textValue={item.label}>
                <OptionLabel item={item} withImage={showImages} />
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </HeroComboBox.Popover>
      </HeroComboBox>
      {description && !errorMessage ? <span className="text-xs text-gray-500">{description}</span> : null}
      {errorMessage ? <span className="text-xs text-danger" role="alert">{errorMessage}</span> : null}
    </div>
  );
}

/**
 * Free-text input with tap-to-pick suggestions (HeroUI ComboBox, custom values allowed).
 * Unlike Select, any typed value is kept and shown as-is.
 */
export function SuggestInput({
  value,
  onValueChange,
  suggestions = [],
  label,
  placeholder,
  isRequired,
  isDisabled,
  className,
  'aria-label': ariaLabel,
}) {
  return (
    <div className={cn('w-full min-w-0 flex flex-col gap-1', className)}>
      {label ? <span className="text-xs font-medium text-gray-600 leading-none">{label}</span> : null}
      <HeroComboBox
        fullWidth
        allowsCustomValue
        allowsEmptyCollection
        aria-label={ariaLabel || label || placeholder}
        inputValue={value ?? ''}
        onInputChange={(next) => onValueChange?.(next)}
        isRequired={isRequired}
        isDisabled={isDisabled}
      >
        <HeroComboBox.InputGroup>
          <HeroInput placeholder={placeholder} className="min-h-11 sm:min-h-10" />
          <HeroComboBox.Trigger />
        </HeroComboBox.InputGroup>
        <HeroComboBox.Popover className="max-h-[min(20rem,calc(var(--vvh,100dvh)-6rem))] overflow-y-auto">
          <ListBox>
            {suggestions.map((option) => (
              <ListBox.Item key={option} id={option} textValue={option}>
                {option}
              </ListBox.Item>
            ))}
          </ListBox>
        </HeroComboBox.Popover>
      </HeroComboBox>
    </div>
  );
}

export function SelectItem() {
  return null;
}

export function Input({
  label,
  description,
  errorMessage,
  isInvalid,
  isRequired,
  isDisabled,
  startContent,
  endContent,
  className,
  classNames,
  labelPlacement: _lp,
  variant: _variant,
  color: _color,
  radius: _radius,
  size: _size,
  fullWidth = true,
  value,
  defaultValue,
  onChange,
  onValueChange,
  name,
  onBlur,
  ...rest
}) {
  const inputAriaLabel = rest['aria-label'] || (!label && rest.placeholder) || undefined;
  const handleChange = (next) => {
    const text = next == null ? '' : String(next);
    onValueChange?.(text);
    if (!onChange) return;
    // Bridge RAC string onChange → legacy event handlers (e.target.value) and RHF.
    onChange({
      target: { value: text, name: name || '' },
      currentTarget: { value: text, name: name || '' },
    });
  };
  const field = (
    <TextField
      isInvalid={isInvalid}
      isRequired={isRequired}
      isDisabled={isDisabled}
      aria-label={inputAriaLabel}
      className={cn(fullWidth && 'w-full', classNames?.base, className)}
      name={name}
      value={value}
      defaultValue={defaultValue}
      onChange={handleChange}
      onBlur={onBlur}
    >
      {label ? <Label>{label}</Label> : null}
      {startContent || endContent ? (
        <InputGroup>
          {startContent ? <InputGroup.Prefix>{startContent}</InputGroup.Prefix> : null}
          <InputGroup.Input className={cn('max-sm:min-h-11', classNames?.input)} {...rest} />
          {endContent ? <InputGroup.Suffix>{endContent}</InputGroup.Suffix> : null}
        </InputGroup>
      ) : (
        <HeroInput className={cn('max-sm:min-h-11', classNames?.input)} {...rest} />
      )}
      {(description || rest.type === 'tel') ? (
        <Description>{description || '10-digit Indian number or include country code, e.g. +91 98765 43210'}</Description>
      ) : null}
      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
    </TextField>
  );
  return field;
}

export function Textarea({
  label,
  description,
  errorMessage,
  isInvalid,
  isRequired,
  isDisabled,
  className,
  classNames,
  minRows,
  labelPlacement: _lp,
  value,
  defaultValue,
  onChange,
  onValueChange,
  name,
  onBlur,
  ...rest
}) {
  const handleChange = (next) => {
    const text = next == null ? '' : String(next);
    onValueChange?.(text);
    if (!onChange) return;
    onChange({
      target: { value: text, name: name || '' },
      currentTarget: { value: text, name: name || '' },
    });
  };
  return (
    <TextField
      isInvalid={isInvalid}
      isRequired={isRequired}
      isDisabled={isDisabled}
      className={cn(classNames?.base, className)}
      name={name}
      value={value}
      defaultValue={defaultValue}
      onChange={handleChange}
      onBlur={onBlur}
    >
      {label ? <Label>{label}</Label> : null}
      <HeroTextArea rows={minRows} className={classNames?.input} {...rest} />
      {description ? <Description>{description}</Description> : null}
      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
    </TextField>
  );
}

export function Switch({
  children,
  isSelected,
  onValueChange,
  onChange,
  className,
  ...rest
}) {
  // HeroUI v3: only Switch.Content (SwitchButton) is interactive; Control/Thumb are visual.
  const handleChange = (selected) => {
    const next = typeof selected === 'boolean' ? selected : Boolean(selected);
    if (onChange) onChange(next);
    else onValueChange?.(next);
  };
  return (
    <HeroSwitch
      isSelected={isSelected}
      onChange={handleChange}
      className={className}
      {...rest}
    >
      <HeroSwitch.Content>
        <HeroSwitch.Control>
          <HeroSwitch.Thumb />
        </HeroSwitch.Control>
        {children ? <span>{children}</span> : null}
      </HeroSwitch.Content>
    </HeroSwitch>
  );
}

export function Checkbox({
  children,
  isSelected,
  onValueChange,
  onChange,
  className,
  isIndeterminate,
  size: _size,
  ...rest
}) {
  const handleChange = (selected) => {
    const next = typeof selected === 'boolean' ? selected : Boolean(selected);
    if (onChange) onChange(next);
    else onValueChange?.(next);
  };
  return (
    <HeroCheckbox
      isSelected={isSelected}
      isIndeterminate={isIndeterminate}
      onChange={handleChange}
      className={className}
      {...rest}
    >
      <HeroCheckbox.Content>
        <HeroCheckbox.Control>
          <HeroCheckbox.Indicator />
        </HeroCheckbox.Control>
        {children ? <span>{children}</span> : null}
      </HeroCheckbox.Content>
    </HeroCheckbox>
  );
}

export function Avatar({ src, name, size, className, classNames, showFallback = true, ...rest }) {
  const initial = name ? String(name).charAt(0).toUpperCase() : '?';
  return (
    <HeroAvatar size={size} className={cn(classNames?.base, className)} {...rest}>
      {src ? <HeroAvatar.Image src={src} alt={name || ''} /> : null}
      {showFallback ? (
        <HeroAvatar.Fallback className={classNames?.name}>{initial}</HeroAvatar.Fallback>
      ) : null}
    </HeroAvatar>
  );
}

export function Tooltip({ content, children, placement, className, color: _color, ...rest }) {
  if (!content) return children;
  // Keep the full child tree (e.g. Button) as the trigger — flattening breaks press handlers.
  return (
    <HeroTooltip {...rest}>
      <HeroTooltip.Trigger>{children}</HeroTooltip.Trigger>
      <HeroTooltip.Content placement={placement} className={className}>
        {content}
      </HeroTooltip.Content>
    </HeroTooltip>
  );
}

export function Tabs({
  children,
  selectedKey,
  onSelectionChange,
  'aria-label': ariaLabel,
  className,
  classNames,
  variant,
  color: _color,
  size: _size,
  fullWidth,
  ...rest
}) {
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <HeroTabs
      selectedKey={selectedKey}
      onSelectionChange={onSelectionChange}
      variant={variant === 'underlined' || variant === 'bordered' ? 'secondary' : 'primary'}
      className={cn(fullWidth && 'w-full', classNames?.base, className)}
      {...rest}
    >
      <HeroTabs.ListContainer className={classNames?.tabList}>
        <HeroTabs.List aria-label={ariaLabel || 'Tabs'}>
          {items.map((child, index) => {
            const id = itemId(child, index);
            return (
              <HeroTabs.Tab key={id} id={id} className={classNames?.tab}>
                {child.props.title}
                <HeroTabs.Indicator />
              </HeroTabs.Tab>
            );
          })}
        </HeroTabs.List>
      </HeroTabs.ListContainer>
      {items.map((child, index) => {
        const id = itemId(child, index);
        return (
          <HeroTabs.Panel key={id} id={id} className={classNames?.panel}>
            {child.props.children}
          </HeroTabs.Panel>
        );
      })}
    </HeroTabs>
  );
}

export function Tab() {
  return null;
}

function pageItems(total, page) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const items = [1];
  if (page > 3) items.push('ellipsis-start');
  for (let p = Math.max(2, page - 1); p <= Math.min(total - 1, page + 1); p += 1) {
    items.push(p);
  }
  if (page < total - 2) items.push('ellipsis-end');
  items.push(total);
  return items;
}

export function Pagination({
  total = 1,
  page = 1,
  onChange,
  showControls = true,
  className,
  size = 'sm',
  ..._rest
}) {
  if (total < 1) return null;
  const items = pageItems(total, page);
  return (
    <HeroPagination size={size} className={className}>
      <HeroPagination.Content>
        {showControls ? (
          <HeroPagination.Item>
            <HeroPagination.Previous
              isDisabled={page <= 1}
              onPress={() => onChange?.(Math.max(1, page - 1))}
            >
              <HeroPagination.PreviousIcon />
            </HeroPagination.Previous>
          </HeroPagination.Item>
        ) : null}
        {items.map((item) =>
          typeof item === 'string' ? (
            <HeroPagination.Item key={item}>
              <HeroPagination.Ellipsis />
            </HeroPagination.Item>
          ) : (
            <HeroPagination.Item key={item}>
              <HeroPagination.Link isActive={item === page} onPress={() => onChange?.(item)}>
                {item}
              </HeroPagination.Link>
            </HeroPagination.Item>
          ),
        )}
        {showControls ? (
          <HeroPagination.Item>
            <HeroPagination.Next
              isDisabled={page >= total}
              onPress={() => onChange?.(Math.min(total, page + 1))}
            >
              <HeroPagination.NextIcon />
            </HeroPagination.Next>
          </HeroPagination.Item>
        ) : null}
      </HeroPagination.Content>
    </HeroPagination>
  );
}

export function Dropdown({ children, ...rest }) {
  const items = Children.toArray(children);
  let trigger = null;
  const restChildren = [];
  items.forEach((child) => {
    if (isValidElement(child) && child.type?.displayName === 'DropdownTrigger') {
      trigger = child.props.children;
    } else {
      restChildren.push(child);
    }
  });
  const { content: triggerContent, triggerProps } = flattenButtonTrigger(trigger);
  return (
    <HeroDropdown {...rest}>
      <HeroDropdown.Trigger {...triggerProps}>{triggerContent}</HeroDropdown.Trigger>
      {restChildren}
    </HeroDropdown>
  );
}

export function DropdownTrigger({ children }) {
  return children;
}
DropdownTrigger.displayName = 'DropdownTrigger';

export function DropdownMenu({ children, onAction, className, 'aria-label': ariaLabel, ...rest }) {
  return (
    <HeroDropdown.Popover>
      <HeroDropdown.Menu onAction={onAction} aria-label={ariaLabel} className={className} {...rest}>
        {children}
      </HeroDropdown.Menu>
    </HeroDropdown.Popover>
  );
}

export function DropdownItem({
  children,
  startContent,
  endContent,
  color,
  className,
  textValue,
  ...rest
}) {
  const id = rest.id ?? rest.key;
  const label = textValue || (typeof children === 'string' ? children : undefined);
  return (
    <HeroDropdown.Item
      id={id}
      textValue={label || String(id || '')}
      variant={color === 'danger' ? 'danger' : undefined}
      className={className}
      {...rest}
    >
      {startContent}
      {typeof children === 'string' ? <Label>{children}</Label> : children}
      {endContent}
    </HeroDropdown.Item>
  );
}

export function DatePicker({
  label,
  value,
  onChange,
  isRequired,
  isDisabled,
  description,
  errorMessage,
  isInvalid,
  className,
  placeholder: _placeholder,
  labelPlacement: _lp,
  classNames: _cn,
  ...rest
}) {
  const iso =
    value && typeof value === 'object' && value.year
      ? `${value.year}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`
      : typeof value === 'string'
        ? value
        : '';
  return (
    <TextField
      isRequired={isRequired}
      isDisabled={isDisabled}
      isInvalid={isInvalid}
      className={className}
      {...rest}
    >
      {label ? <Label>{label}</Label> : null}
      <HeroInput
        type="date"
        value={iso}
        onChange={(event) => {
          const next = event.target.value;
          if (!next) {
            onChange?.(null);
            return;
          }
          onChange?.(parseDate(next));
        }}
      />
      {description ? <Description>{description}</Description> : null}
      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
    </TextField>
  );
}

export function Skeleton({ className, ...rest }) {
  return <div className={cn('animate-pulse rounded-md bg-gray-200', className)} {...rest} />;
}

export function Progress({ value = 0, className, color }) {
  const mapped =
    color === 'danger' || color === 'success' || color === 'warning' ? color : 'accent';
  return (
    <ProgressBar value={value} color={mapped} className={className} aria-label="Progress">
      <ProgressBar.Track>
        <ProgressBar.Fill />
      </ProgressBar.Track>
    </ProgressBar>
  );
}

/** v2-style API (`label`, `onValueChange`) over HeroUI v3 / react-aria (`<Label>`, `onChange`). */
export function RadioGroup({ children, className, label, onValueChange, onChange, ...rest }) {
  return (
    <HeroRadioGroup className={className} onChange={onChange ?? onValueChange} {...rest}>
      {/* full width so a horizontal (flex-wrap) group puts the options on the next line */}
      {label ? <Label className="w-full">{label}</Label> : null}
      {children}
    </HeroRadioGroup>
  );
}

/** v3 structure: Content (clickable row = control + label), Description as a sibling below it. */
export function Radio({ children, description, className, ...rest }) {
  return (
    <HeroRadio className={className} {...rest}>
      <HeroRadio.Content>
        <HeroRadio.Control>
          <HeroRadio.Indicator />
        </HeroRadio.Control>
        <span data-slot="label">{children}</span>
      </HeroRadio.Content>
      {description ? <Description>{description}</Description> : null}
    </HeroRadio>
  );
}

export function Table({ children, className, 'aria-label': ariaLabel }) {
  return (
    <table className={cn('w-full text-sm', className)} aria-label={ariaLabel}>
      {children}
    </table>
  );
}

export function TableHeader({ children }) {
  return (
    <thead>
      <tr>{children}</tr>
    </thead>
  );
}

export function TableColumn({ children, className, width }) {
  return (
    <th className={cn('text-left px-3 py-2', className)} style={width ? { width } : undefined}>
      {children}
    </th>
  );
}

export function TableBody({ children }) {
  return <tbody>{children}</tbody>;
}

export function TableRow({ children }) {
  return <tr>{children}</tr>;
}

export function TableCell({ children, colSpan, className }) {
  return (
    <td colSpan={colSpan} className={cn('px-3 py-2', className)}>
      {children}
    </td>
  );
}

export function Autocomplete({
  items = [],
  children,
  inputValue,
  onInputChange,
  onSelectionChange,
  label,
  placeholder,
  startContent,
  isRequired,
  isLoading,
  className,
  classNames,
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn('relative', classNames?.base, className)}>
      <Input
        label={label}
        placeholder={placeholder}
        value={inputValue}
        onChange={(event) => onInputChange?.(event.target.value)}
        startContent={startContent}
        isRequired={isRequired}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        endContent={isLoading ? <SpinnerGlyph size="sm" className="size-4" /> : null}
      />
      {open && items.length > 0 ? (
        <ul className="absolute z-50 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-gray-50"
                onMouseDown={(event) => {
                  event.preventDefault();
                  onSelectionChange?.(String(item.id));
                  setOpen(false);
                }}
              >
                {typeof children === 'function' ? children(item) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function AutocompleteItem({ children }) {
  return children;
}
