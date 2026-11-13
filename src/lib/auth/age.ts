// Full years between a yyyy-MM-dd birth date and `today` (same rule as the API's CompleteProfile validation).
export function ageOn(birthDate: string, today = new Date()): number | null {
  const [y, m, d] = birthDate.split("-").map(Number);
  if (!y || !m || !d) return null;
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--;
  return age;
}
