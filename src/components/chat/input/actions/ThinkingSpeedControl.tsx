import React, { useCallback, useRef } from 'react';
import { Check, ChevronDown, Gauge, RotateCcw } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import { useChatInputContext } from '@/components/chat/input/ChatInputContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIndicator,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';
import { FOCUS_VISIBLE_RING_INPUT_OFFSET_CLASS } from '@/constants/focusClasses';
import { getCachedModelCapabilities } from '@/stores/modelCapabilitiesStore';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import {
  getDefaultThinkingLevelForModel,
  isReasoningModel,
  normalizeThinkingLevelForModel,
} from '@/utils/model/modelCapabilities';
import {
  getGeminiThinkingLevels,
  resolveChatThinkingLevel,
  resolveGemmaThinkingLevel,
  THINKING_LEVEL_LABEL_KEYS,
} from '@/utils/model/modelThinkingSettings';
import { resolveChatApiRoute } from '@/utils/chat/chatApiRoute';
import type { ThinkingLevel } from '@/types';

const LEVEL_FALLBACK: Record<ThinkingLevel, string> = {
  NONE: 'Off',
  MINIMAL: 'Minimal',
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  XHIGH: 'Extra High',
  MAX: 'Max',
};

const WHEEL_STEP_THRESHOLD = 40;
const WHEEL_IDLE_RESET_MS = 120;

function useWheelStep(index: number, max: number, onLevelChange: (index: number) => void) {
  const wheelDelta = useRef(0);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleWheel = useCallback(
    (event: WheelEvent) => {
      const menu = event.currentTarget as HTMLDivElement;
      // In short viewports the wheel needs to scroll the overflowing options.
      if (menu.scrollHeight > menu.clientHeight || event.ctrlKey || event.metaKey || event.deltaY === 0) return;

      const delta =
        event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : Math.sign(event.deltaY) * WHEEL_STEP_THRESHOLD;
      const next = Math.min(Math.max(index - Math.sign(delta), 0), max);
      if (next === index) {
        wheelDelta.current = 0;
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      if (Math.sign(wheelDelta.current) !== Math.sign(delta)) wheelDelta.current = 0;
      wheelDelta.current += delta;
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => {
        wheelDelta.current = 0;
      }, WHEEL_IDLE_RESET_MS);

      if (Math.abs(wheelDelta.current) < WHEEL_STEP_THRESHOLD) return;
      wheelDelta.current = 0;
      onLevelChange(next);
    },
    [index, max, onLevelChange],
  );

  return useCallback(
    (menu: HTMLDivElement | null) => {
      if (!menu) return;
      menu.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        menu.removeEventListener('wheel', handleWheel);
        if (resetTimer.current) clearTimeout(resetTimer.current);
        resetTimer.current = null;
        wheelDelta.current = 0;
      };
    },
    [handleWheel],
  );
}

interface ThinkingLevelMenuProps {
  levels: ThinkingLevel[];
  selectedIndex: number;
  defaultLevel: ThinkingLevel;
  onLevelChange: (index: number) => void;
  onResetLevel?: () => void;
}

function ThinkingLevelMenu({
  levels,
  selectedIndex,
  defaultLevel,
  onLevelChange,
  onResetLevel,
}: ThinkingLevelMenuProps) {
  const { t } = useI18n();
  const { document: targetDocument } = useWindowContext();
  const wheelTargetRef = useWheelStep(selectedIndex, levels.length - 1, onLevelChange);
  const intensityLabel = t('thinkingIntensity');
  const selectedLevel = levels[selectedIndex];

  const levelLabel = (level: ThinkingLevel) => {
    const key = THINKING_LEVEL_LABEL_KEYS[level];
    const label = t(key);
    return label && label !== key ? label : LEVEL_FALLBACK[level];
  };
  const selectedLabel = levelLabel(selectedLevel);

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={`inline-flex h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-transparent px-2 text-xs font-medium whitespace-nowrap text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] data-[state=open]:border-[var(--theme-border-secondary)] data-[state=open]:bg-[var(--theme-bg-tertiary)] data-[state=open]:text-[var(--theme-text-primary)] @max-[27rem]/composer:gap-1 @max-[27rem]/composer:px-1 ${FOCUS_VISIBLE_RING_INPUT_OFFSET_CLASS}`}
          aria-label={`${intensityLabel} · ${selectedLabel}`}
          title={`${intensityLabel} · ${selectedLabel}`}
        >
          <Gauge
            size={15}
            strokeWidth={2}
            className="shrink-0 @max-[24rem]/composer:size-5 @min-[24rem]/composer:@max-[27rem]/composer:hidden"
            aria-hidden="true"
          />
          <span className="@max-[24rem]/composer:hidden">{selectedLabel}</span>
          <ChevronDown
            size={12}
            strokeWidth={2}
            className="shrink-0 opacity-65 @max-[27rem]/composer:hidden"
            aria-hidden="true"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        ref={wheelTargetRef}
        portalContainer={targetDocument.body}
        side="top"
        align="end"
        sideOffset={7}
        className="custom-scrollbar max-h-[var(--radix-dropdown-menu-content-available-height)] w-44 max-w-[var(--radix-dropdown-menu-content-available-width)] !overflow-y-auto overscroll-contain !shadow-premium"
        aria-label={intensityLabel}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
        onPaste={(event) => event.stopPropagation()}
      >
        <DropdownMenuLabel className="px-2.5 pt-1.5 pb-1 text-micro font-medium text-[var(--theme-text-secondary)]">
          {intensityLabel}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={selectedLevel}>
          {levels.map((level, index) => {
            const label = levelLabel(level);
            return (
              <DropdownMenuRadioItem
                key={level}
                value={level}
                textValue={label}
                onSelect={() => onLevelChange(index)}
                className="grid min-h-10 cursor-pointer grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-2 rounded-lg px-2.5 py-1.5 text-body-sm leading-tight text-[var(--theme-text-primary)] transition-colors select-none outline-none data-[highlighted]:bg-[var(--theme-bg-tertiary)] data-[state=checked]:bg-[var(--theme-bg-accent)]/10 data-[state=checked]:font-semibold data-[state=checked]:text-[var(--theme-text-link)] data-[state=checked]:data-[highlighted]:bg-[var(--theme-bg-accent)]/15 pointer-fine:min-h-8"
              >
                <span>{label}</span>
                <span className="text-nano font-medium text-[var(--theme-text-secondary)]">
                  {level === defaultLevel && t('thinkingDefault')}
                </span>
                <DropdownMenuItemIndicator className="col-start-3 justify-self-end">
                  <Check size={15} strokeWidth={2} aria-hidden="true" />
                </DropdownMenuItemIndicator>
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
        {onResetLevel && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onResetLevel}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('thinkingUseModelDefault')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const ThinkingSpeedControl: React.FC = () => {
  const { chatInput } = useChatInputContext();
  const { appSettings, currentChatSettings, setCurrentChatSettings } = chatInput;
  const { modelId } = currentChatSettings;
  const isGemini = resolveChatApiRoute(appSettings, currentChatSettings).apiMode === 'gemini-native';
  const modelDefault = useModelPreferencesStore((state) =>
    isGemini ? state.customModels?.find((model) => model.id === modelId)?.parameters?.thinkingLevel : undefined,
  );
  const caps = getCachedModelCapabilities(modelId);
  const levels: ThinkingLevel[] = isReasoningModel(modelId)
    ? ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH', 'XHIGH', 'MAX']
    : getGeminiThinkingLevels(modelId, caps);
  if (!levels.length || caps.isTtsModel) return null;

  const defaultLevel = modelDefault
    ? normalizeThinkingLevelForModel(modelId, modelDefault)
    : getDefaultThinkingLevelForModel(modelId);
  const resolvedLevel = resolveChatThinkingLevel(currentChatSettings, modelDefault);
  const thinkingLevel = isGemini
    ? caps.isGemmaModel
      ? resolveGemmaThinkingLevel(resolvedLevel, currentChatSettings.showThoughts)
      : normalizeThinkingLevelForModel(modelId, resolvedLevel)
    : (resolvedLevel ?? 'HIGH');
  const currentIndex = levels.indexOf(thinkingLevel);
  const selectedIndex = currentIndex >= 0 ? currentIndex : levels.indexOf('HIGH');

  const handleLevelChange = (index: number) => {
    const next = levels[index];
    if (next) setCurrentChatSettings((previous) => ({ ...previous, thinkingLevel: next, thinkingLevelOverride: true }));
  };

  const resetToModelDefault = () =>
    setCurrentChatSettings((previous) => ({
      ...previous,
      thinkingLevel: modelDefault,
      thinkingLevelOverride: undefined,
    }));

  return (
    <ThinkingLevelMenu
      levels={levels}
      selectedIndex={selectedIndex}
      defaultLevel={defaultLevel}
      onLevelChange={handleLevelChange}
      onResetLevel={modelDefault && currentChatSettings.thinkingLevelOverride ? resetToModelDefault : undefined}
    />
  );
};
