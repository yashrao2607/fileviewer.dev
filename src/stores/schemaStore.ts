import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { durableStorage } from '@/lib/storage/durableStorage';
import { createId } from '@/lib/utils';

export type SchemaSource = 'inline' | 'upload' | 'url' | 'library';

export interface StoredSchema {
  id: string;
  name: string;
  content: string;
  format: 'json-schema' | 'xsd';
  createdAt: number;
  lastUsed: number;
  useCount: number;
  tags: string[];
}

export interface ValidationHistoryEntry {
  id: string;
  schemaId: string | null;
  schemaName: string;
  dataFile: string;
  valid: boolean;
  errorCount: number;
  timestamp: number;
}

/** Library ceiling. Past this the least-recently-used schema is dropped. */
export const MAX_SCHEMAS = 20;
const MAX_VALIDATIONS = 30;

interface SchemaStore {
  /** Text currently in the schema editor. */
  draft: string;
  source: SchemaSource;
  /** Library entry the draft came from, so "Save" updates rather than duplicates. */
  activeSchemaId: string | null;
  schemas: StoredSchema[];
  validations: ValidationHistoryEntry[];

  setDraft: (content: string) => void;
  setSource: (source: SchemaSource) => void;
  saveSchema: (name: string) => string;
  loadSchema: (id: string) => void;
  deleteSchema: (id: string) => void;
  renameSchema: (id: string, name: string) => void;
  recordValidation: (entry: Omit<ValidationHistoryEntry, 'id' | 'timestamp'>) => void;
  clearValidations: () => void;
}

/** Drop the least recently used entries once the library is over its ceiling. */
function evictLru(schemas: StoredSchema[]): StoredSchema[] {
  if (schemas.length <= MAX_SCHEMAS) return schemas;
  return [...schemas].sort((a, b) => b.lastUsed - a.lastUsed).slice(0, MAX_SCHEMAS);
}

/**
 * Schema library.
 *
 * Persisted, unlike conversion history: a schema is something the user wrote
 * and will want again next week, and it stays on their machine either way.
 */
export const useSchemaStore = create<SchemaStore>()(
  persist(
    (set, get) => ({
      draft: '',
      source: 'inline',
      activeSchemaId: null,
      schemas: [],
      validations: [],

      setDraft: (content) => set({ draft: content }),
      setSource: (source) => set({ source }),

      saveSchema: (name) => {
        const { draft, activeSchemaId, schemas } = get();
        const now = Date.now();

        const existing = activeSchemaId
          ? schemas.find((schema) => schema.id === activeSchemaId)
          : undefined;

        if (existing) {
          set({
            schemas: schemas.map((schema) =>
              schema.id === existing.id
                ? { ...schema, name, content: draft, lastUsed: now, useCount: schema.useCount + 1 }
                : schema,
            ),
          });
          return existing.id;
        }

        const entry: StoredSchema = {
          id: createId(),
          name,
          content: draft,
          format: 'json-schema',
          createdAt: now,
          lastUsed: now,
          useCount: 1,
          tags: [],
        };

        set({ schemas: evictLru([entry, ...schemas]), activeSchemaId: entry.id });
        return entry.id;
      },

      loadSchema: (id) => {
        const schema = get().schemas.find((entry) => entry.id === id);
        if (!schema) return;

        set((state) => ({
          draft: schema.content,
          activeSchemaId: schema.id,
          source: 'library',
          schemas: state.schemas.map((entry) =>
            entry.id === id
              ? { ...entry, lastUsed: Date.now(), useCount: entry.useCount + 1 }
              : entry,
          ),
        }));
      },

      deleteSchema: (id) =>
        set((state) => ({
          schemas: state.schemas.filter((schema) => schema.id !== id),
          activeSchemaId: state.activeSchemaId === id ? null : state.activeSchemaId,
        })),

      renameSchema: (id, name) =>
        set((state) => ({
          schemas: state.schemas.map((schema) => (schema.id === id ? { ...schema, name } : schema)),
        })),

      recordValidation: (entry) =>
        set((state) => ({
          validations: [
            { ...entry, id: createId(), timestamp: Date.now() },
            ...state.validations,
          ].slice(0, MAX_VALIDATIONS),
        })),

      clearValidations: () => set({ validations: [] }),
    }),
    {
      name: 'fileview-schemas',
      // IndexedDB rather than the localStorage default: Safari deletes
      // localStorage after seven days without a visit, which is what was
      // losing returning users their work. Reads migrate the old value.
      storage: createJSONStorage(() => durableStorage),
      version: 1,
      // The draft belongs to the session; the library and its history are what
      // the user built up and expects to find again.
      partialize: (state) => ({
        schemas: state.schemas,
        validations: state.validations,
      }),
    },
  ),
);

export const getSchemaStore = (): SchemaStore => useSchemaStore.getState();
