import LightningFS from '@isomorphic-git/lightning-fs';
import { Buffer } from 'buffer';
import type { Repo } from './repo';

// isomorphic-git expects Node's Buffer to exist.
globalThis.Buffer ??= Buffer;

export const browserRepo: Repo = {
  fs: new LightningFS('petstore-changes-concept'),
  dir: '/petstore',
};
