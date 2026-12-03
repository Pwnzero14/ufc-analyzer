import assert from 'node:assert/strict';
import { createSharedArchiveRead } from '../dist/services/shared-archive-read.js';

const requests = [];
const read = createSharedArchiveRead(() => new Promise((resolve, reject) => requests.push({ resolve, reject })));
const board = read.get();
const bestPicks = read.get();
assert.equal(board, bestPicks, 'concurrent panels share a single storage request');
await Promise.resolve();
assert.equal(requests.length, 1);

read.invalidate();
const afterSettle = read.get();
await Promise.resolve();
assert.equal(requests.length, 2);
requests[0].resolve([{ result: null }]);
const graded = [{ result: 42 }];
requests[1].resolve(graded);
assert.equal(await board, graded, 'an invalidated in-flight read cannot publish old rows');
assert.equal(await afterSettle, graded);
assert.equal(await read.get(), graded, 'warm panels reuse the graded rows');
assert.equal(requests.length, 2);

read.invalidate();
const failed = read.get();
await Promise.resolve();
requests[2].reject(new Error('storage failed'));
await assert.rejects(failed, /storage failed/);
const retry = read.get();
await Promise.resolve();
requests[3].resolve([]);
assert.deepEqual(await retry, []);
assert.equal(await read.get(), await retry, 'an empty archive can still be shared');
assert.equal(requests.length, 4);
console.log('Shared archive read: coalescing, settle invalidation, and failed read retry passed.');
