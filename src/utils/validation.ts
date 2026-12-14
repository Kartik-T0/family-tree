import type {
  FamilyMember,
  FamilyRelationship,
  FamilyTreeData,
  Gender,
  RelationshipType,
} from '../types/family';

export interface ValidationResult {
  valid: boolean;
  title?: string;
  data?: FamilyTreeData;
  errors: string[];
}

export interface ParsedDateParts {
  day: number;
  month: number;
  year: number;
}

/**
 * Parses either DD/MM/YYYY (or D/M/YYYY, DD-MM-YYYY) or ISO YYYY-MM-DD
 * and verifies that it represents a real calendar date.
 */
export function parseDateParts(raw?: string): ParsedDateParts | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let day: number;
  let month: number;
  let year: number;

  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else if (ymdMatch) {
    year = Number(ymdMatch[1]);
    month = Number(ymdMatch[2]);
    day = Number(ymdMatch[3]);
  } else {
    return null;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 100 || year > 9999) {
    return null;
  }

  const dt = new Date(Date.UTC(year, month - 1, day));
  dt.setUTCFullYear(year);
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }

  return { day, month, year };
}

/**
 * Formats a parsed or raw date string into canonical DD/MM/YYYY.
 * Returns null if the non-empty string is not a valid date.
 */
export function normalizeToDdMmYyyy(raw?: string): string | null {
  if (!raw || !raw.trim()) return '';
  const parts = parseDateParts(raw);
  if (!parts) return null;
  const dd = String(parts.day).padStart(2, '0');
  const mm = String(parts.month).padStart(2, '0');
  const yyyy = String(parts.year).padStart(4, '0');
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Converts a DD/MM/YYYY or YYYY-MM-DD date string to ISO YYYY-MM-DD
 * for chronological ordering and native picker synchronization.
 */
export function toComparableIsoDate(raw?: string): string {
  const parts = parseDateParts(raw);
  if (!parts) return raw?.trim() || '';
  const yyyy = String(parts.year).padStart(4, '0');
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Returns today's local calendar date in ISO YYYY-MM-DD for future-date bounds.
 */
export function getTodayIsoDate(): string {
  const now = new Date();
  const yyyy = String(now.getFullYear()).padStart(4, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Validates a single optional dd/mm/yyyy date field for calendar validity and ensures it is not in the future.
 */
export function validateSingleDateField(
  raw: string,
  fieldLabel: 'Date of birth' | 'Date of death'
): { normalized: string; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { normalized: '', error: null };

  const norm = normalizeToDdMmYyyy(trimmed);
  if (norm === null) {
    return {
      normalized: trimmed,
      error: `Enter a valid ${fieldLabel.toLowerCase()} in dd/mm/yyyy format.`,
    };
  }

  const iso = toComparableIsoDate(norm);
  if (iso > getTodayIsoDate()) {
    return {
      normalized: norm,
      error: `${fieldLabel} cannot be in the future.`,
    };
  }

  return { normalized: norm, error: null };
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Validates and normalizes an imported JSON string into a clean FamilyTreeData structure,
 * normalizing dates into DD/MM/YYYY.
 */
export function validateAndParseFamilyJson(rawJson: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Syntax error';
    return {
      valid: false,
      errors: [`Invalid JSON format: ${detail}`],
    };
  }

  if (!isRecord(parsed)) {
    return {
      valid: false,
      errors: ['Root JSON structure must be an object containing "members" and "relationships".'],
    };
  }

  if (!Array.isArray(parsed.members)) {
    return {
      valid: false,
      errors: ['Missing or invalid "members" array in the JSON file.'],
    };
  }

  if (parsed.relationships !== undefined && !Array.isArray(parsed.relationships)) {
    return {
      valid: false,
      errors: ['"relationships" must be an array of relationship objects.'],
    };
  }

  const errors: string[] = [];
  const members: FamilyMember[] = [];
  const seenIds = new Set<string>();

  parsed.members.forEach((item, index) => {
    const label = `Member #${index + 1}`;
    if (!isRecord(item)) {
      errors.push(`${label} must be an object.`);
      return;
    }

    const rawId = item.id;
    const id =
      typeof rawId === 'string'
        ? rawId.trim()
        : typeof rawId === 'number'
          ? String(rawId)
          : '';
    if (!id) {
      errors.push(`${label} is missing a valid "id".`);
      return;
    }
    if (seenIds.has(id)) {
      errors.push(`Duplicate member ID "${id}" found at ${label}. Each member ID must be unique.`);
      return;
    }

    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!name) {
      errors.push(`${label} (id: "${id}") is missing a non-empty "name".`);
      return;
    }

    const rawGender = typeof item.gender === 'string' ? item.gender.trim().toLowerCase() : '';
    if (rawGender !== 'male' && rawGender !== 'female') {
      errors.push(
        `${label} ("${name}") has invalid gender "${String(item.gender ?? '')}". Expected "male" or "female".`
      );
      return;
    }
    const gender: Gender = rawGender;

    const rawBirth =
      typeof item.birthDate === 'string' && item.birthDate.trim()
        ? item.birthDate.trim()
        : undefined;
    const rawDeath =
      typeof item.deathDate === 'string' && item.deathDate.trim()
        ? item.deathDate.trim()
        : undefined;

    let birthDate: string | undefined;
    if (rawBirth) {
      const check = validateSingleDateField(rawBirth, 'Date of birth');
      if (check.error) {
        errors.push(`${label} ("${name}"): ${check.error} (got "${rawBirth}")`);
        return;
      }
      birthDate = check.normalized || undefined;
    }

    let deathDate: string | undefined;
    if (rawDeath) {
      const check = validateSingleDateField(rawDeath, 'Date of death');
      if (check.error) {
        errors.push(`${label} ("${name}"): ${check.error} (got "${rawDeath}")`);
        return;
      }
      deathDate = check.normalized || undefined;
    }

    if (birthDate && deathDate && toComparableIsoDate(birthDate) > toComparableIsoDate(deathDate)) {
      errors.push(
        `${label} ("${name}") has a birth date (${birthDate}) later than their death date (${deathDate}).`
      );
      return;
    }

    const photoUrl =
      typeof item.photoUrl === 'string' && item.photoUrl.trim()
        ? item.photoUrl.trim()
        : typeof item.photo === 'string' && item.photo.trim()
          ? item.photo.trim()
          : undefined;

    const rawInfo = item.additionalInfo ?? item.bio ?? item.notes;
    const additionalInfo =
      typeof rawInfo === 'string' && rawInfo.trim() ? rawInfo.trim() : undefined;

    const isDeceased = item.isDeceased === true || Boolean(deathDate);

    seenIds.add(id);
    members.push({
      id,
      name,
      gender,
      ...(birthDate ? { birthDate } : {}),
      ...(isDeceased ? { isDeceased: true } : {}),
      ...(deathDate ? { deathDate } : {}),
      ...(photoUrl ? { photoUrl } : {}),
      ...(additionalInfo ? { additionalInfo } : {}),
    });
  });

  const relationships: FamilyRelationship[] = [];
  const rawRels = Array.isArray(parsed.relationships) ? parsed.relationships : [];
  const dedupKeys = new Set<string>();

  rawRels.forEach((item, index) => {
    const label = `Relationship #${index + 1}`;
    if (!isRecord(item)) {
      errors.push(`${label} must be an object.`);
      return;
    }

    let source =
      typeof item.source === 'string'
        ? item.source.trim()
        : typeof item.source === 'number'
          ? String(item.source)
          : '';
    let target =
      typeof item.target === 'string'
        ? item.target.trim()
        : typeof item.target === 'number'
          ? String(item.target)
          : '';
    const rawType = typeof item.type === 'string' ? item.type.trim().toLowerCase() : '';

    if (!source || !target) {
      errors.push(`${label} must specify both "source" and "target" member IDs.`);
      return;
    }
    if (source === target) {
      errors.push(`${label} cannot connect member "${source}" to themselves.`);
      return;
    }
    if (errors.length === 0) {
      if (!seenIds.has(source)) {
        errors.push(`${label} references unknown source member ID "${source}".`);
        return;
      }
      if (!seenIds.has(target)) {
        errors.push(`${label} references unknown target member ID "${target}".`);
        return;
      }
    }

    let normalizedType: RelationshipType;
    if (rawType === 'spouse' || rawType === 'married' || rawType === 'partner') {
      normalizedType = 'spouse';
    } else if (
      rawType === 'parent' ||
      rawType === 'parent-child' ||
      rawType === 'father' ||
      rawType === 'mother'
    ) {
      normalizedType = 'parent';
    } else if (rawType === 'child') {
      normalizedType = 'parent';
      const tmp = source;
      source = target;
      target = tmp;
    } else if (rawType === 'sibling' || rawType === 'brother' || rawType === 'sister') {
      normalizedType = 'sibling';
    } else {
      errors.push(
        `${label} has unsupported relationship type "${String(item.type ?? '')}". Expected "spouse", "parent", or "sibling".`
      );
      return;
    }

    const dedupKey =
      normalizedType === 'parent'
        ? `parent:${source}->${target}`
        : `${normalizedType}:${[source, target].sort().join(':')}`;

    if (!dedupKeys.has(dedupKey)) {
      dedupKeys.add(dedupKey);
      relationships.push({
        source,
        target,
        type: normalizedType,
      });
    }
  });

  if (errors.length === 0) {
    const adj = new Map<string, string[]>();
    for (const m of members) adj.set(m.id, []);
    for (const r of relationships) {
      if (r.type === 'parent') {
        adj.get(r.source)?.push(r.target);
      }
    }
    const color = new Map<string, number>();
    let hasCycle = false;
    const dfs = (u: string) => {
      color.set(u, 1);
      for (const v of adj.get(u) ?? []) {
        const c = color.get(v) ?? 0;
        if (c === 1) {
          hasCycle = true;
          return;
        }
        if (c === 0) dfs(v);
        if (hasCycle) return;
      }
      color.set(u, 2);
    };
    for (const m of members) {
      if ((color.get(m.id) ?? 0) === 0) dfs(m.id);
      if (hasCycle) break;
    }
    if (hasCycle) {
      errors.push(
        'Ancestry cycle detected in parent relationships (a member cannot be their own ancestor).'
      );
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const parsedTitle =
    typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim()
      : undefined;

  return {
    valid: true,
    ...(parsedTitle ? { title: parsedTitle } : {}),
    data: { members, relationships },
    errors: [],
  };
}

export function serializeFamilyJson(data: FamilyTreeData, title?: string): string {
  const cleanMembers = data.members.map((m) => {
    const out: Record<string, string | boolean> = {
      id: m.id,
      name: m.name,
      gender: m.gender,
    };
    if (m.birthDate) out.birthDate = normalizeToDdMmYyyy(m.birthDate) || m.birthDate;
    if (isMemberDeceased(m)) out.isDeceased = true;
    if (m.deathDate) out.deathDate = normalizeToDdMmYyyy(m.deathDate) || m.deathDate;
    if (m.photoUrl) out.photoUrl = m.photoUrl;
    if (m.additionalInfo) out.additionalInfo = m.additionalInfo;
    return out;
  });

  const cleanRelationships = data.relationships.map((r) => ({
    source: r.source,
    target: r.target,
    type: r.type,
  }));

  return JSON.stringify(
    {
      ...(title && title.trim() ? { title: title.trim() } : {}),
      members: cleanMembers,
      relationships: cleanRelationships,
    },
    null,
    2
  );
}

export function formatFullDate(dateStr?: string): string {
  if (!dateStr || !dateStr.trim()) return '—';
  return normalizeToDdMmYyyy(dateStr) ?? dateStr;
}

export function formatLifespan(
  birthDate?: string,
  deathDate?: string,
  isDeceased = false
): string {
  const b = birthDate ? normalizeToDdMmYyyy(birthDate) ?? birthDate : '';
  const d = deathDate ? normalizeToDdMmYyyy(deathDate) ?? deathDate : '';
  if (b && d) return `${b} – ${d}`;
  if (b && isDeceased) return `b. ${b} · Deceased`;
  if (b) return `b. ${b}`;
  if (d) return `d. ${d}`;
  if (isDeceased) return 'Deceased';
  return 'Dates unrecorded';
}

/** A member is deceased if explicitly flagged or if a date of death is recorded. */
export function isMemberDeceased(member: {
  isDeceased?: boolean;
  deathDate?: string;
}): boolean {
  return member.isDeceased === true || Boolean(member.deathDate && member.deathDate.trim());
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function toRomanNumeral(num: number): string {
  const map: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let res = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      res += sym;
      n -= val;
    }
  }
  return res;
}
