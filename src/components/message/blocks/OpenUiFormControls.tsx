import React, { useId, useState } from 'react';
import { ChevronDown, Send } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useAnswerDraft } from '@/features/open-ui/answerDrafts';
import {
  isLiveArtifactFollowupStateWithinLimit,
  type LiveArtifactFollowupPayload,
} from '@/utils/live-ui/liveUiFollowup';
import {
  buildLiveArtifactInteractionPayload,
  getLiveArtifactInteractionDefaultValue,
  getLiveArtifactInteractionFields,
  type LiveArtifactInteractionField,
  type LiveArtifactInteractionArrayValue,
  type LiveArtifactInteractionPrimitive,
  type LiveArtifactInteractionProperty,
  type LiveArtifactInteractionSpec,
  type LiveArtifactInteractionValue,
} from '@/utils/live-ui/liveUiInteraction';

const FIELD_ERROR_CLASS = 'mt-1 block text-[0.8125em] text-[var(--theme-text-danger)]';

export interface OpenUiFormControlsProps {
  spec: LiveArtifactInteractionSpec;
  baseFontSize?: number;
  onFollowUp?: (payload: LiveArtifactFollowupPayload) => void;
}

interface LiveArtifactInteractionFormProps extends OpenUiFormControlsProps {
  signature: string;
  fields: LiveArtifactInteractionField[];
}

type FormState = Record<string, LiveArtifactInteractionValue | ''>;
type FormErrors = Record<string, string>;

interface ValidationMessages {
  required: string;
  invalidNumber: string;
  integer: string;
  range: string;
  unsafeInteger: string;
  enum: string;
  invalidDate: string;
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const createInitialState = (fields: LiveArtifactInteractionField[]): FormState => {
  return fields.reduce<FormState>((state, field) => {
    let value = getLiveArtifactInteractionDefaultValue(field.property);
    // A `date` input only accepts YYYY-MM-DD. If the spec ships a default that
    // isn't (e.g. a timestamp or a relative day), show an empty field instead of
    // handing the browser an invalid value the user can't clear.
    if (field.property.format === 'date' && typeof value === 'string' && !isCalendarDate(value)) {
      value = '';
    }
    state[field.key] = value;
    return state;
  }, {});
};

const coerceNumberValue = (
  value: LiveArtifactInteractionValue | '',
): { value: number | ''; error?: 'invalidNumber' } => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? { value } : { value: '', error: 'invalidNumber' };
  }

  if (typeof value !== 'string' || value.trim() === '') {
    return { value: '' };
  }

  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? { value: numberValue } : { value: '', error: 'invalidNumber' };
};

const validateSubmittedValue = (
  property: LiveArtifactInteractionProperty,
  value: LiveArtifactInteractionValue | '',
  messages: ValidationMessages,
): { value: LiveArtifactInteractionValue | ''; error?: string } => {
  let submittedValue: LiveArtifactInteractionValue | '' = value;

  if (property.type === 'array') {
    if (!Array.isArray(submittedValue)) {
      return { value: [], error: messages.enum };
    }

    const items = property.items;
    const selectedValues = submittedValue;
    if (!items || selectedValues.some((item) => !items.enum.some((option) => option === item))) {
      return { value: selectedValues, error: messages.enum };
    }

    return { value: selectedValues };
  }

  if (property.type === 'string' && typeof submittedValue === 'string') {
    submittedValue = submittedValue.trim();
  }

  if (property.format === 'date' && typeof submittedValue === 'string' && submittedValue !== '') {
    if (!isCalendarDate(submittedValue)) {
      return { value: submittedValue, error: messages.invalidDate };
    }
  }

  if (property.type === 'number' || property.type === 'integer') {
    const numberResult = coerceNumberValue(value);
    if (numberResult.error) {
      return { value: '', error: messages.invalidNumber };
    }

    submittedValue = numberResult.value;

    if (typeof submittedValue === 'number') {
      if (property.type === 'integer' && !Number.isInteger(submittedValue)) {
        return { value: submittedValue, error: messages.integer };
      }

      if (Math.abs(submittedValue) > Number.MAX_SAFE_INTEGER) {
        return { value: submittedValue, error: messages.unsafeInteger };
      }

      if (
        (property.minimum !== undefined && submittedValue < property.minimum) ||
        (property.maximum !== undefined && submittedValue > property.maximum)
      ) {
        return { value: submittedValue, error: messages.range };
      }
    }
  }

  if (submittedValue !== '' && property.enum && !property.enum.some((option) => option === submittedValue)) {
    return { value: submittedValue, error: messages.enum };
  }

  return { value: submittedValue };
};

const isEmptySubmittedValue = (value: LiveArtifactInteractionValue | ''): boolean =>
  value === '' || value === undefined || (Array.isArray(value) && value.length === 0);

const validateState = (
  fields: LiveArtifactInteractionField[],
  state: FormState,
  messages: ValidationMessages,
): { errors: FormErrors; submittedState: FormState } => {
  const errors: FormErrors = {};
  const submittedState: FormState = {};

  fields.forEach((field) => {
    const { value, error } = validateSubmittedValue(field.property, state[field.key], messages);
    submittedState[field.key] = value;

    if (field.required && (isEmptySubmittedValue(value) || (field.property.type === 'boolean' && value === false))) {
      errors[field.key] = messages.required;
      return;
    }

    if (error) {
      errors[field.key] = error;
    }
  });

  return { errors, submittedState };
};

const getEnumOptionLabel = (property: LiveArtifactInteractionProperty, index: number): string => {
  const enumName = property.enumNames?.[index];
  if (enumName) {
    return enumName;
  }

  const enumValue = property.enum?.[index];
  return enumValue === undefined ? '' : String(enumValue);
};

const LiveArtifactInteractionForm: React.FC<LiveArtifactInteractionFormProps> = ({
  signature,
  spec,
  fields,
  baseFontSize,
  onFollowUp,
}) => {
  const { t } = useI18n();
  const formId = useId();
  const [state, updateField] = useAnswerDraft('forms', signature, () => createInitialState(fields));
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const updateValue = (key: string, value: LiveArtifactInteractionValue | '') => {
    updateField(key, value);
    setFormError(null);
    setErrors((currentErrors) => {
      if (!currentErrors[key]) {
        return currentErrors;
      }

      const nextErrors = { ...currentErrors };
      delete nextErrors[key];
      return nextErrors;
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!onFollowUp) return;

    const { errors: validationErrors, submittedState } = validateState(fields, state, {
      required: t('liveArtifactInteractionRequired'),
      invalidNumber: t('liveArtifactInteractionInvalidNumber'),
      integer: t('liveArtifactInteractionInteger'),
      range: t('liveArtifactInteractionRange'),
      unsafeInteger: t('openUiUnsafeInteger', { limit: Number.MAX_SAFE_INTEGER }),
      enum: t('liveArtifactInteractionEnum'),
      invalidDate: t('liveArtifactInteractionInvalidDate'),
    });
    if (Object.keys(validationErrors).length > 0) {
      setFormError(null);
      setErrors(validationErrors);
      const invalidControl = Array.from(event.currentTarget.elements).find((control) =>
        Object.hasOwn(validationErrors, control.getAttribute('name') ?? ''),
      );
      if (invalidControl instanceof HTMLElement) invalidControl.focus();
      return;
    }

    if (!isLiveArtifactFollowupStateWithinLimit(submittedState)) {
      setFormError(t('liveArtifactInteractionStateTooLarge'));
      return;
    }

    setFormError(null);
    onFollowUp?.(buildLiveArtifactInteractionPayload(spec, submittedState));
  };

  const renderField = (field: LiveArtifactInteractionField) => {
    const value = state[field.key];
    const error = errors[field.key];
    const descriptionId = `${formId}-${field.key}-description`;
    const errorId = `${formId}-${field.key}-error`;
    const describedBy = [field.description ? descriptionId : null, error ? errorId : null].filter(Boolean).join(' ');
    const commonControlClassName =
      'mt-1.5 block min-w-0 w-full rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-input)] px-3 py-2 text-[0.9375em] text-[var(--theme-text-primary)] outline-none transition-colors aria-invalid:border-[var(--theme-text-danger)] pointer-coarse:min-h-11 pointer-coarse:text-base focus:border-[var(--theme-border-focus)] focus:ring-2 focus:ring-[var(--theme-border-focus)]/20';

    if (field.property.type === 'array' && field.property.items) {
      const selectedValues: LiveArtifactInteractionArrayValue = Array.isArray(value) ? value : [];
      const updateArrayValue = (option: LiveArtifactInteractionPrimitive, checked: boolean) => {
        updateValue(
          field.key,
          checked ? [...selectedValues, option] : selectedValues.filter((selectedValue) => selectedValue !== option),
        );
      };

      return (
        <fieldset key={field.key} className="block">
          <legend className="text-[0.875em] font-medium text-[var(--theme-text-primary)]">
            {field.label}
            {field.required && <span className="ml-1 text-[var(--theme-text-danger)]">*</span>}
          </legend>
          {field.description && (
            <p id={descriptionId} className="mt-0.5 text-[0.75em] leading-relaxed text-[var(--theme-text-secondary)]">
              {field.description}
            </p>
          )}
          <div className="mt-1.5 grid gap-2">
            {field.property.items.enum.map((option, index) => (
              <label
                key={String(option)}
                className="flex items-center gap-2 rounded-md border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-3 py-2"
              >
                <input
                  name={field.key}
                  type="checkbox"
                  value={String(option)}
                  checked={selectedValues.some((selectedValue) => selectedValue === option)}
                  onChange={(event) => updateArrayValue(option, event.currentTarget.checked)}
                  aria-describedby={describedBy || undefined}
                  aria-invalid={Boolean(error)}
                  className="h-4 w-4 rounded border-[var(--theme-border-primary)] accent-[var(--theme-bg-accent)]"
                />
                <span className="text-[0.875em] text-[var(--theme-text-primary)]">
                  {field.property.items?.enumNames?.[index] ?? String(option)}
                </span>
              </label>
            ))}
          </div>
          {error && (
            <span id={errorId} className={FIELD_ERROR_CLASS}>
              {error}
            </span>
          )}
        </fieldset>
      );
    }

    if (field.property.type === 'boolean') {
      return (
        <label key={field.key} className="flex cursor-pointer items-center gap-2.5 pointer-coarse:min-h-11">
          <input
            name={field.key}
            type="checkbox"
            required={field.required}
            checked={Boolean(value)}
            onChange={(event) => updateValue(field.key, event.currentTarget.checked)}
            aria-describedby={describedBy || undefined}
            aria-invalid={Boolean(error)}
            className="size-4 shrink-0 cursor-pointer accent-[var(--theme-bg-accent)]"
          />
          <span className="min-w-0">
            <span className="block text-[0.875em] font-medium text-[var(--theme-text-primary)]">
              {field.label}
              {field.required && <span className="ml-1 text-[var(--theme-text-danger)]">*</span>}
            </span>
            {field.description && (
              <span
                id={descriptionId}
                className="mt-0.5 block text-[0.75em] leading-relaxed text-[var(--theme-text-secondary)]"
              >
                {field.description}
              </span>
            )}
            {error && (
              <span id={errorId} className={FIELD_ERROR_CLASS}>
                {error}
              </span>
            )}
          </span>
        </label>
      );
    }

    return (
      <label key={field.key} className="block min-w-0">
        <span className="text-[0.875em] font-medium text-[var(--theme-text-primary)]">
          {field.label}
          {field.required && <span className="ml-1 text-[var(--theme-text-danger)]">*</span>}
          {field.property.format === 'range' && <span className="ms-2 tabular-nums">{String(value)}</span>}
        </span>
        {field.description && (
          <span
            id={descriptionId}
            className="mt-0.5 block text-[0.75em] leading-relaxed text-[var(--theme-text-secondary)]"
          >
            {field.description}
          </span>
        )}

        {field.property.enum ? (
          <span className="relative mt-1.5 block">
            <select
              name={field.key}
              value={String(value)}
              onChange={(event) => {
                const selectedValue = field.property.enum?.find(
                  (option) => String(option) === event.currentTarget.value,
                );
                updateValue(field.key, selectedValue ?? '');
              }}
              required={field.required}
              aria-describedby={describedBy || undefined}
              aria-invalid={Boolean(error)}
              className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0 pointer-coarse:text-base"
            >
              <option value="">{t('selectPlaceholder')}</option>
              {field.property.enum.map((option, index) => (
                <option key={index} value={String(option)}>
                  {getEnumOptionLabel(field.property, index)}
                </option>
              ))}
            </select>
            <span
              aria-hidden="true"
              className="pointer-events-none flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-input)] px-3 py-2 text-[0.9375em] peer-aria-invalid:border-[var(--theme-text-danger)] peer-focus:border-[var(--theme-border-focus)] peer-focus:ring-2 peer-focus:ring-[var(--theme-border-focus)]/20 pointer-coarse:min-h-11 pointer-coarse:text-base"
            >
              {value === '' ? (
                <span className="text-[var(--theme-text-secondary)]">{t('selectPlaceholder')}</span>
              ) : (
                getEnumOptionLabel(
                  field.property,
                  field.property.enum.findIndex((option) => option === value),
                )
              )}
              <ChevronDown size={16} className="shrink-0 text-[var(--theme-text-secondary)]" />
            </span>
          </span>
        ) : field.property.format === 'textarea' ? (
          <textarea
            name={field.key}
            value={String(value)}
            onChange={(event) => updateValue(field.key, event.currentTarget.value)}
            required={field.required}
            rows={3}
            aria-describedby={describedBy || undefined}
            aria-invalid={Boolean(error)}
            className={`${commonControlClassName} resize-y`}
          />
        ) : (
          <input
            name={field.key}
            type={
              field.property.format === 'date'
                ? 'date'
                : field.property.format === 'range'
                  ? 'range'
                  : field.property.type === 'string'
                    ? 'text'
                    : 'number'
            }
            step={field.property.type === 'integer' ? 1 : field.property.type === 'number' ? 'any' : undefined}
            min={field.property.minimum}
            max={field.property.maximum}
            value={String(value)}
            onChange={(event) => updateValue(field.key, event.currentTarget.value)}
            required={field.required}
            aria-describedby={describedBy || undefined}
            aria-invalid={Boolean(error)}
            className={commonControlClassName}
          />
        )}

        {error && (
          <span id={errorId} className={FIELD_ERROR_CLASS}>
            {error}
          </span>
        )}
      </label>
    );
  };

  return (
    <form
      data-openui-form="true"
      onSubmit={handleSubmit}
      className="min-w-0"
      style={baseFontSize ? { fontSize: `${baseFontSize}px` } : undefined}
    >
      <div className="mb-3 empty:hidden">
        {spec.title && <h4 className="text-[1em] font-semibold text-[var(--theme-text-primary)]">{spec.title}</h4>}
        {spec.description && (
          <p className="mt-1 text-[0.875em] leading-relaxed text-[var(--theme-text-secondary)]">{spec.description}</p>
        )}
      </div>

      <fieldset disabled={!onFollowUp} className="grid min-w-0 grid-cols-1 gap-3 disabled:opacity-65">
        {fields.map(renderField)}
      </fieldset>

      {formError && (
        <p role="alert" className="mt-3 text-[0.875em] text-[var(--theme-text-danger)]">
          {formError}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={!onFollowUp}
          className="inline-flex max-w-full items-center justify-center gap-2 rounded-lg bg-[var(--theme-bg-accent)] px-4 py-2 text-[0.875em] font-medium text-[var(--theme-text-accent)] transition-colors hover:bg-[var(--theme-bg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border-focus)] pointer-coarse:min-h-11 disabled:opacity-60"
        >
          <Send size={15} className="shrink-0" aria-hidden="true" />
          <span>{spec.submitLabel || t('liveArtifactInteractionContinue')}</span>
        </button>
      </div>
    </form>
  );
};

export const OpenUiFormControls: React.FC<OpenUiFormControlsProps> = ({ spec, baseFontSize, onFollowUp }) => {
  const specSignature = JSON.stringify(spec);
  const fields = getLiveArtifactInteractionFields(spec);

  return (
    <LiveArtifactInteractionForm
      key={specSignature}
      signature={specSignature}
      spec={spec}
      fields={fields}
      baseFontSize={baseFontSize}
      onFollowUp={onFollowUp}
    />
  );
};
