/**
 * Unit tests for server/helpers.js.
 *
 * **Module name:** server/tests/helpers.test  
 * **Programmer(s):** Daniel Ray  
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - Covers `isBlank`/`orNull`, `requireFields`, `requirePassword`, `requireEmail`, `requireDates`,
 *   `buildUpdate`, `checkId` and `errorHandler` (each PostgreSQL error code -> status and message).
 * - `throws400(fn, status)`, `fakeRes()` (private): assertion helper and a fake Express response.
 *
 * **Algorithm / design choice:**
 *
 * Node's built-in test runner (`node --test`), so no test library is needed.
 *
 * @module server/tests/helpers.test
 * @author Daniel Ray
 * @since 2026-12-07
 */
// Unit tests for server/helpers.js (run with: node --test)
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  HttpError, isBlank, orNull, requireFields, requirePassword, requireEmail,
  requireDates, buildUpdate, checkId, errorHandler,
} = require('../helpers');

// Asserts fn throws an HttpError with the given status
const throws400 = (fn, status = 400) =>
  assert.throws(fn, (err) => err instanceof HttpError && err.status === status);

// Minimal fake Express response that records what was sent
const fakeRes = () => {
  const res = { statusCode: null, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
};

describe('isBlank / orNull', () => {
  test('blank values', () => {
    for (const v of [undefined, null, '', '   ']) assert.equal(isBlank(v), true);
  });
  test('non-blank values, including 0', () => {
    for (const v of ['a', 0, false]) assert.equal(isBlank(v), false);
  });
  test('orNull turns blank form input into null', () => {
    assert.equal(orNull(''), null);
    assert.equal(orNull('Civic'), 'Civic');
  });
});

describe('requireFields', () => {
  test('passes when every field is present', () => {
    assert.doesNotThrow(() => requireFields({ make: 'Honda', model: 'Civic' }, ['make', 'model']));
  });
  test('400 naming every missing field', () => {
    assert.throws(() => requireFields({ make: '' }, ['make', 'model']), /make, model/);
  });
});

describe('requirePassword', () => {
  test('8 characters is accepted (boundary)', () => assert.doesNotThrow(() => requirePassword('12345678')));
  test('7 characters is rejected (boundary)', () => throws400(() => requirePassword('1234567')));
  test('non-text is rejected', () => throws400(() => requirePassword(12345678)));
});

describe('requireEmail', () => {
  test('valid email', () => assert.doesNotThrow(() => requireEmail('name@domain.com')));
  test('missing @ is rejected', () => throws400(() => requireEmail('namedomain.com')));
  test('spaces are rejected', () => throws400(() => requireEmail('na me@domain.com')));
  test('one-letter top-level domain is rejected', () => throws400(() => requireEmail('name@domain.c')));
});

describe('requireDates (loop + if/continue)', () => {
  test('no fields: loop body never runs', () => assert.doesNotThrow(() => requireDates({}, [])));
  test('blank optional date is skipped', () => assert.doesNotThrow(() => requireDates({ due_date: '' }, ['due_date'])));
  test('valid YYYY-MM-DD passes', () => assert.doesNotThrow(() => requireDates({ d: '2026-11-30' }, ['d'])));
  test('wrong format is rejected', () => throws400(() => requireDates({ d: '11/30/2026' }, ['d'])));
  test('words like "yesterday" are rejected', () => throws400(() => requireDates({ d: 'yesterday' }, ['d'])));
  test('impossible month is rejected', () => throws400(() => requireDates({ d: '2026-13-01' }, ['d'])));
});

describe('buildUpdate', () => {
  test('nothing allowed in body -> 400', () => throws400(() => buildUpdate({ hacker: 'x' }, ['make', 'model'])));
  test('required field sent blank -> 400', () => throws400(() => buildUpdate({ make: '' }, ['make'], ['make'])));
  test('builds numbered SET clause from allowed fields only', () => {
    const out = buildUpdate({ model: 'Civic', id: 99, vin: '' }, ['make', 'model', 'vin']);
    assert.deepEqual(out, { sets: 'model = $1, vin = $2', values: ['Civic', null] });
  });
});

describe('checkId', () => {
  test('whole number id calls next() with no error', () => {
    let arg = 'not called';
    checkId({}, {}, (e) => { arg = e; }, '42');
    assert.equal(arg, undefined);
  });
  test('non-numeric id calls next() with a 404', () => {
    let arg;
    checkId({}, {}, (e) => { arg = e; }, 'abc');
    assert.equal(arg.status, 404);
  });
});

describe('errorHandler (switch on PostgreSQL error code)', () => {
  const cases = [
    ['HttpError', new HttpError(403, 'Nope'), 403],
    ['bad JSON body', { type: 'entity.parse.failed' }, 400],
    ['upload too large', { type: 'entity.too.large' }, 413],
    ['23505 unique violation', { code: '23505', constraint: 'vehicles_vin_key' }, 409],
    ['23514 check violation', { code: '23514', constraint: 'maintenance_records_cost_check' }, 400],
    ['23502 not null', { code: '23502', column: 'make' }, 400],
    ['23503 foreign key', { code: '23503' }, 400],
    ['22P02 bad format', { code: '22P02' }, 400],
    ['unknown error', new Error('boom'), 500],
  ];
  for (const [name, err, status] of cases) {
    test(`${name} -> ${status}`, () => {
      const res = fakeRes();
      const origError = console.error;
      console.error = () => {};
      errorHandler(err, {}, res, () => {});
      console.error = origError;
      assert.equal(res.statusCode, status);
    });
  }
  test('known constraint gets its friendly message', () => {
    const res = fakeRes();
    errorHandler({ code: '23514', constraint: 'maintenance_records_cost_check' }, {}, res, () => {});
    assert.equal(res.body.message, 'Cost cannot be negative.');
  });
});
