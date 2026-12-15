import type { ChatGroup, ChatMessage, PersistedSessionFileRecord, SavedChatSession } from '@/types';
import {
  attachPersistedSessionFiles,
  extractPersistedSessionFileRecords,
  stripSessionFilePayloads,
} from '@/utils/chat/session';
import {
  EMBEDDINGS_STORE,
  FILES_STORE,
  GROUPS_STORE,
  KEY_VALUE_STORE,
  SESSIONS_STORE,
  SESSION_METADATA_STORE,
} from './dbSchema';
import { getAll, getAllKeys, getDb, getItem, putMany, transactionToPromise, withWriteLock } from './indexedDbAccess';
import { getDraftFilesKey } from './draftFileRecords';
import { mapMessageFiles } from '@/utils/chat/messageVariants';
import { extractSearchSnippet } from '@/utils/chat/searchSnippet';
import { releaseManagedObjectUrlsByOwner } from '@/services/objectUrlManager';

const getSessionFileRecords = async (sessionId: string): Promise<PersistedSessionFileRecord[]> => {
  const db = await getDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, 'readonly');
    const index = tx.objectStore(FILES_STORE).index('sessionId');
    const request = index.getAll(sessionId);
    request.onsuccess = () => resolve((request.result as PersistedSessionFileRecord[]) || []);
    request.onerror = () => reject(request.error);
  });
};

export const saveSession = async (session: SavedChatSession): Promise<void> => {
  return withWriteLock(async () => {
    const db = await getDb();
    const hasEmbeddings = db.objectStoreNames.contains(EMBEDDINGS_STORE);
    const hasMetadata = db.objectStoreNames.contains(SESSION_METADATA_STORE);
    const storeNames = [
      SESSIONS_STORE,
      FILES_STORE,
      ...(hasMetadata ? [SESSION_METADATA_STORE] : []),
      ...(hasEmbeddings ? [EMBEDDINGS_STORE] : []),
    ];
    const tx = db.transaction(storeNames, 'readwrite');
    const sessionStore = tx.objectStore(SESSIONS_STORE);
    const metaStore = hasMetadata ? tx.objectStore(SESSION_METADATA_STORE) : null;
    const fileStore = tx.objectStore(FILES_STORE);
    const fileIndex = fileStore.index('sessionId');
    const embeddingsStore = hasEmbeddings ? tx.objectStore(EMBEDDINGS_STORE) : null;

    const sanitizedSession = stripSessionFilePayloads(session);
    const fileRecords = extractPersistedSessionFileRecords(session);
    const nextFileIds = new Set(fileRecords.map((record) => record.id));

    sessionStore.put(sanitizedSession);
    if (metaStore) {
      metaStore.put({ ...sanitizedSession, messages: [] });
    }
    fileRecords.forEach((record) => fileStore.put(record));

    const cleanupRequest = fileIndex.openCursor(IDBKeyRange.only(session.id));
    cleanupRequest.onsuccess = () => {
      const cursor = cleanupRequest.result;
      if (!cursor) {
        return;
      }

      if (!nextFileIds.has(cursor.primaryKey as string)) {
        fileStore.delete(cursor.primaryKey);
        embeddingsStore?.delete(cursor.primaryKey);
      }
      cursor.continue();
    };
    cleanupRequest.onerror = () => {
      tx.abort();
    };

    return transactionToPromise(tx);
  });
};

export const saveManySessionMetadata = async (sessions: SavedChatSession[]): Promise<void> => {
  if (sessions.length === 0) return;
  return withWriteLock(async () => {
    const db = await getDb();
    const hasMetadata = db.objectStoreNames.contains(SESSION_METADATA_STORE);
    const storeNames = [SESSIONS_STORE, ...(hasMetadata ? [SESSION_METADATA_STORE] : [])];
    const tx = db.transaction(storeNames, 'readwrite');
    const sessionStore = tx.objectStore(SESSIONS_STORE);
    const metaStore = hasMetadata ? tx.objectStore(SESSION_METADATA_STORE) : null;

    await Promise.all(
      sessions.map(
        (session) =>
          new Promise<void>((resolve, reject) => {
            const getReq = sessionStore.get(session.id);
            getReq.onsuccess = () => {
              const existing = getReq.result as SavedChatSession | undefined;
              if (!existing) {
                // 权威表里已经没有这条会话了（通常是被另一个标签页删掉）。
                // 这里绝不能像旧实现那样 put 一个 `messages: []` 的零消息壳：
                // 那会让"A 标签删除、B 标签保存一次"把删掉的会话复活成空聊天。
                // 顺手把镜像里可能残留的那一行也清掉。
                metaStore?.delete(session.id);
                resolve();
                return;
              }

              const merged: SavedChatSession = {
                ...existing,
                ...session,
                settings: { ...existing.settings, ...session.settings },
                messages: existing.messages,
              };
              sessionStore.put(merged);
              metaStore?.put({ ...merged, messages: [] });
              resolve();
            };
            getReq.onerror = () => reject(getReq.error);
          }),
      ),
    );

    return transactionToPromise(tx);
  });
};

export const saveSessionMetadata = async (session: SavedChatSession): Promise<void> => {
  return saveManySessionMetadata([session]);
};

export const importChatHistory = async (sessions: SavedChatSession[], groups: ChatGroup[]) => {
  const inserted = { sessions: [] as SavedChatSession[], groups: [] as ChatGroup[] };
  if (sessions.length === 0 && groups.length === 0) return inserted;

  return withWriteLock(async () => {
    const db = await getDb();
    const hasMetadata = db.objectStoreNames.contains(SESSION_METADATA_STORE);
    const storeNames = [SESSIONS_STORE, FILES_STORE, GROUPS_STORE, ...(hasMetadata ? [SESSION_METADATA_STORE] : [])];
    const tx = db.transaction(storeNames, 'readwrite');
    const done = transactionToPromise(tx);
    const sessionStore = tx.objectStore(SESSIONS_STORE);
    const groupStore = tx.objectStore(GROUPS_STORE);
    const fileStore = tx.objectStore(FILES_STORE);
    const metaStore = hasMetadata ? tx.objectStore(SESSION_METADATA_STORE) : null;
    let insertError: unknown;

    // Keep the existence check and insert in the same transaction, including
    // in browsers without Web Locks. The first occurrence in a backup wins.
    const insertMissing = <RecordType extends { id: string }>(
      store: IDBObjectStore,
      records: RecordType[],
      insert: (record: RecordType) => void,
    ) => {
      const seen = new Set<string>();
      for (const record of records) {
        if (seen.has(record.id)) continue;
        seen.add(record.id);
        const lookup = store.getKey(record.id);
        lookup.onsuccess = () => {
          if (lookup.result !== undefined) return;
          try {
            insert(record);
          } catch (error) {
            insertError = error;
            tx.abort();
          }
        };
      }
    };

    insertMissing(sessionStore, sessions, (session) => {
      const sanitized = stripSessionFilePayloads(session);
      sessionStore.add(sanitized);
      metaStore?.put({ ...sanitized, messages: [] });
      for (const file of extractPersistedSessionFileRecords(session)) fileStore.add(file);
      inserted.sessions.push(session);
    });
    insertMissing(groupStore, groups, (group) => {
      groupStore.add(group);
      inserted.groups.push(group);
    });

    await done.catch((error) => {
      throw insertError ?? error ?? new Error('History import transaction was aborted.');
    });
    return inserted;
  });
};

export const setAllSessions = async (sessions: SavedChatSession[]): Promise<void> => {
  return withWriteLock(async () => {
    const db = await getDb();
    const hasEmbeddings = db.objectStoreNames.contains(EMBEDDINGS_STORE);
    const hasMetadata = db.objectStoreNames.contains(SESSION_METADATA_STORE);
    const storeNames = [
      SESSIONS_STORE,
      FILES_STORE,
      ...(hasMetadata ? [SESSION_METADATA_STORE] : []),
      ...(hasEmbeddings ? [EMBEDDINGS_STORE] : []),
    ];
    const tx = db.transaction(storeNames, 'readwrite');
    const sessionStore = tx.objectStore(SESSIONS_STORE);
    const metaStore = hasMetadata ? tx.objectStore(SESSION_METADATA_STORE) : null;
    const fileStore = tx.objectStore(FILES_STORE);
    const embeddingsStore = hasEmbeddings ? tx.objectStore(EMBEDDINGS_STORE) : null;

    sessionStore.clear();
    metaStore?.clear();
    fileStore.clear();

    const retainedSessionIds = new Set<string>(sessions.map((session) => session.id));
    const retainedFileIds = new Set<string>();

    sessions.forEach((session) => {
      const sanitized = stripSessionFilePayloads(session);
      sessionStore.put(sanitized);
      metaStore?.put({ ...sanitized, messages: [] });
      extractPersistedSessionFileRecords(session).forEach((record) => {
        retainedFileIds.add(record.id);
        fileStore.put(record);
      });
    });

    if (embeddingsStore) {
      const cursorRequest = embeddingsStore.openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) return;
        const item = cursor.value as { id?: string; sessionId?: string };
        if (item?.sessionId && !retainedSessionIds.has(item.sessionId)) {
          cursor.delete();
        } else if (item?.id && item?.sessionId && !retainedFileIds.has(item.id)) {
          cursor.delete();
        }
        cursor.continue();
      };
      cursorRequest.onerror = () => {
        tx.abort();
      };
    }

    return transactionToPromise(tx);
  });
};

export const deleteSession = async (id: string): Promise<void> => {
  return withWriteLock(async () => {
    releaseManagedObjectUrlsByOwner(`draft:${id}`);
    releaseManagedObjectUrlsByOwner(`session:${id}`);
    const db = await getDb();
    const hasEmbeddings = db.objectStoreNames.contains(EMBEDDINGS_STORE);
    const hasMetadata = db.objectStoreNames.contains(SESSION_METADATA_STORE);
    const storeNames = [
      SESSIONS_STORE,
      FILES_STORE,
      KEY_VALUE_STORE,
      ...(hasMetadata ? [SESSION_METADATA_STORE] : []),
      ...(hasEmbeddings ? [EMBEDDINGS_STORE] : []),
    ];
    const tx = db.transaction(storeNames, 'readwrite');
    const sessionStore = tx.objectStore(SESSIONS_STORE);
    const metaStore = hasMetadata ? tx.objectStore(SESSION_METADATA_STORE) : null;
    const fileStore = tx.objectStore(FILES_STORE);
    const kvStore = tx.objectStore(KEY_VALUE_STORE);
    const fileIndex = fileStore.index('sessionId');
    const embeddingsStore = hasEmbeddings ? tx.objectStore(EMBEDDINGS_STORE) : null;

    sessionStore.delete(id);
    metaStore?.delete(id);
    kvStore.delete(getDraftFilesKey(id));

    const cleanupRequest = fileIndex.openCursor(IDBKeyRange.only(id));
    cleanupRequest.onsuccess = () => {
      const cursor = cleanupRequest.result;
      if (!cursor) {
        return;
      }

      fileStore.delete(cursor.primaryKey);
      embeddingsStore?.delete(cursor.primaryKey);
      cursor.continue();
    };
    cleanupRequest.onerror = () => {
      tx.abort();
    };

    return transactionToPromise(tx);
  });
};

const messageHasFiles = (message: ChatMessage): boolean =>
  Boolean(message.files?.length || message.variants?.some(messageHasFiles));

const hydrateStoredSession = async (session: SavedChatSession): Promise<SavedChatSession> => {
  if (!session.messages.some(messageHasFiles)) return session;

  const persistedRecords = await getSessionFileRecords(session.id);
  const inlineRecords = extractPersistedSessionFileRecords(session);
  const combinedRecords = new Map<string, PersistedSessionFileRecord>();

  persistedRecords.forEach((record) => combinedRecords.set(record.id, record));
  inlineRecords.forEach((record) => combinedRecords.set(record.id, record));

  const hydratedSession = attachPersistedSessionFiles(stripSessionFilePayloads(session), combinedRecords);

  if (inlineRecords.length > 0) {
    await saveSession(hydratedSession);
  }

  return hydratedSession;
};

export const getSession = async (id: string): Promise<SavedChatSession | undefined> => {
  const session = await getItem<SavedChatSession>(SESSIONS_STORE, id);
  return session && hydrateStoredSession(session);
};

/**
 * Lightweight session read for code that only needs the session record (title,
 * titleSource, settings, message *text*) and not the attached file blobs.
 *
 * Unlike getSession this does NOT query FILES_STORE and does NOT hydrate file
 * data onto the messages, so it stays fast even for sessions with many or large
 * attachments. It also skips the inline-file migration write that getSession
 * performs, so the returned session may still carry legacy inline file payloads
 * — callers must not persist it back wholesale.
 */
export const getSessionMetadataOnly = async (id: string): Promise<SavedChatSession | undefined> =>
  getItem<SavedChatSession>(SESSIONS_STORE, id);

export const getAllSessions = async (): Promise<SavedChatSession[]> => {
  const sessions = await getAll<SavedChatSession>(SESSIONS_STORE);
  return Promise.all(sessions.map(hydrateStoredSession));
};

// Legacy databases can contain large message bodies. Discard them one row at a time.
const readMetadataFromSessions = async (db: IDBDatabase): Promise<SavedChatSession[]> => {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSIONS_STORE, 'readonly');
    const store = tx.objectStore(SESSIONS_STORE);
    const request = store.openCursor();
    const results: SavedChatSession[] = [];

    request.onsuccess = (event) => {
      const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
      if (cursor) {
        results.push({ ...cursor.value, messages: [] });
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    request.onerror = () => reject(request.error);
  });
};

/**
 * 把会话清单补进 `session_metadata` 镜像。`putMany` 自带 web 写锁，
 * 不再是唯一一处绕过 `withWriteLock` 的写事务。
 */
const backfillSessionMetadata = (rows: SavedChatSession[]): void => {
  if (rows.length === 0) return;
  void putMany(
    SESSION_METADATA_STORE,
    rows.map((row) => ({ ...row, messages: [] })),
  ).catch(() => {
    // 回填是尽力而为：读路径已经把缺的行直接返回给调用方，这里失败不影响本次展示。
  });
};

/**
 * 读会话清单（侧栏用）。
 *
 * 权威来源始终是 `SESSIONS_STORE`，`session_metadata` 只是为了让这里不必反序列化
 * 全部消息体而存在的镜像。所以：
 * - 镜像**完全为空**（首次升级 v7）→ 整表回填后直接返回权威表内容；
 * - 镜像**部分缺失**（漂移、跨标签页写失败）→ 只补缺的那几条，并把它们一起返回。
 *   旧实现只在"完全为空"时回填，于是只要镜像里有任意一条，缺的会话就永远补不上，
 *   表现为"聊天历史少了几条、怎么重启都不回来"。
 */
export const getAllSessionMetadata = async (): Promise<SavedChatSession[]> => {
  const db = await getDb();
  if (!db.objectStoreNames.contains(SESSION_METADATA_STORE)) {
    return readMetadataFromSessions(db);
  }

  // The mirror has no message bodies, so a single bulk read replaces one cursor event per chat.
  const metadata = await getAll<SavedChatSession>(SESSION_METADATA_STORE);
  for (const row of metadata) {
    if (row.messages?.length !== 0) row.messages = [];
  }

  if (metadata.length === 0) {
    const sessions = await readMetadataFromSessions(db);
    if (sessions.length > 0) {
      backfillSessionMetadata(sessions);
      return sessions;
    }
    return metadata;
  }

  // 只读主键（不含 messages），既能拿到完整会话清单，又不会把整库消息体读进内存。
  const sessionIds = (await getAllKeys(SESSIONS_STORE)).filter((key): key is string => typeof key === 'string');
  const mirroredIds = new Set(metadata.map((entry) => entry.id));
  const missingIds = sessionIds.filter((id) => !mirroredIds.has(id));
  if (missingIds.length === 0) {
    return metadata;
  }

  const recoveredSessions: SavedChatSession[] = [];
  for (const id of missingIds) {
    const session = await getItem<SavedChatSession>(SESSIONS_STORE, id);
    if (session) {
      recoveredSessions.push({ ...session, messages: [] });
    }
  }
  if (recoveredSessions.length === 0) {
    return metadata;
  }

  backfillSessionMetadata(recoveredSessions);
  // 本次就把它们返回给调用方，用户不必等回填完成就能在侧栏看到这些会话。
  return [...metadata, ...recoveredSessions];
};

export const searchSessions = async (
  query: string,
  { includeTitles = true, signal }: { includeTitles?: boolean; signal?: AbortSignal } = {},
): Promise<Map<string, string | null>> => {
  const results = new Map<string, string | null>();
  const lowerQuery = query.trim().toLowerCase();
  if (!lowerQuery) return results;
  const db = await getDb();
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSIONS_STORE, 'readonly');
    const store = tx.objectStore(SESSIONS_STORE);
    const request = store.openCursor();

    request.onsuccess = (event) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
      if (!cursor) {
        resolve(results);
        return;
      }

      const session = cursor.value as SavedChatSession;
      const snippet = extractSearchSnippet(session.messages, query);
      if (
        snippet !== null ||
        (includeTitles && session.title?.toLowerCase().includes(lowerQuery)) ||
        session.messages?.some((message) => message.thoughts?.toLowerCase().includes(lowerQuery))
      ) {
        results.set(session.id, snippet);
      }
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
};

export const deleteFilesFromSessions = async (fileIds: string[]): Promise<void> => {
  if (!fileIds || fileIds.length === 0) {
    return;
  }
  const targetIds = new Set(fileIds);

  return withWriteLock(async () => {
    const db = await getDb();
    const hasEmbeddings = db.objectStoreNames?.contains(EMBEDDINGS_STORE);
    const storeNames = hasEmbeddings ? [SESSIONS_STORE, FILES_STORE, EMBEDDINGS_STORE] : [SESSIONS_STORE, FILES_STORE];
    const tx = db.transaction(storeNames, 'readwrite');
    const sessionStore = tx.objectStore(SESSIONS_STORE);
    const fileStore = tx.objectStore(FILES_STORE);
    const embeddingsStore = hasEmbeddings ? tx.objectStore(EMBEDDINGS_STORE) : null;

    const request = sessionStore.openCursor();
    await new Promise<void>((resolve, reject) => {
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (!cursor) {
          resolve();
          return;
        }

        const session = cursor.value as SavedChatSession;
        if (session.messages && session.messages.length > 0) {
          let sessionChanged = false;
          const updatedMessages = session.messages.map((message) => {
            const updated = mapMessageFiles(message, (files) => {
              const remaining = files.filter((file) => !targetIds.has(file.id));
              return remaining.length === files.length ? files : remaining.length > 0 ? remaining : undefined;
            });
            if (updated !== message) sessionChanged = true;
            return updated;
          });

          if (sessionChanged) {
            cursor.update({
              ...session,
              messages: updatedMessages,
            });
          }
        }
        cursor.continue();
      };
      request.onerror = () => reject(request.error);
    });

    for (const id of fileIds) {
      fileStore.delete(id);
      embeddingsStore?.delete(id);
    }

    return transactionToPromise(tx);
  });
};
