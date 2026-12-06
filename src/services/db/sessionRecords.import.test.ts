import { Blob as NodeBlob } from 'node:buffer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSavedChatSession } from '@/test/data/factories';
import { DB_NAME } from './dbSchema';
import { dbService } from './dbService';

vi.unmock('./dbService');

const group = { id: 'imported-group', title: 'Imported group', timestamp: 1 };

const sessionWithAttachment = (sessionId: string, fileId: string) =>
  createSavedChatSession({
    id: sessionId,
    groupId: group.id,
    messages: [
      {
        id: 'message',
        role: 'user',
        content: 'Attachment',
        timestamp: new Date(1),
        files: [{ id: fileId, name: 'notes.txt', type: 'text/plain', size: 5, rawFile: new Blob(['hello']) }],
      },
    ],
  });

describe('history import transactions', () => {
  beforeEach(async () => {
    vi.stubGlobal('Blob', NodeBlob);
    await dbService.clearAllData();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('commits empty sessions, groups, and attachment payloads for a fresh database connection', async () => {
    const empty = createSavedChatSession({ id: 'empty', messages: [], groupId: group.id });
    await dbService.importChatHistory([sessionWithAttachment('attached', 'new-file'), empty], [group]);

    const reopened = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const tx = reopened.transaction(['sessions', 'session_metadata', 'files', 'groups']);
      const read = (store: string, id: string) =>
        new Promise((resolve, reject) => {
          const request = tx.objectStore(store).get(id);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      const [emptyRecord, metadata, file, importedGroup] = await Promise.all([
        read('sessions', 'empty'),
        read('session_metadata', 'attached'),
        read('files', 'new-file'),
        read('groups', group.id),
      ]);
      expect(emptyRecord).toEqual(empty);
      expect(metadata).toMatchObject({ id: 'attached', messages: [] });
      expect(file).toMatchObject({ sessionId: 'attached', rawFile: expect.any(Blob) });
      expect(importedGroup).toEqual(group);
    } finally {
      reopened.close();
    }
  });

  it('keeps the first copy on retries and concurrent imports', async () => {
    const first = createSavedChatSession({ id: 'same-id', title: 'First', messages: [] });
    const duplicate = { ...first, title: 'Duplicate' };
    const results = await Promise.all([
      dbService.importChatHistory([first, duplicate], [group]),
      dbService.importChatHistory([duplicate], [{ ...group, title: 'Duplicate' }]),
    ]);

    expect(results.map(({ sessions }) => sessions.length).sort()).toEqual([0, 1]);
    expect(await dbService.getAllGroups()).toEqual([group]);
    expect(await dbService.getSession(first.id)).toEqual(first);
  });

  it('returns body excerpts from full records when sidebars load metadata only', async () => {
    const bodyMatch = createSavedChatSession({
      id: 'body-match',
      title: 'Planning',
      messages: [{ id: 'message', role: 'user', content: 'Meet at the east station exit.', timestamp: new Date(1) }],
    });
    const titleMatch = createSavedChatSession({ id: 'title-match', title: 'Station routes', messages: [] });
    await dbService.importChatHistory([bodyMatch, titleMatch], []);

    expect((await dbService.getAllSessionMetadata()).find(({ id }) => id === bodyMatch.id)?.messages).toEqual([]);
    expect(await dbService.searchSessions('station')).toEqual(
      new Map([
        [bodyMatch.id, 'Meet at the east station exit.'],
        [titleMatch.id, null],
      ]),
    );
    expect(await dbService.searchSessions('missing')).toEqual(new Map());
  });

  it('rolls back the whole batch when storing an attachment fails', async () => {
    await dbService.saveSession(sessionWithAttachment('existing', 'file-in-use'));
    const empty = createSavedChatSession({ id: 'new-empty', messages: [] });

    await expect(
      dbService.importChatHistory([empty, sessionWithAttachment('new-session', 'file-in-use')], [group]),
    ).rejects.toBeDefined();

    expect((await dbService.getAllSessionMetadata()).map(({ id }) => id)).toEqual(['existing']);
    const existing = await dbService.getSession('existing');
    expect(await existing?.messages[0].files?.[0].rawFile?.text()).toBe('hello');
    expect(await dbService.getAllGroups()).toEqual([]);
  });
});
