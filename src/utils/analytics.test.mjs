// Run with `npm test`. Checks that app actions map to usage events without any personal data.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { bucket, eventForAction, uuidv7 } from './analytics.js';

const state = {
  settings: { onboardStep: 3, theme: 'light', reminders: [], plannedEnabled: false, appLockEnabled: false, gdriveEmail: null },
};

describe('usage events', () => {
  test('actions carrying personal data map to events without it', () => {
    const secret = { amount: 4321.5, note: 'Dinner with Priya', name: 'HDFC Salary', merchant: 'Swiggy', person: 'Ravi' };
    const actions = [
      { type: 'ADD_TRANSACTION', payload: { type: 'expense', ...secret } },
      { type: 'ADD_ACCOUNT', payload: { type: 'bank', ...secret } },
      { type: 'ADD_PLANNED_PAYMENT', payload: { frequency: 'monthly', ...secret } },
      { type: 'ADD_SPLIT_ENTRIES', payload: [{ ...secret }] },
      { type: 'RECORD_SETTLEMENT', payload: { ...secret } },
      { type: 'SET_PROFILE_NAME', payload: 'Mathinraj' },
      { type: 'UPDATE_SETTINGS', payload: { gdriveEmail: 'me@example.com', gdriveName: 'Me' } },
    ];
    for (const action of actions) {
      const event = eventForAction(action, state);
      assert.ok(event, `${action.type} is tracked`);
      const json = JSON.stringify(event);
      for (const value of ['4321', 'Priya', 'HDFC', 'Swiggy', 'Ravi', 'Mathinraj', 'example.com']) {
        assert.ok(!json.includes(value), `${action.type} leaks ${value}: ${json}`);
      }
    }
  });

  test('maps the main actions to the expected events', () => {
    assert.deepEqual(eventForAction({ type: 'ADD_TRANSACTION', payload: { type: 'income' } }, state), ['transaction_added', { type: 'income', source: 'manual' }]);
    assert.deepEqual(eventForAction({ type: 'ADD_TRANSACTION', payload: { type: 'expense', isSplit: true } }, state), ['transaction_added', { type: 'expense', source: 'split' }]);
    assert.deepEqual(eventForAction({ type: 'UPDATE_SETTINGS', payload: { appLockEnabled: true } }, state), ['app_lock_enabled', {}]);
    assert.deepEqual(eventForAction({ type: 'UPDATE_SETTINGS', payload: { plannedEnabled: true } }, state), ['feature_toggled', { feature: 'planned', on: true }]);
    assert.deepEqual(eventForAction({ type: 'SET_CURRENCY', payload: 'INR' }, { settings: { ...state.settings, onboardStep: 2 } }), ['onboarding_done', { currency: 'INR' }]);
    assert.equal(eventForAction({ type: 'UPDATE_SETTINGS', payload: { profileName: 'x' } }, state), null, 'unrelated settings are not tracked');
    assert.equal(eventForAction({ type: 'SYNC_APPLY', payload: {} }, state), null, 'sync merges are not user actions');
  });

  test('helpers', () => {
    assert.match(uuidv7(), /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.equal(bucket(37), '11-50');
  });
});
