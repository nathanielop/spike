import assert from 'node:assert/strict';
import test from 'node:test';

process.env.ALLOWED_EMAIL_DOMAINS = 'example.test';

const { default: config } = await import('#src/config.js');
const { default: passkeyOrigin } = await import(
  '#src/functions/passkey-origin.js'
);

test('both production origins share new passkeys and accept older www sign-ins', () => {
  const origins = ['https://jtspike.com', 'https://www.jtspike.com'];
  for (const origin of origins) {
    config.jtspike.appUrl = origin;
    assert.deepEqual(passkeyOrigin(), {
      expectedOrigin: origins,
      expectedRPID: 'jtspike.com'
    });
    assert.deepEqual(passkeyOrigin({ authenticate: true }), {
      expectedOrigin: origins,
      expectedRPID: ['jtspike.com', 'www.jtspike.com']
    });
  }
});

test('other app URLs stay isolated, including ports and similar domains', () => {
  for (const origin of [
    'http://localhost:8174',
    'https://jtspike.com:8080',
    'https://staging.jtspike.com',
    'https://jtspike.com.example.org'
  ]) {
    config.jtspike.appUrl = origin;
    const expected = {
      expectedOrigin: origin,
      expectedRPID: new globalThis.URL(origin).hostname
    };
    assert.deepEqual(passkeyOrigin(), expected);
    assert.deepEqual(passkeyOrigin({ authenticate: true }), expected);
  }
});
