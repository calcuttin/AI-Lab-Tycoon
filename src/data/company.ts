export const defaultCompanyName = "AI Lab";
export const companyNameLimit = 32;

// Use the same single-line name in the save, workspace and rendered signs.
export function companyNameFrom(value: unknown): string {
  if (typeof value !== "string") return "";
  const name = value.replace(/\s+/gu, " ").trim();
  return name.length <= companyNameLimit && /[^\s\p{C}\p{M}]/u.test(name) ? name : "";
}
