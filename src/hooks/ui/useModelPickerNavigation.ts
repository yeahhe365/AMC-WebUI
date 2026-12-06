import { useListboxNavigation } from './useListboxNavigation';
import type { ModelCatalogEntry } from '@/utils/model/modelCatalog';

export function useModelPickerNavigation(
  entries: ModelCatalogEntry[],
  isSelected: (entry: ModelCatalogEntry) => boolean,
  onSelect: (entry: ModelCatalogEntry) => void,
  initiallyOpen = false,
) {
  const selectableIndexes = entries.flatMap((entry, index) => (entry.model.unavailable ? [] : [index]));
  const first = selectableIndexes[0] ?? -1;
  const last = selectableIndexes.at(-1) ?? -1;
  const selected = selectableIndexes.find((index) => isSelected(entries[index]));

  return useListboxNavigation({
    initiallyOpen,
    getInitialActiveIndex: () => selected ?? first,
    getRelativeActiveIndex: (currentIndex, direction) => {
      if (selectableIndexes.length === 0) return -1;
      const position = selectableIndexes.indexOf(currentIndex);
      if (position === -1) return direction === 1 ? first : last;
      return selectableIndexes[(position + direction + selectableIndexes.length) % selectableIndexes.length];
    },
    getFirstActiveIndex: () => first,
    getLastActiveIndex: () => last,
    onSelectActiveIndex: (index) => {
      const entry = entries[index === -1 ? first : index];
      if (entry && !entry.model.unavailable) onSelect(entry);
    },
  });
}
