export interface RawSpecValue {
  value: string | number | null;
  raw: string;
}

export interface RawCarData {
  source_url: string;
  image_url: string | null;
  manufacturer_logo_url?: string | null;
  specifications: Record<
    string,
    Record<string, RawSpecValue>
  >;
}

export function createCarSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function findSpecGroup(
  specifications: RawCarData['specifications'],
  groupName: string
) {
  const key = Object.keys(specifications).find((name) =>
    name.startsWith(groupName)
  );

  return key ? specifications[key] : {};
}

export function getSpecValue(
  group: Record<string, RawSpecValue>,
  key: string
): string {
  const value = group[key]?.value;

  if (
    value === null ||
    value === undefined ||
    String(value).toUpperCase() === 'NULL'
  ) {
    return '-';
  }

  return String(value);
}

export function getCarName(raw: RawCarData): string {
  const identity = findSpecGroup(
    raw.specifications,
    'Identity'
  );

  const year = getSpecValue(identity, 'Year');
  const manufacturer = getSpecValue(identity, 'Make');
  const model = getSpecValue(identity, 'Model');

  return `${year} ${manufacturer} ${model}`;
}

export function getCarSlug(raw: RawCarData): string {
  return createCarSlug(getCarName(raw));
}