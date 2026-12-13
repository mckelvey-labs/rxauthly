export function identifierWarning(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{3}-?\d{2}-?\d{4}$/.test(trimmed)) {
    return "This looks like a Social Security number. RxAuthly cannot store it.";
  }
  if (trimmed.includes("@")) {
    return "This looks like an email address. Use initials or an internal ref only.";
  }
  if (/^[A-Za-z][a-z]+(?:\s+[A-Za-z][a-z]+){1,3}$/.test(trimmed)) {
    return "This looks like a full name. RxAuthly is not a HIPAA-covered system. Use initials or an internal ref.";
  }
  if (/^\d{9,}$/.test(trimmed)) {
    return "A long number can be a member ID. Prefer an internal tracking ref. Do not enter a member ID, MBI, or SSN.";
  }
  return null;
}

export function identifierBlocksSave(value: string): boolean {
  const warning = identifierWarning(value);
  if (!warning) return false;
  return warning.startsWith("This looks like a Social Security") || warning.startsWith("This looks like an email");
}
