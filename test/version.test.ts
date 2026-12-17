/** VERSION is the single source; the npm manifests must agree with it. */
import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (name: string): string => fs.readFileSync(path.join(import.meta.dirname, '..', name), 'utf8');

it.each(['package.json', 'package-lock.json'])('%s carries the number in VERSION', (name) => {
  // On failure: task version:sync
  expect(JSON.parse(read(name)).version).toBe(read('VERSION').trim());
});
