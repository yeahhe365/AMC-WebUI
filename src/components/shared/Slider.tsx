import React, { useId } from 'react';
import * as RadixSlider from '@radix-ui/react-slider';

export interface SliderProps {
  id?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaValueText?: string;
  className?: string;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
}

export const Slider: React.FC<SliderProps> = ({
  id: propId,
  value,
  min,
  max,
  step = 1,
  disabled = false,
  ariaLabel,
  ariaLabelledBy,
  ariaValueText,
  className = '',
  onChange,
  onCommit,
}) => {
  const generatedId = useId();
  const id = propId || generatedId;

  // Safe clamp and step alignment
  const safeValue = Number.isFinite(value) ? Math.min(Math.max(value, min), max) : min;

  return (
    <div className={`relative flex w-full items-center ${className}`}>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        disabled={disabled}
        onChange={(event) => {
          const parsedValue = parseFloat(event.target.value);
          if (!Number.isNaN(parsedValue)) {
            onChange(parsedValue);
          }
        }}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only pointer-events-none"
      />

      <RadixSlider.Root
        value={[safeValue]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-valuetext={ariaValueText}
        onValueChange={(values) => {
          if (values.length > 0 && Number.isFinite(values[0])) {
            onChange(values[0]);
          }
        }}
        onValueCommit={(values) => {
          if (values.length > 0 && onCommit && Number.isFinite(values[0])) {
            onCommit(values[0]);
          }
        }}
        className="group relative flex h-5 w-full touch-none select-none items-center cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RadixSlider.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-[var(--theme-border-secondary)] transition-colors group-hover:bg-[var(--theme-border-secondary)]/80">
          <RadixSlider.Range className="absolute h-full rounded-full bg-[var(--theme-bg-accent)] transition-all" />
        </RadixSlider.Track>
        <RadixSlider.Thumb
          aria-label={ariaLabelledBy ? undefined : ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-disabled={disabled ? 'true' : undefined}
          className="block h-4 w-4 rounded-full border border-[var(--theme-border-secondary)]/60 bg-white shadow-xs transition-all duration-150 hover:scale-110 hover:shadow-md active:scale-95 active:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--theme-bg-primary)] disabled:pointer-events-none disabled:opacity-50"
        />
      </RadixSlider.Root>
    </div>
  );
};

export const SliderWithValue: React.FC<
  SliderProps & {
    /** Value shown in the numeric field; differs from `value` while a slider drag is clamped. */
    displayValue?: string | number;
    /** Numeric editable (default true) or read-only text display for discrete steps (e.g. Off/Block Some). */
    valueDisplay?: 'number' | 'text';
    /** Label (unit) shown after the numeric field, e.g. 'tokens'. */
    unit?: string;
    /** Format the numeric field text from the numeric value. */
    formatValue?: (value: number) => string;
    /** Format the tick labels under the slider from the numeric value. */
    formatTick?: (value: number) => string;
    /** Show min/max tick labels under the slider ends. */
    showTicks?: boolean;
    /** Placeholder for the empty (default) state; the input renders empty when set. */
    placeholder?: string;
    /** Labelled-by id forwarded to both slider and numeric input. */
    ariaLabelledBy?: string;
    /** Accessible name forwarded to the numeric input. */
    numberAriaLabel?: string;
    /** Text input id for the numeric field. */
    id?: string;
  }
> = ({
  value,
  displayValue,
  unit,
  formatValue,
  formatTick,
  showTicks = false,
  valueDisplay = 'number',
  placeholder,
  ariaLabelledBy,
  numberAriaLabel,
  min,
  max,
  step = 1,
  disabled = false,
  ariaLabel,
  ariaValueText,
  onChange,
  onCommit,
  className = '',
  id: propId,
}) => {
  const generatedId = useId();
  const sliderId = propId ? `${propId}-slider` : `${generatedId}-slider`;
  const inputId = propId ?? `${generatedId}-input`;
  const tickLabel = formatTick ?? ((tickValue: number) => String(tickValue));

  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <div className="min-w-0 flex-1">
        <Slider
          id={sliderId}
          value={value}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          ariaLabel={ariaLabel ?? (ariaLabelledBy ? undefined : numberAriaLabel)}
          ariaLabelledBy={ariaLabelledBy}
          ariaValueText={ariaValueText}
          onChange={onChange}
          onCommit={onCommit}
        />
        {showTicks && (
          <div className="mt-1 flex items-center justify-between text-micro text-[var(--theme-text-tertiary)]">
            <span>{tickLabel(min)}</span>
            <span>{tickLabel(max)}</span>
          </div>
        )}
      </div>
      {valueDisplay === 'text' ? (
        <span
          id={inputId}
          aria-label={numberAriaLabel ?? ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className="shrink-0 text-sm font-medium whitespace-nowrap text-[var(--theme-text-primary)]"
        >
          {formatValue && Number.isFinite(value) ? formatValue(value) : (displayValue ?? value)}
          {unit ? <span className="ml-1 text-[var(--theme-text-tertiary)]">{unit}</span> : null}
        </span>
      ) : (
        <div className="flex shrink-0 items-center gap-1.5">
          <input
            id={inputId}
            type="number"
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            aria-label={numberAriaLabel ?? ariaLabel}
            aria-labelledby={ariaLabelledBy}
            placeholder={placeholder}
            value={
              displayValue !== undefined ? displayValue : Number.isFinite(value) ? (formatValue?.(value) ?? value) : ''
            }
            onChange={(event) => {
              const raw = event.target.value;
              if (raw.trim() === '') {
                onChange(Number.NaN);
                return;
              }
              const parsed = parseFloat(raw);
              if (!Number.isNaN(parsed)) {
                onChange(parsed);
              }
            }}
            onBlur={(event) => {
              const raw = event.target.value;
              if (raw.trim() === '') {
                return;
              }
              const parsed = parseFloat(raw);
              if (Number.isNaN(parsed)) {
                return;
              }
              if (parsed < min || parsed > max) {
                onChange(Math.min(max, Math.max(min, parsed)));
              }
            }}
            className="w-20 shrink-0 rounded border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)] px-1.5 py-1.5 font-mono text-[var(--theme-text-primary)] focus:border-[var(--theme-border-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-border-focus)]/20 disabled:cursor-not-allowed disabled:opacity-50"
          />
          {unit && <span className="shrink-0 text-[var(--theme-text-tertiary)]">{unit}</span>}
        </div>
      )}
    </div>
  );
};
