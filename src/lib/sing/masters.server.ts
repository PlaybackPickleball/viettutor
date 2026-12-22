/**
 * Server-only master resolution.
 * Licensed audio lives in Postgres / gitignored private dirs / optional remote origin —
 * never under public/ and never packed for Cursor publish as static files.
 */
export {
  MASTERS_DIR,
  resolveMasterAudio,
  masterByteLength,
  resolveMasterFile,
  resolveMasterSlice,
  upsertMasterAudio,
  type MasterAudio,
  type MasterSlice,
} from "./mastersStore.server";
