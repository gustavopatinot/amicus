import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

export { describe, it };

export function expect<T>(actual: T) {
  return {
    toBe(expected: T) {
      assert.equal(actual, expected);
    },
    toEqual(expected: unknown) {
      assert.deepEqual(actual, expected);
    },
    toBeTruthy() {
      assert.ok(Boolean(actual));
    },
    toBeFalsy() {
      assert.equal(Boolean(actual), false);
    },
    toBeNull() {
      assert.equal(actual, null);
    },
    toBeGreaterThan(expected: number) {
      assert.ok((actual as unknown as number) > expected, `Expected ${String(actual)} > ${expected}`);
    },
    toBeGreaterThanOrEqual(expected: number) {
      assert.ok((actual as unknown as number) >= expected, `Expected ${String(actual)} >= ${expected}`);
    },
    toBeLessThan(expected: number) {
      assert.ok((actual as unknown as number) < expected, `Expected ${String(actual)} < ${expected}`);
    },
    toBeLessThanOrEqual(expected: number) {
      assert.ok((actual as unknown as number) <= expected, `Expected ${String(actual)} <= ${expected}`);
    },
    toContain(item: unknown) {
      if (typeof actual === 'string') {
        assert.ok(actual.includes(String(item)), `Expected "${actual}" to contain "${String(item)}"`);
      } else if (Array.isArray(actual)) {
        assert.ok(actual.includes(item), `Expected array to contain ${String(item)}`);
      } else {
        assert.fail('toContain requires string or array');
      }
    },
    toMatch(pattern: RegExp) {
      assert.match(String(actual), pattern);
    },
    not: {
      toBe(expected: T) {
        assert.notEqual(actual, expected);
      },
      toContain(item: unknown) {
        if (typeof actual === 'string') {
          assert.ok(!actual.includes(String(item)), `Expected "${actual}" NOT to contain "${String(item)}"`);
        } else if (Array.isArray(actual)) {
          assert.ok(!actual.includes(item), `Expected array NOT to contain ${String(item)}`);
        }
      },
      toMatch(pattern: RegExp) {
        assert.doesNotMatch(String(actual), pattern);
      }
    }
  };
}
