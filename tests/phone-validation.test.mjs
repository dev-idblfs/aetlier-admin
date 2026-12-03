import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizePhoneNumber } from '../lib/phoneNumbers.js';
import {
  phoneSchema, optionalPhoneSchema, appointmentSchema, invoiceCustomerQuickSchema,
} from '../lib/validation/index.js';

const accepted = [
  ['9876543210', '+919876543210'],
  ['919876543210', '+919876543210'],
  ['+919876543210', '+919876543210'],
  ['  +91 98765 43210  ', '+919876543210'],
  ['+91 (98765) 43210', '+919876543210'],
  ['0091-98765-43210', '+919876543210'],
  ['09876543210', '+919876543210'],
  ['011 2345 6789', '+911123456789'],
  ['+1 (202) 555-0123', '+12025550123'],
  ['+44 20 7946 0958', '+442079460958'],
  ['+91\u00a098765\u201343210', '+919876543210'],
  ['98765\u200b 43210', '+919876543210'],
  ['\u202a+91\u00a098765\u00a043210\u202c', '+919876543210'],
  ['\u200e+91 98765 43210\u200f', '+919876543210'],
  ['+123456789012345', '+123456789012345'],
];

for (const [input, expected] of accepted) {
  test(`accept and normalize ${JSON.stringify(input)}`, () => {
    assert.equal(normalizePhoneNumber(input), expected);
    assert.equal(phoneSchema.parse(input), expected);
    assert.equal(invoiceCustomerQuickSchema.parse({ display_name: 'Patient', phone: input }).phone, expected);
  });
}

for (const input of ['', ' ', '12345', '987654321', '0000000000', '0123456789',
  '+', '++919876543210', '91+9876543210', 'phone@example.com', '98765abc10',
  '+01234567890', '+1234567890123456', '----------', '123 456 789', '9876543210 ext 1']) {
  test(`reject ${JSON.stringify(input)}`, () => assert.equal(phoneSchema.safeParse(input).success, false));
}

test('optional phone fields accept blank, null, and missing values', () => {
  for (const value of ['', '   ', null, undefined]) assert.equal(optionalPhoneSchema.parse(value), '');
});

test('optional phone validation preserves a useful error message', () => {
  const result = optionalPhoneSchema.safeParse('12345');
  assert.equal(result.success, false);
  assert.match(result.error.issues[0].message, /10-digit Indian number/);
  assert.notEqual(result.error.issues[0].message, 'Invalid input');
});

test('appointment payload retains the normalized phone', () => {
  const data = appointmentSchema.parse({
    patient_name: 'Jane Doe', patient_email: 'jane@example.com', patient_phone: '+91 (98765) 43210',
    service_id: 'service', doctor_id: 'doctor', preferred_date: '2027-01-15', preferred_time: '10:00',
  });
  assert.equal(data.patient_phone, '+919876543210');
});
