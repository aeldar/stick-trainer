// Reads a lit-html template as text, so a test can check a view without a DOM.
export const templateText = (v: unknown): string => flat(v).replace(/\s+/g, ' ');

const flat = (v: unknown): string => {
  if (Array.isArray(v)) return v.map(flat).join('');
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return String(v);
  // Handlers, lit's `nothing` and empty values show nothing.
  if (typeof v !== 'object' || v === null) return '';
  // A directive such as live() only wraps its value.
  if ('_$litDirective$' in v) return flat((v as unknown as { values: unknown[] }).values[0]);
  const { strings, values } = v as { strings: readonly string[]; values: unknown[] };
  return strings.reduce((out, s, i) => out + s + (i < values.length ? flat(values[i]) : ''), '');
};
