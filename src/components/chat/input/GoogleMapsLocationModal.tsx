import React, { type RefObject, useState, useEffect, useId } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Modal } from '@/components/shared/Modal';
import { MapPinned, Navigation, X } from 'lucide-react';
import { PRESET_LOCATIONS, requestBrowserLocation, type PresetLocation } from '@/utils/platform/geolocation';
import type { GeoLocationCoordinates } from '@/types';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { useSettingsStore } from '@/stores/settingsStore';

const locationInputClass = `min-h-9 w-full rounded-lg border px-3 text-base focus:outline-none focus:ring-2 aria-invalid:border-[var(--theme-text-danger)] sm:text-sm ${SETTINGS_INPUT_CLASS}`;

interface GoogleMapsLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
  location?: GeoLocationCoordinates;
  onSave: (location: GeoLocationCoordinates | undefined) => void;
}

export const GoogleMapsLocationModal: React.FC<GoogleMapsLocationModalProps> = ({
  isOpen,
  onClose,
  returnFocusRef,
  location,
  onSave,
}) => {
  const { t } = useI18n();
  const fieldId = useId();
  const [draftName, setDraftName] = useState(location?.name ?? '');
  const [draftLat, setDraftLat] = useState(location?.latitude !== undefined ? String(location.latitude) : '');
  const [draftLng, setDraftLng] = useState(location?.longitude !== undefined ? String(location.longitude) : '');
  const [isLocating, setIsLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [setAsDefault, setSetAsDefault] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraftName(location?.name ?? '');
      setDraftLat(location?.latitude !== undefined ? String(location.latitude) : '');
      setDraftLng(location?.longitude !== undefined ? String(location.longitude) : '');
      setIsLocating(false);
      setLocateError(null);
      setSetAsDefault(false);
    }
  }, [isOpen, location]);

  const parsedLat = parseFloat(draftLat);
  const parsedLng = parseFloat(draftLng);
  const hasCoordinatesInput = draftLat !== '' || draftLng !== '';
  const coordinateError = (draft: string, value: number, limit: number, rangeError: string) => {
    if (!hasCoordinatesInput) return undefined;
    if (!draft) return t('mapsLocationCoordinateRequired');
    if (!Number.isFinite(value) || Math.abs(value) > limit) return rangeError;
    return undefined;
  };
  const latitudeError = coordinateError(draftLat, parsedLat, 90, t('mapsLocationLatitudeError'));
  const longitudeError = coordinateError(draftLng, parsedLng, 180, t('mapsLocationLongitudeError'));
  const canApply = !latitudeError && !longitudeError;

  const handleDetectLocation = async () => {
    setIsLocating(true);
    setLocateError(null);
    try {
      const position = await requestBrowserLocation();
      setDraftLat(String(position.latitude));
      setDraftLng(String(position.longitude));
      setDraftName(position.name || t('mapsLocationCurrentLocation'));
    } catch {
      setLocateError(t('mapsLocationLocateFailed'));
    } finally {
      setIsLocating(false);
    }
  };

  const handleSelectPreset = (preset: PresetLocation) => {
    setDraftLat(String(preset.latitude));
    setDraftLng(String(preset.longitude));
    setDraftName(preset.name);
    setLocateError(null);
  };

  const handleClear = () => {
    setDraftLat('');
    setDraftLng('');
    setDraftName('');
    onSave(undefined);
    if (setAsDefault) {
      useSettingsStore.getState().setAppSettings((prev) => ({
        ...prev,
        googleMapsLocation: undefined,
      }));
    }
    onClose();
  };

  const handleSave = () => {
    if (!canApply) return;
    const nextLocation: GeoLocationCoordinates | undefined = hasCoordinatesInput
      ? { latitude: parsedLat, longitude: parsedLng, name: draftName.trim() || undefined }
      : undefined;

    onSave(nextLocation);

    if (setAsDefault) {
      useSettingsStore.getState().setAppSettings((prev) => ({
        ...prev,
        googleMapsLocation: nextLocation,
      }));
    }

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      ariaLabelledBy={`${fieldId}-title`}
      contentClassName="flex max-h-[calc(100dvh-1rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] shadow-2xl sm:max-h-[calc(100dvh-2rem)]"
    >
      <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[var(--theme-border-secondary)]/60 px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-link)]">
            <MapPinned size={18} strokeWidth={2} aria-hidden="true" />
          </div>
          <div>
            <h2 id={`${fieldId}-title`} className="text-base font-semibold text-[var(--theme-text-primary)]">
              {t('mapsLocationTitle')}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--theme-text-secondary)]">{t('mapsLocationDesc')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`grid size-9 shrink-0 place-items-center rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
          aria-label={t('close')}
        >
          <X size={18} />
        </button>
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
        <button
          type="button"
          onClick={handleDetectLocation}
          disabled={isLocating}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] hover:bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)] text-sm font-medium transition-colors disabled:opacity-50"
        >
          <Navigation
            size={16}
            className={isLocating ? 'animate-spin text-[var(--theme-text-link)]' : 'text-[var(--theme-text-link)]'}
          />
          <span>{isLocating ? t('mapsLocationLocating') : t('mapsLocationCurrentBtn')}</span>
        </button>

        {locateError && (
          <div className="text-xs text-[var(--theme-text-danger)] bg-[var(--theme-bg-danger)]/10 rounded-lg p-2.5">
            {locateError}
          </div>
        )}

        <div>
          <label className="text-xs font-medium text-[var(--theme-text-secondary)] mb-2 block">
            {t('mapsLocationPresetCities')}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_LOCATIONS.map((preset) => {
              const isSelected =
                draftLat !== '' &&
                draftLng !== '' &&
                Math.abs(Number(draftLat) - preset.latitude) < 0.001 &&
                Math.abs(Number(draftLng) - preset.longitude) < 0.001;

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  aria-pressed={isSelected}
                  className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors ${FOCUS_VISIBLE_RING_INSET_CLASS} ${
                    isSelected
                      ? 'bg-[var(--theme-bg-accent)] text-[var(--theme-text-accent)] border-[var(--theme-bg-accent)]'
                      : 'bg-[var(--theme-bg-secondary)] hover:bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-secondary)] border-[var(--theme-border-secondary)]'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-[var(--theme-border-secondary)]">
          <label className="text-xs font-medium text-[var(--theme-text-secondary)] block">
            {t('mapsLocationCoordinates')}
          </label>

          <div>
            <label htmlFor={`${fieldId}-name`} className="text-xs text-[var(--theme-text-secondary)] mb-1 block">
              {t('mapsLocationName')}
            </label>
            <input
              id={`${fieldId}-name`}
              type="text"
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              placeholder={t('mapsLocationPlaceholder')}
              className={locationInputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${fieldId}-latitude`} className="text-xs text-[var(--theme-text-secondary)] mb-1 block">
                {t('mapsLocationLatitude')}
              </label>
              <input
                id={`${fieldId}-latitude`}
                type="number"
                step="any"
                min="-90"
                max="90"
                inputMode="decimal"
                aria-invalid={latitudeError ? true : undefined}
                aria-describedby={latitudeError ? `${fieldId}-latitude-error` : undefined}
                value={draftLat}
                onChange={(event) => setDraftLat(event.target.value)}
                placeholder="39.9042"
                className={locationInputClass}
              />
              {latitudeError && (
                <p id={`${fieldId}-latitude-error`} className="mt-1 text-xs text-[var(--theme-text-danger)]">
                  {latitudeError}
                </p>
              )}
            </div>
            <div>
              <label htmlFor={`${fieldId}-longitude`} className="text-xs text-[var(--theme-text-secondary)] mb-1 block">
                {t('mapsLocationLongitude')}
              </label>
              <input
                id={`${fieldId}-longitude`}
                type="number"
                step="any"
                min="-180"
                max="180"
                inputMode="decimal"
                aria-invalid={longitudeError ? true : undefined}
                aria-describedby={longitudeError ? `${fieldId}-longitude-error` : undefined}
                value={draftLng}
                onChange={(event) => setDraftLng(event.target.value)}
                placeholder="116.4074"
                className={locationInputClass}
              />
              {longitudeError && (
                <p id={`${fieldId}-longitude-error`} className="mt-1 text-xs text-[var(--theme-text-danger)]">
                  {longitudeError}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="pt-2">
          <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--theme-text-secondary)] select-none">
            <input
              type="checkbox"
              checked={setAsDefault}
              onChange={(event) => setSetAsDefault(event.target.checked)}
              className="rounded border-[var(--theme-border-secondary)] text-[var(--theme-bg-accent)] focus:ring-0"
            />
            <span>{t('mapsLocationSetDefault')}</span>
          </label>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--theme-border-secondary)]/60 px-4 py-2.5 sm:px-5">
        <button
          type="button"
          onClick={handleClear}
          className={`min-h-9 rounded-lg px-2 text-xs text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
        >
          {t('mapsLocationClear')}
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className={`min-h-9 rounded-lg px-3 text-xs font-medium text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canApply}
            className={`min-h-9 cursor-pointer rounded-lg bg-[var(--theme-bg-accent)] px-4 text-xs font-medium text-[var(--theme-text-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
          >
            {t('mapsLocationApply')}
          </button>
        </div>
      </div>
    </Modal>
  );
};
