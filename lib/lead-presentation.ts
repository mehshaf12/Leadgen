/** Render provider phone strings as text; only dial unambiguous phone numbers. */
export function dialablePhone(phone: string | null | undefined): string | null {
  const display = phone?.trim();
  if (!display || !/^\+?[0-9(). -]+$/.test(display)) return null;
  const digits = display.replace(/[^0-9]/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return `tel:${display.startsWith("+") ? "+" : ""}${digits}`;
}
