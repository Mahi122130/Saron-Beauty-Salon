/**
 * Accepts 09..., 07... and +251..., with spaces, dots, dashes or brackets.
 * Returns +251XXXXXXXXX, or null if it is not an Ethiopian mobile number.
 */
export function normalizePhone(input: string): string | null {
  const compact = input.replace(/[\s().-]/g, "");
  const match = /^(?:0|\+251)([79]\d{8})$/.exec(compact);
  return match ? `+251${match[1]}` : null;
}

/** Spaces a stored number for reading: +251 911 234 567. */
export function displayPhone(phone: string): string {
  return phone.replace(/^(\+251)(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");
}

export const whatsappUrl = (phone: string, message?: string) =>
  `https://wa.me/${phone.replace(/\D/g, "")}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
