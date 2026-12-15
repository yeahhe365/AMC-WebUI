import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { Modal } from '@/components/shared/Modal';
import { ChatInputFileModals } from './ChatInputFileModals';

vi.mock('@/components/modals/TokenCountModal', () => ({
  TokenCountModal: ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => (
    <Modal isOpen={isOpen} onClose={onClose}>
      Token counter
    </Modal>
  ),
}));

it('allows the token counter to animate out and reopen after a deferred first mount', async () => {
  const props = {
    configuringFile: null,
    setConfiguringFile: vi.fn(),
    setShowTokenModal: vi.fn(),
    previewFile: null,
    onClosePreview: vi.fn(),
    inputText: '',
    selectedFiles: [],
    appSettings: DEFAULT_APP_SETTINGS,
    availableModels: [],
    currentModelId: DEFAULT_APP_SETTINGS.modelId,
    isGemini3: false,
    onSaveFileConfig: vi.fn(),
    previewNavigation: { handlePrevImage: vi.fn(), handleNextImage: vi.fn(), currentImageIndex: -1, inputImages: [] },
  };
  const view = render(<ChatInputFileModals {...props} showTokenModal={false} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  view.rerender(<ChatInputFileModals {...props} showTokenModal />);
  await act(() => vi.dynamicImportSettled());
  const dialog = screen.getByRole('dialog');

  view.rerender(<ChatInputFileModals {...props} showTokenModal={false} />);
  expect(dialog).toHaveClass('modal-exit-animation');
  fireEvent.animationEnd(dialog);
  expect(screen.queryByRole('dialog')).toBeNull();

  view.rerender(<ChatInputFileModals {...props} showTokenModal />);
  expect(screen.getByRole('dialog')).toHaveClass('modal-enter-animation');
});
