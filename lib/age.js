// Dates of birth remain profile data; booking and billing use completed years.
export function calculateAge(dateOfBirth, reportedAge = null, asOf = new Date()) {
  if (!dateOfBirth) return reportedAge;
  const [year, month, day] = String(dateOfBirth).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return reportedAge;
  const age = asOf.getFullYear() - year - (
    asOf.getMonth() + 1 < month || (asOf.getMonth() + 1 === month && asOf.getDate() < day) ? 1 : 0
  );
  return age >= 0 ? age : null;
}
