import { act, fireEvent } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useChatStore } from '@/stores/chatStore';
import { renderWithProviders } from '@/test/render/providerRenderer';
import { TranscriptSearchBar } from './TranscriptSearchBar';
import { useTranscriptSearch } from './hooks/useTranscriptSearch';

function SearchResults() {
  const search = useTranscriptSearch({
    messages: [{ id: 'message', role: 'user', content: 'first match, second match', timestamp: new Date() }],
    scroller: null,
    scrollToMessage: vi.fn(),
    userMessageCollapse: { expandedUserMessageKeys: new Set(), onToggleUserMessageExpanded: vi.fn() },
    chatInputHeight: 0,
  });
  return search && <TranscriptSearchBar {...search} scroller={null} />;
}

it('restores keyboard navigation when the same query is selected again', () => {
  useChatStore.setState({ searchTarget: { query: 'match' } });
  const { getByRole } = renderWithProviders(<SearchResults />, { language: 'en' });
  const navigation = getByRole('navigation');
  expect(navigation).toHaveFocus();
  const next = getByRole('button', { name: 'Next match' });
  next.focus();
  fireEvent.click(next);
  expect(getByRole('status')).toHaveTextContent('2 / 2');
  expect(next).toHaveFocus();

  act(() => useChatStore.setState({ searchTarget: { query: 'match' } }));
  expect(getByRole('status')).toHaveTextContent('1 / 2');
  expect(navigation).toHaveFocus();
  fireEvent.keyDown(navigation, { key: 'ArrowDown' });
  expect(getByRole('status')).toHaveTextContent('2 / 2');
  fireEvent.keyDown(navigation, { key: 'Escape' });
  expect(navigation).not.toBeInTheDocument();
});
