import test from 'node:test';
import assert from 'node:assert/strict';
import { getWelcomeMessage } from '../src/index.js';

test('getWelcomeMessage returns a friendly startup greeting', () => {
  assert.equal(getWelcomeMessage('whs'), 'Welcome to whs! Your workspace is ready.');
});
