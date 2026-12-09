import { Select } from '@/components/shared/Select';
import { useI18n } from '@/contexts/I18nContext';
import type { NanoBanana3Mode } from '@/types';

interface NanoBanana3ModeSelectorProps {
  mode?: NanoBanana3Mode;
  onChange: (mode: NanoBanana3Mode) => void;
}

export default function NanoBanana3ModeSelector({ mode, onChange }: NanoBanana3ModeSelectorProps) {
  const { t } = useI18n();

  return (
    <Select
      id="nano-banana-3-mode"
      label={t('nanoBanana3Mode')}
      hideLabel
      value={mode ?? 'standard'}
      onChange={(event) => onChange(event.target.value as NanoBanana3Mode)}
      size="compact"
      direction="up"
      className="mb-0"
      wrapperClassName="relative min-w-[8rem]"
    >
      <option value="standard">{t('nanoBanana3Standard')}</option>
      <option value="transparent">{t('nanoBanana3Transparent')}</option>
      <option value="svg">{t('nanoBanana3Svg')}</option>
      <option value="mask">{t('nanoBanana3Mask')}</option>
    </Select>
  );
}
