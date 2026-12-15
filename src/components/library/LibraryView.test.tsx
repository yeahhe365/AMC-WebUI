import { act } from 'react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { setupStoreStateReset } from '@/test/stores/reset';
import { useChatStore } from '@/stores/chatStore';
import { useUIStore } from '@/stores/uiStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { dbService } from '@/services/db/dbService';
import { LibraryView } from './LibraryView';
import type { LibraryItem, SavedChatSession } from '@/types';

describe('LibraryView', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });
  setupStoreStateReset();

  const mockSession: SavedChatSession = {
    id: 'session-1',
    title: 'Q3 Financial Review',
    timestamp: 1700000000000,
    settings: {} as SavedChatSession['settings'],
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content: 'Analyze these files',
        timestamp: new Date(1700000000000),
        files: [
          {
            id: 'file-pdf-1',
            name: 'quarterly_report.pdf',
            type: 'application/pdf',
            size: 204800,
          },
          {
            id: 'file-img-1',
            name: 'revenue_graph.png',
            type: 'image/png',
            size: 10240,
            dataUrl: 'data:image/png;base64,mockpng',
          },
          {
            id: 'file-vid-1',
            name: 'demo_video.mp4',
            type: 'video/mp4',
            size: 512000,
            dataUrl: 'blob:http://localhost/demo.mp4',
          },
        ],
      },
    ],
  };

  const mockStandalone: LibraryItem[] = [
    {
      id: 'standalone-notes',
      name: 'meeting_notes.md',
      type: 'text/markdown',
      size: 1024,
      timestamp: 1700005000000,
      textContent: '# Meeting Notes',
      source: 'uploaded',
      isStandalone: true,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(dbService, 'getStandaloneLibraryFiles').mockResolvedValue([]);
    vi.spyOn(dbService, 'getAllHistoricalSessionFiles').mockResolvedValue([]);
    vi.spyOn(dbService, 'getDeletedLibraryFileIds').mockResolvedValue([]);
    vi.spyOn(dbService, 'addDeletedLibraryFileIds').mockResolvedValue(undefined);
    vi.spyOn(dbService, 'addStandaloneLibraryFiles').mockResolvedValue(undefined);
    vi.spyOn(dbService, 'deleteStandaloneLibraryFiles').mockResolvedValue(undefined);
    vi.spyOn(dbService, 'deleteFilesFromSessions').mockResolvedValue(undefined);
    vi.spyOn(dbService, 'fetchLibraryFileBlob').mockResolvedValue(new Blob(['test']));
    useChatStore.setState({ savedSessions: [] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders empty state when there are no files', async () => {
    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    expect(screen.getByRole('heading', { name: /Add your first file/i })).toBeInTheDocument();
  });

  it('renders list of items from both session and standalone files', async () => {
    vi.spyOn(dbService, 'getStandaloneLibraryFiles').mockResolvedValue(mockStandalone);
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    expect(screen.getByText('quarterly_report.pdf')).toBeInTheDocument();
    expect(screen.getByText('revenue_graph.png')).toBeInTheDocument();
    expect(screen.getByText('meeting_notes.md')).toBeInTheDocument();
    expect(screen.getAllByText(/Q3 Financial Review/).length).toBeGreaterThan(0);
  });

  it('switches between list view and grid view', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    expect(screen.getByRole('table')).toBeInTheDocument();

    const gridBtn = screen.getByLabelText(/Grid view/i);
    await act(async () => {
      fireEvent.click(gridBtn);
    });

    expect(useLibraryStore.getState().viewMode).toBe('grid');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('quarterly_report.pdf')).toBeInTheDocument();
  });

  it('filters items by search query', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    expect(screen.getByText('quarterly_report.pdf')).toBeInTheDocument();
    expect(screen.getByText('revenue_graph.png')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search/i);
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'revenue' } });
    });

    expect(screen.getByText('revenue_graph.png')).toBeInTheDocument();
    expect(screen.queryByText('quarterly_report.pdf')).not.toBeInTheDocument();
  });

  it('filters items by file extension search query', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    const searchInput = screen.getByPlaceholderText(/Search/i);
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: '.png' } });
    });

    expect(screen.getByText('revenue_graph.png')).toBeInTheDocument();
    expect(screen.queryByText('quarterly_report.pdf')).not.toBeInTheDocument();
    expect(screen.queryByText('demo_video.mp4')).not.toBeInTheDocument();
  });

  it.each(['list', 'grid'] as const)(
    'resets %s scroll on search and sorting but keeps it on selection',
    async (viewMode) => {
      useChatStore.setState({ savedSessions: [mockSession] });
      useLibraryStore.setState({ viewMode });
      await act(async () => {
        renderer.root.render(<LibraryView />);
      });

      const file = screen.getByLabelText('Select quarterly_report.pdf');
      const scroller = file.closest<HTMLElement>('.overflow-y-auto')!;
      scroller.scrollTop = 650;
      act(() => {
        fireEvent.click(file);
      });
      expect(scroller.scrollTop).toBe(650);

      act(() => {
        fireEvent.change(screen.getByPlaceholderText(/Search/i), { target: { value: 'Q3' } });
      });
      expect(scroller.scrollTop).toBe(0);
      scroller.scrollTop = 240;
      act(() => useLibraryStore.getState().setSortOption('size_asc'));
      expect(scroller.scrollTop).toBe(0);
    },
  );

  it('selects items and starts a new chat with selected files', async () => {
    const onNewChat = vi.fn();
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView onNewChat={onNewChat} />);
      await Promise.resolve();
    });

    const fileCheckbox = screen.getByLabelText('Select quarterly_report.pdf');
    await act(async () => {
      fireEvent.click(fileCheckbox);
    });

    expect(useLibraryStore.getState().selectedFileIds.size).toBe(1);
    expect(screen.getByText(/1 selected/i)).toBeInTheDocument();

    const startChatButtons = screen.getAllByRole('button', { name: /Start chat/i });
    await act(async () => {
      fireEvent.click(startChatButtons[0]);
    });

    expect(onNewChat).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ name: 'quarterly_report.pdf' })]),
    );
    expect(useChatStore.getState().selectedFiles.length).toBe(1);
    expect(useUIStore.getState().activeView).toBe('chat');
  });

  it('starts chat with an individual item through the grid card action menu', async () => {
    const onNewChat = vi.fn();
    useChatStore.setState({ savedSessions: [mockSession] });
    useLibraryStore.setState({ viewMode: 'grid' });

    await act(async () => {
      renderer.root.render(<LibraryView onNewChat={onNewChat} />);
      await Promise.resolve();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Actions for quarterly_report.pdf' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /Start chat/i }));
    });

    expect(onNewChat).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ name: 'quarterly_report.pdf' })]),
    );
    expect(useChatStore.getState().selectedFiles.length).toBe(1);
    expect(useUIStore.getState().activeView).toBe('chat');
  });

  it('jumps to session when session title link is clicked', async () => {
    const onSelectSession = vi.fn();
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView onSelectSession={onSelectSession} />);
      await Promise.resolve();
    });

    const sessionLinks = screen.getAllByText(/Q3 Financial Review/);
    await act(async () => {
      fireEvent.click(sessionLinks[0]);
    });

    expect(onSelectSession).toHaveBeenCalledWith('session-1');
    expect(useUIStore.getState().activeView).toBe('chat');
  });

  it('triggers onClose when close button is clicked', async () => {
    const onClose = vi.fn();

    await act(async () => {
      renderer.root.render(<LibraryView onClose={onClose} />);
      await Promise.resolve();
    });

    const backBtn = screen.getByLabelText('Back');
    await act(async () => {
      fireEvent.click(backBtn);
    });

    expect(onClose).toHaveBeenCalled();
  });

  it('renders video thumbnail for video library items in grid view and badge in list view', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });
    useLibraryStore.setState({ viewMode: 'grid' });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    expect(screen.getByText('demo_video.mp4')).toBeInTheDocument();
    const videoElement = document.querySelector('video');
    expect(videoElement).toBeInTheDocument();
    expect(videoElement).toHaveAttribute('src', 'blob:http://localhost/demo.mp4#t=0.1');

    // Switch to list view: video element is not mounted to conserve decoders
    act(() => {
      useLibraryStore.setState({ viewMode: 'list' });
    });
    expect(document.querySelector('video')).toBeNull();
  });

  it('filters items when clicking Audio and Video tabs', async () => {
    const sessionWithAudioAndVideo: SavedChatSession = {
      ...mockSession,
      messages: [
        {
          id: 'msg-media',
          role: 'user',
          content: 'media',
          timestamp: new Date(1700000000000),
          files: [
            { id: 'f-audio', name: 'podcast.mp3', type: 'audio/mp3', size: 1000 },
            { id: 'f-video', name: 'movie.mp4', type: 'video/mp4', size: 2000 },
            { id: 'f-doc', name: 'readme.txt', type: 'text/plain', size: 500 },
          ],
        },
      ],
    };

    useChatStore.setState({ savedSessions: [sessionWithAudioAndVideo] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    expect(screen.getByText('podcast.mp3')).toBeInTheDocument();
    expect(screen.getByText('movie.mp4')).toBeInTheDocument();
    expect(screen.getByText('readme.txt')).toBeInTheDocument();

    // Click Audio tab
    const audioTab = screen.getByRole('button', { name: 'Audio' });
    await act(async () => {
      fireEvent.click(audioTab);
    });

    expect(screen.getByText('podcast.mp3')).toBeInTheDocument();
    expect(screen.queryByText('movie.mp4')).not.toBeInTheDocument();
    expect(screen.queryByText('readme.txt')).not.toBeInTheDocument();

    // Click Video tab
    const videoTab = screen.getByRole('button', { name: 'Video' });
    await act(async () => {
      fireEvent.click(videoTab);
    });

    expect(screen.getByText('movie.mp4')).toBeInTheDocument();
    expect(screen.queryByText('podcast.mp3')).not.toBeInTheDocument();
    expect(screen.queryByText('readme.txt')).not.toBeInTheDocument();
  });

  it('opens advanced filter popover and filters by source and sub-formats', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    const filterBtn = screen.getByRole('button', { name: /filter/i });
    await act(async () => {
      fireEvent.click(filterBtn);
    });

    // Check menu sections
    expect(screen.getByText('Source')).toBeInTheDocument();
    expect(screen.getByText('All sources')).toBeInTheDocument();
    expect(screen.getByText('Uploaded')).toBeInTheDocument();
    expect(screen.getByText('Generated')).toBeInTheDocument();
    expect(screen.getByText('Document Formats')).toBeInTheDocument();
    expect(screen.getByText('PDF')).toBeInTheDocument();
    expect(screen.getByText('Spreadsheet')).toBeInTheDocument();
    expect(screen.getByText('Presentation')).toBeInTheDocument();
    expect(screen.getByText('Sort by')).toBeInTheDocument();

    // Filter by PDF sub-format
    const pdfOption = screen.getByRole('button', { name: 'PDF' });
    await act(async () => {
      fireEvent.click(pdfOption);
    });

    expect(useLibraryStore.getState().fileTypeFilter).toBe('pdf');
    expect(screen.getByText('quarterly_report.pdf')).toBeInTheDocument();
    expect(screen.queryByText('revenue_graph.png')).not.toBeInTheDocument();
    expect(screen.queryByText('demo_video.mp4')).not.toBeInTheDocument();
  });

  it('deletes a session file and saves tombstone to prevent reappearance', async () => {
    let deletedList: string[] = [];
    vi.spyOn(dbService, 'getDeletedLibraryFileIds').mockImplementation(async () => deletedList);
    const addDeletedSpy = vi.spyOn(dbService, 'addDeletedLibraryFileIds').mockImplementation(async (ids) => {
      deletedList = [...deletedList, ...ids];
    });
    const deleteFilesSpy = vi.spyOn(dbService, 'deleteFilesFromSessions').mockResolvedValue(undefined);
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    expect(screen.getByText('quarterly_report.pdf')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Actions for quarterly_report.pdf' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /^delete$/i }));
    });

    // Confirm delete in modal
    const confirmBtn = screen.getByRole('button', { name: /^delete$/i });
    await act(async () => {
      fireEvent.click(confirmBtn);
      await Promise.resolve();
    });

    expect(deleteFilesSpy).toHaveBeenCalledWith(['file-pdf-1']);
    expect(addDeletedSpy).toHaveBeenCalledWith(['file-pdf-1']);
    expect(screen.queryByText('quarterly_report.pdf')).not.toBeInTheDocument();
  });

  it('batch deletes files and cascades deletion across standalone and session storage', async () => {
    const deleteFilesSpy = vi.spyOn(dbService, 'deleteFilesFromSessions').mockResolvedValue(undefined);
    const deleteStandaloneSpy = vi.spyOn(dbService, 'deleteStandaloneLibraryFiles').mockResolvedValue(undefined);

    useChatStore.setState({ savedSessions: [mockSession] });
    useLibraryStore.setState({ selectedFileIds: new Set(['file-pdf-1', 'file-img-1']) });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Selection actions' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /^delete$/i }));
    });

    const confirmBtn = screen.getByRole('button', { name: /^delete$/i });
    await act(async () => {
      fireEvent.click(confirmBtn);
      await Promise.resolve();
    });

    expect(deleteFilesSpy).toHaveBeenCalledWith(expect.arrayContaining(['file-pdf-1', 'file-img-1']));
    expect(deleteStandaloneSpy).toHaveBeenCalledWith(expect.arrayContaining(['file-pdf-1', 'file-img-1']));
  });

  it('clears selection when Deselect all button is clicked in toolbar', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });
    useLibraryStore.setState({ selectedFileIds: new Set(['file-pdf-1', 'file-img-1']) });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    const deselectBtn = screen.getByRole('button', { name: /Deselect all/i });
    expect(deselectBtn).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(deselectBtn);
    });

    expect(useLibraryStore.getState().selectedFileIds.size).toBe(0);
  });

  it('opens YouTube files in new tab instead of triggering raw file download', async () => {
    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const youtubeSession: SavedChatSession = {
      id: 'session-yt',
      title: 'YouTube Chat',
      timestamp: 1000,
      settings: {} as any,
      messages: [
        {
          id: 'msg-yt',
          role: 'user',
          content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          timestamp: new Date(1000),
          files: [
            {
              id: 'file-yt-1',
              name: 'YouTube Video',
              type: 'video/youtube',
              size: 0,
              dataUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            },
          ],
        },
      ],
    };
    useChatStore.setState({ savedSessions: [youtubeSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Actions for YouTube Video' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /^download$/i }));
    });

    expect(windowOpenSpy).toHaveBeenCalledWith(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('selects all filtered files when Select all button is clicked in toolbar', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    // Initially select one item to reveal the toolbar selection controls
    act(() => {
      useLibraryStore.getState().toggleSelectFile('file-pdf-1');
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Selection actions' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /^select all$/i }));
    });

    expect(useLibraryStore.getState().selectedFileIds.size).toBe(3);
    expect(useLibraryStore.getState().selectedFileIds.has('file-pdf-1')).toBe(true);
    expect(useLibraryStore.getState().selectedFileIds.has('file-img-1')).toBe(true);
    expect(useLibraryStore.getState().selectedFileIds.has('file-vid-1')).toBe(true);
  });

  it('extracts textContent when uploading code or json files', async () => {
    let savedItems: LibraryItem[] = [];
    vi.spyOn(dbService, 'addStandaloneLibraryFiles').mockImplementation(async (items) => {
      savedItems = items;
    });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    const input = screen.getByTestId('library-empty-file-input') as HTMLInputElement;
    const jsonFile = new File(['{"theme": "dark", "version": 2}'], 'config.json', {
      type: 'application/json',
    });

    await act(async () => {
      fireEvent.change(input, { target: { files: [jsonFile] } });
      await Promise.resolve();
    });

    expect(savedItems.length).toBe(1);
    expect(savedItems[0].name).toBe('config.json');
    expect(savedItems[0].textContent).toBe('{"theme": "dark", "version": 2}');
    expect(savedItems[0].isStandalone).toBe(true);
  });

  it('opens note editor when New Note option is selected in header', async () => {
    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    // Open dropdown via store
    act(() => {
      useLibraryStore.getState().setIsNewDropdownOpen(true);
    });

    const noteMenuItem = await screen.findByText('New note');
    expect(noteMenuItem).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(noteMenuItem);
    });

    // Editor is dynamically loaded; wait for it to render
    const noteModal = await screen.findByRole('dialog');
    expect(noteModal).toBeInTheDocument();
  });

  it('saves new note with correct MIME type and size based on extension', async () => {
    let savedItems: LibraryItem[] = [];
    vi.spyOn(dbService, 'addStandaloneLibraryFiles').mockImplementation(async (items) => {
      savedItems = items;
    });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    act(() => {
      useLibraryStore.getState().setIsNewDropdownOpen(true);
    });

    const noteMenuItem = await screen.findByText('New note');
    await act(async () => {
      fireEvent.click(noteMenuItem);
    });

    const noteModal = await screen.findByRole('dialog');
    expect(noteModal).toBeInTheDocument();

    const textarea = noteModal.querySelector('textarea')!;
    await act(async () => {
      fireEvent.change(textarea, { target: { value: '{"key": "value"}' } });
    });

    const select = noteModal.querySelector('select')!;
    await act(async () => {
      fireEvent.change(select, { target: { value: '.json' } });
    });

    const filenameInput = noteModal.querySelector('input[type="text"]')!;
    await act(async () => {
      fireEvent.change(filenameInput, { target: { value: 'settings' } });
    });

    const saveBtn = Array.from(noteModal.querySelectorAll('button')).find(
      (b) =>
        b.getAttribute('title') === 'Create file' ||
        b.getAttribute('title') === '创建文件' ||
        b.textContent?.includes('Create'),
    );
    expect(saveBtn).toBeTruthy();

    await act(async () => {
      fireEvent.click(saveBtn!);
      await Promise.resolve();
    });

    expect(savedItems.length).toBe(1);
    expect(savedItems[0].name).toBe('settings.json');
    expect(savedItems[0].type).toBe('application/json');
    expect(savedItems[0].size).toBe(new Blob(['{"key": "value"}']).size);
    expect(savedItems[0].textContent).toBe('{"key": "value"}');
  });

  it('supports Shift+Click range selection across multiple files', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    const row1 = screen.getByLabelText('Select quarterly_report.pdf');
    const row3 = screen.getByLabelText('Select demo_video.mp4');

    // Select first file
    await act(async () => {
      fireEvent.click(row1);
    });
    expect(useLibraryStore.getState().selectedFileIds.size).toBe(1);

    // Shift-click third file to select all 3
    await act(async () => {
      fireEvent.click(row3, { shiftKey: true });
    });
    expect(useLibraryStore.getState().selectedFileIds.size).toBe(3);
  });

  it('supports Cmd/Ctrl+Click on cards or rows to toggle selection without opening preview', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    const reportRow = screen.getByText('quarterly_report.pdf').closest('tr')!;
    await act(async () => {
      fireEvent.click(reportRow, { metaKey: true });
    });

    expect(useLibraryStore.getState().selectedFileIds.size).toBe(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('automatically enters multi-select mode when selectedCount > 0, so normal click toggles selection', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    // Select first item
    act(() => {
      useLibraryStore.getState().toggleSelectFile('file-pdf-1');
    });

    // Now clicking another row without modifiers should toggle its selection instead of previewing
    const imageRow = screen.getByText('revenue_graph.png').closest('tr')!;
    await act(async () => {
      fireEvent.click(imageRow);
    });

    expect(useLibraryStore.getState().selectedFileIds.size).toBe(2);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('supports Cmd+A to select all files and Esc to clear selection via keyboard', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    // Press Cmd+A
    await act(async () => {
      fireEvent.keyDown(window, { key: 'a', metaKey: true });
    });
    expect(useLibraryStore.getState().selectedFileIds.size).toBe(3);

    // Press Escape
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(useLibraryStore.getState().selectedFileIds.size).toBe(0);
  });

  it('inverts selection when Invert selection button is clicked', async () => {
    useChatStore.setState({ savedSessions: [mockSession] });

    await act(async () => {
      renderer.root.render(<LibraryView />);
      await Promise.resolve();
    });

    act(() => {
      useLibraryStore.getState().toggleSelectFile('file-pdf-1');
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Selection actions' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Invert selection' }));
    });

    const selected = useLibraryStore.getState().selectedFileIds;
    expect(selected.size).toBe(2);
    expect(selected.has('file-pdf-1')).toBe(false);
    expect(selected.has('file-img-1')).toBe(true);
    expect(selected.has('file-vid-1')).toBe(true);
  });
});
