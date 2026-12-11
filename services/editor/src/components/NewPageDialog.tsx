import { useState } from 'react';
import { applyFields } from '../frontmatter/yamlDoc.js';
import { Modal } from './Modal.js';
import { PAGE_TEMPLATES, type PageTemplate } from './pageTemplates.js';

export function NewPageDialog({ typesInUse, defaultResource, defaultPath = '', templates = PAGE_TEMPLATES, onCreate, onClose }: { typesInUse: string[]; defaultResource: string; defaultPath?: string; templates?: readonly PageTemplate[]; onCreate(path: string, text: string): Promise<void>; onClose(): void }) {
  const [template, setTemplate] = useState<PageTemplate>(templates[0]!);
  const [path, setPath] = useState(defaultPath);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState(typesInUse[0] ?? 'guide');
  const [resource, setResource] = useState(defaultResource);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const create = async () => {
    setBusy(true); setError('');
    try {
      const text = applyFields(template.body(title), { title, description, ...template.fields, type, tags: [], resource: resource.trim() || undefined });
      await onCreate(path.trim(), text);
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
      <label className="ped-row"><span>path</span><input aria-label="New page path" placeholder="systems/status-effects.md" value={path} onChange={(e) => setPath(e.target.value)} /></label>
      <label className="ped-row"><span>title</span><input aria-label="New page title" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="ped-row"><span>description</span><input aria-label="New page description" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <label className="ped-row"><span>type</span><input aria-label="New page type" value={type} onChange={(e) => setType(e.target.value)} list="types" /><datalist id="types">{typesInUse.map((t) => <option key={t} value={t} />)}</datalist></label>
      <label className="ped-row"><span>resource</span><input aria-label="New page resource" value={resource} onChange={(e) => setResource(e.target.value)} /></label>
      {error && <p className="ped-problems" role="alert">{error}</p>}
      <div className="ped-actions">
        <button className="ped-btn" onClick={create} disabled={busy || !path.trim().endsWith('.md') || !title || !description || !type}>{busy ? 'Creating...' : 'Create'}</button>
        <button className="ped-btn ped-btn--secondary" onClick={onClose} disabled={busy}>Cancel</button>
      </div>
    </Modal>
  );
}
