import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLoginFields, validatePasswordStepFields } from '../src/utils/formValidation.ts';

test('login validation reports missing and invalid fields individually', () => {
  assert.deepEqual(validateLoginFields('', ''), {
    email: 'Email address is required.',
    password: 'Password is required.'
  });
  assert.deepEqual(validateLoginFields('invalid-email', ''), {
    email: 'Please enter a valid email address.',
    password: 'Password is required.'
  });
  assert.deepEqual(validateLoginFields('admin@ace.com', 'secret'), {});
});

test('password setup step reports missing new and confirm password under each field', () => {
  assert.deepEqual(
    validatePasswordStepFields({
      step: 'save',
      changing: false,
      current: '',
      email: '',
      code: '',
      digits: 6,
      password: '',
      confirm: ''
    }),
    {
      password: 'New password is required.',
      confirm: 'Please confirm your password.'
    }
  );
  assert.deepEqual(
    validatePasswordStepFields({
      step: 'save',
      changing: false,
      current: '',
      email: '',
      code: '',
      digits: 6,
      password: 'StrongPassword!1',
      confirm: 'Different!1'
    }),
    {
      confirm: 'Passwords do not match.'
    }
  );
  assert.deepEqual(
    validatePasswordStepFields({
      step: 'save',
      changing: false,
      current: '',
      email: '',
      code: '',
      digits: 6,
      password: 'StrongPassword!1',
      confirm: 'StrongPassword!1'
    }),
    {}
  );
});

test('request and verify steps validate email, current password, and code', () => {
  assert.deepEqual(
    validatePasswordStepFields({
      step: 'request',
      changing: true,
      current: '',
      email: '',
      code: '',
      digits: 6,
      password: '',
      confirm: ''
    }),
    { current: 'Current password is required.' }
  );
  assert.deepEqual(
    validatePasswordStepFields({
      step: 'request',
      changing: false,
      current: '',
      email: 'bad',
      code: '',
      digits: 6,
      password: '',
      confirm: ''
    }),
    { email: 'Please enter a valid email address.' }
  );
  assert.deepEqual(
    validatePasswordStepFields({
      step: 'verify',
      changing: false,
      current: '',
      email: 'admin@ace.com',
      code: '123',
      digits: 6,
      password: '',
      confirm: ''
    }),
    { code: 'Enter the 6-digit verification code.' }
  );
});
