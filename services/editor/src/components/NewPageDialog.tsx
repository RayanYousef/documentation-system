import { useState } from 'react';
import { applyFields } from '../frontmatter/yamlDoc.js';
import { Modal } from './Modal.js';
import { PAGE_TEMPLATES, type PageTemplate } from './pageTemplates.js';

/** The file a typed page path is saved as: `.md` is added when the person left it out. Empty when no page name is typed yet. */
export function pagePath(typed: string): string {
  const path = typed.trim();
  if (!path || path.endsWith('/')) return '';
  return path.toLowerCase().endsWith('.md') ? path : `${path}.md`;
}

/** What is still missing before the page can be created, in plain words. */
export function missingFields(fields: { path: string; title: string; description: string; type: string }): string[] {
  const missing: string[] = [];
  if (!pagePath(fields.path)) missing.push('a page name in the path');
  if (!fields.title.trim()) missing.push('a title');
  if (!fields.description.trim()) missing.push('a description');
  if (!fields.type.trim()) missing.push('a type');
  return missing;
}

function list(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

export function NewPageDialog({ typesInUse, defaultResource, defaultPath = '', templates = PAGE_TEMPLATES, onCreate, onClose }: { typesInUse: string[]; defaultResource: string; defaultPath?: string; templates?: readonly PageTemplate[]; onCreate(path: string, text: string): Promise<void>; onClose(): void }) {
  const [template, setTemplate] = useState<PageTemplate>(templates[0]!);
  const [path, setPath] = useState(defaultPath);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState(typesInUse[0] ?? 'guide');
  const [resource, setResource] = useState(defaultResource);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = pagePath(path);
  const missing = missingFields({ path, title, description, type });
  const create = async () => {
    setBusy(true); setError('');
    try {
      const text = applyFields(template.body(title), { title, description, ...template.fields, type, tags: [], resource: resource.trim() || undefined });
      await onCreate(file, text);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="New page" onClose={busy ? undefined : onClose}>
      {templates.length > 1 && (
        <fieldset className="ped-templates">
          <legend>Template</legend>
          {templates.map((t) => (
            <label key={t.id} className="ped-check" title={t.hint}>
              <input type="radio" name="new-page-template" value={t.id} checked={template.id === t.id} disabled={busy} onChange={() => { setTemplate(t); if (t.fields?.type) setType(t.fields.type); }} /> {t.label}
            </label>
          ))}
        </fieldset>
      )}
      <label className="ped-row"><span>path</span><input aria-label="New page path" aria-describedby="new-page-file" placeholder="systems/status-effects" value={path} onChange={(e) => setPath(e.target.value)} /></label>
      <p id="new-page-file" className="ped-hint" data-testid="new-page-file">
        {file ? <>Saved as <code>{file}</code></> : 'Type a folder and a page name, for example systems/status-effects.'}
      </p>
      <label className="ped-row"><span>title</span><input aria-label="New page title" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="ped-row"><span>description</span><input aria-label="New page description" placeholder="One sentence that says what the page is about." value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <label className="ped-row"><span>type</span><input aria-label="New page type" value={type} onChange={(e) => setType(e.target.value)} list="types" /><datalist id="types">{typesInUse.map((t) => <option key={t} value={t} />)}</datalist></label>
      <label className="ped-row"><span>resource</span><input aria-label="New page resource" value={resource} onChange={(e) => setResource(e.target.value)} /></label>
      {missing.length > 0 && <p id="new-page-missing" className="ped-notice" data-testid="new-page-missing" aria-live="polite">To create the page, add {list(missing)}.</p>}
      {error && <p className="ped-problems" role="alert">{error}</p>}
      <div className="ped-actions">
        <button className="ped-btn" onClick={create} disabled={busy || missing.length > 0} aria-describedby={missing.length > 0 ? 'new-page-missing' : undefined}>{busy ? 'Creating...' : 'Create'}</button>
        <button className="ped-btn ped-btn--secondary" onClick={onClose} disabled={busy}>Cancel</button>
      </div>
    </Modal>
  );
}
