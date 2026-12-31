/** Content is typed in by people and stored as JSON, so every field is checked on read. */
export type Fields = Record<string, unknown>;

// Addresses come from titles; Korean titles keep their letters.
const idShape = /^[\p{L}\p{N}]+(?:[-_][\p{L}\p{N}]+)*$/u;

export function checkId(id: string) {
  if (!idShape.test(id)) throw new Error(`unusable address "${id}"`);
  return id;
}

export function requiredText(fields: Fields, name: string) {
  const value = fields[name];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${name} is required`);
  }
  return value.trim();
}

export function optionalText(fields: Fields, name: string) {
  const value = fields[name];
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw new Error(`${name} must be text`);
  return value.trim() || undefined;
}

export function flag(fields: Fields, name: string) {
  const value = fields[name];
  if (value === undefined || value === null) return false;
  if (typeof value !== "boolean")
    throw new Error(`${name} must be true or false`);
  return value;
}

/** A calendar date, `yyyy-MM-dd`. */
export function requiredDate(fields: Fields, name: string) {
  const value = fields[name];
  const day = typeof value === "string" ? new Date(`${value}T00:00:00Z`) : null;
  if (
    !day ||
    Number.isNaN(day.getTime()) ||
    day.toISOString().slice(0, 10) !== value
  ) {
    throw new Error(`${name} must be a date like 2026-11-04`);
  }
  return value;
}
