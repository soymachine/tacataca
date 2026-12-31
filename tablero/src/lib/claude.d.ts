/** Lo que se usa de la base de datos y de la ficha de usuario de un artifact de claude.ai. */
type Doc = {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
};
type DbError = { code: string; message: string };
type RefDoc = {
  get(): Promise<Doc>;
  set(d: Record<string, unknown>): Promise<void>;
  update(d: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
  onSnapshot(f: (s: Doc) => void, e?: (e: DbError) => void): () => void;
};
type RefCol = {
  onSnapshot(f: (s: { docs: Doc[]; metadata: Doc['metadata'] }) => void, e?: (e: DbError) => void): () => void;
};
type BaseDatos = { doc(ruta: string): RefDoc; collection(ruta: string): RefCol };
type Usuario = { isOwner(): Promise<boolean | null> };

interface Window {
  claude?: {
    use(n: 'db'): Promise<BaseDatos | null>;
    use(n: 'user'): Promise<Usuario | null>;
    hot?: { data?: unknown; ready?(f: (d: unknown) => void): void; snapshot?(f: () => unknown): void };
  };
}
