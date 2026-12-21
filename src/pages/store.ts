/**
 * Unsaved edits and the command list are kept in localStorage, so a reload or a visit
 * to the case study never loses work. Saved versions live in Git, not here.
 */
import { type ApiRequest, parseRequest, serializeRequest } from '../format/reqfile';
import type { Draft } from './ShareDraft';

export interface Work {
  /** branch name, then request id */
  drafts: Record<string, Record<string, ApiRequest>>;
  commands: string[];
  /** Simulated reviews, by branch. `oid` is the version that was shared. */
  shared: Record<string, Draft & { oid: string }>;
}

const KEY = 'petstore-changes-concept:work';

export const emptyWork = (): Work => ({ drafts: {}, commands: [], shared: {} });

export function loadWork(): Work {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return stored?.drafts && Array.isArray(stored.commands) ? { ...emptyWork(), ...stored } : emptyWork();
  } catch {
    return emptyWork();
  }
}

export function storeWork(work: Work): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(work));
  } catch {
    // Private windows can refuse storage. The edits still live in memory.
  }
}

/** Why a draft cannot be saved yet, or null when it can. */
export function problemWith(draft: ApiRequest): string | null {
  if (draft.url.trim() === '') return 'The URL is empty.';
  try {
    parseRequest(serializeRequest(draft));
    return null;
  } catch (error) {
    return (error as Error).message.replace(/^Line \d+: /, '');
  }
}

export function isEdited(draft: ApiRequest, savedSource: string): boolean {
  try {
    return serializeRequest(draft) !== savedSource;
  } catch {
    return true;
  }
}
