/** The seven dastgahs, in the traditional order. */
export const MAIN_ORDER = [
  'Shoor',
  'Nava',
  'Segah',
  'Chahargah',
  'Homayoun',
  'Mahoor',
  'Rast Panjgah',
];

/** Avaz -> the dastgah it belongs to. */
export const AVAZ_OF: Record<string, string> = {
  'Bayat Tork': 'Shoor',
  Afshari: 'Shoor',
  Abuata: 'Shoor',
  Dashti: 'Shoor',
  Esfahan: 'Homayoun',
};

/** Avaz order under each dastgah. */
export const AVAZ_ORDER: Record<string, string[]> = {
  Shoor: ['Bayat Tork', 'Afshari', 'Abuata', 'Dashti'],
  Homayoun: ['Esfahan'],
};

export function isAvaz(name: string): boolean {
  return name in AVAZ_OF;
}

/**
 * Puts the dastgahs in traditional order and places each avaz
 * directly after its parent dastgah.
 */
export function orderDastgahs<T extends { name: string }>(
  list: T[],
): { d: T; parent?: T }[] {
  const byName = new Map(list.map((d) => [d.name, d]));
  const out: { d: T; parent?: T }[] = [];
  for (const name of MAIN_ORDER) {
    const d = byName.get(name);
    if (!d) continue;
    out.push({ d });
    for (const avaz of AVAZ_ORDER[name] ?? []) {
      const child = byName.get(avaz);
      if (child) out.push({ d: child, parent: d });
    }
  }
  for (const d of list) {
    const placed = out.some((x) => x.d === d);
    if (!placed) out.push({ d });
  }
  return out;
}
