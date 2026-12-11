import type { FrontmatterFields } from '../frontmatter/yamlDoc.js';

/** Page types that carry a version, a status and an owner (OKF Core). */
const VERSIONED_TYPES: ReadonlySet<string> = new Set(['feature', 'app']);
const STATUSES = ['draft', 'stable', 'deprecated'] as const;

export function FrontmatterForm({ fields, typesInUse, onChange, disabled }: { fields: FrontmatterFields; typesInUse: string[]; onChange(next: FrontmatterFields): void; disabled?: boolean }) {
  const set = <K extends keyof FrontmatterFields>(k: K, v: FrontmatterFields[K]) => onChange({ ...fields, [k]: v });
  const types = fields.type && !typesInUse.includes(fields.type) ? [...typesInUse, fields.type] : typesInUse;
  return (
    <section className="ped-frontmatter">
      <label className="ped-row"><span>title</span><input value={fields.title} disabled={disabled} onChange={(e) => set('title', e.target.value)} /></label>
      <label className="ped-row"><span>description</span><input value={fields.description} disabled={disabled} placeholder="One sentence: when should someone open this page?" onChange={(e) => set('description', e.target.value)} /></label>
      <label className="ped-row"><span>type</span>
        <span style={{ display: 'flex', gap: '0.5rem' }}>
          <select aria-label="type" value={types.includes(fields.type) ? fields.type : ''} disabled={disabled} onChange={(e) => set('type', e.target.value)}>
            <option value="">(choose)</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input aria-label="new type" placeholder="new type" disabled={disabled} value={types.includes(fields.type) ? '' : fields.type} onChange={(e) => set('type', e.target.value)} />
        </span>
      </label>
      <label className="ped-row"><span>tags</span><input value={fields.tags.join(', ')} disabled={disabled} placeholder="comma, separated" onChange={(e) => set('tags', e.target.value.split(',').map((t) => t.trim()).filter(Boolean))} /></label>
      <label className="ped-row"><span>resource</span><input value={fields.resource} disabled={disabled} placeholder="https://github.com/<owner>/<repo>/blob/<ref>/<path>" onChange={(e) => set('resource', e.target.value)} /></label>
      {(VERSIONED_TYPES.has(fields.type) || fields.version || fields.status || fields.owner) && <>
        <label className="ped-row"><span>version</span><input aria-label="version" value={fields.version} disabled={disabled} placeholder="1.0.0 (raise it with every change)" onChange={(e) => set('version', e.target.value.trim())} /></label>
        <label className="ped-row"><span>status</span>
          <select aria-label="status" value={fields.status} disabled={disabled} onChange={(e) => set('status', e.target.value)}>
            <option value="">(not set)</option>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="ped-row"><span>owner</span><input aria-label="owner" value={fields.owner} disabled={disabled} placeholder="A person or a team" onChange={(e) => set('owner', e.target.value)} /></label>
      </>}
      <label className="ped-row"><span>sidebar_position</span><input type="number" disabled={disabled} value={fields.sidebar_position ?? ''} onChange={(e) => set('sidebar_position', e.target.value === '' ? null : Number(e.target.value))} /></label>
    </section>
  );
}
