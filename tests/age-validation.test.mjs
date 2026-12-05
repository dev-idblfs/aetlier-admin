import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateAge } from '../lib/age.js';
import { appointmentSchema, invoiceCustomerQuickSchema, optionalAgeSchema } from '../lib/validation/index.js';

test('DOB-derived age accounts for whether the birthday has occurred', () => {
  assert.equal(calculateAge('2000-12-04', 99, new Date(2026, 11, 3)), 25);
  assert.equal(calculateAge('2000-12-03', 99, new Date(2026, 11, 3)), 26);
  assert.equal(calculateAge(null, 32), 32);
});

test('age accepts whole years including zero and preserves optional blanks', () => {
  for (const value of [0, '0', 32, '32', 120]) assert.equal(optionalAgeSchema.parse(value), Number(value));
  for (const value of ['', null, undefined]) assert.equal(optionalAgeSchema.parse(value), undefined);
  for (const value of [-1, 121, 2.5, 'invalid']) assert.equal(optionalAgeSchema.safeParse(value).success, false);
});

test('booking and quick-create retain age without requiring or inventing DOB', () => {
  const patient = invoiceCustomerQuickSchema.parse({ display_name: 'Jane Doe', age: '32' });
  assert.equal(patient.age, 32);
  assert.equal(patient.date_of_birth, undefined);
  const booking = appointmentSchema.parse({
    patient_name: 'Jane Doe', patient_email: 'jane@example.com', patient_age: '32',
    doctor_id: 'doctor', service_id: 'service', preferred_date: '2027-01-15', preferred_time: '10:00',
  });
  assert.equal(booking.patient_age, 32);
  assert.equal(booking.patient_date_of_birth, undefined);
});
