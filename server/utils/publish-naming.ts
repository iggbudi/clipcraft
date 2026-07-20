export function publishSlug(value: unknown, fallback = 'kampanye') {
  const slug = String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  return slug || fallback
}

export function publishBaseName(projectName: unknown, variationName: unknown, preset: unknown, packId: unknown) {
  return [publishSlug(projectName), publishSlug(variationName, 'utama'), String(preset).replace(':', 'x'), String(packId).slice(0, 8)].join('_')
}
