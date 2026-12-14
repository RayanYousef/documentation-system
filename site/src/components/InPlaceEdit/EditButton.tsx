// The reader-side page buttons (a few hundred bytes): Edit, New page, and a "More" menu with Rename and Delete.
// Each one opens the in-place editor (the page operations need a signed-in editor); New page, Rename and Delete
// open their dialog straight away. Hovering or focusing a button starts fetching the editor chunk, so the click
// opens it sooner. `before` holds other page actions shown in the same row (the Comments button).
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import IconEdit from '@theme/Icon/Edit';
import styles from './styles.module.css';

export type ReaderAction = 'new' | 'rename' | 'delete';

export interface EditButtonProps {
  onEdit(): void;
  onPrefetch?(): void;
  before?: ReactNode;
  /** Page operations; without it only Edit is shown. */
  onAction?(action: ReaderAction): void;
  /** A folder page (overview.md) cannot be renamed or deleted: every folder needs one. */
  isFolderPage?: boolean;
}

function MoreMenu({ isFolderPage, onAction, onPrefetch }: { isFolderPage: boolean; onAction(a: ReaderAction): void; onPrefetch?(): void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const why = isFolderPage ? 'This is the folder page. Every folder needs one, so it cannot be renamed or deleted.' : undefined;
  const item = (action: ReaderAction, label: string) => (
    <li><button type="button" role="menuitem" className={styles.menuItem} disabled={isFolderPage} title={why}
      onClick={() => { setOpen(false); onAction(action); }}>{label}</button></li>
  );
  return (
    <div className={styles.more} ref={root}>
      <button type="button" className={`button button--sm button--outline button--secondary ${styles.editButton}`} data-testid="page-more-button"
        aria-haspopup="menu" aria-expanded={open} aria-label="More page actions" title="More page actions"
        onClick={() => setOpen(!open)} onMouseEnter={onPrefetch} onFocus={onPrefetch}>
        More ▾
      </button>
      {open && (
        <ul role="menu" aria-label="More page actions" className={styles.menu}>
          {item('rename', 'Rename or move...')}
          {item('delete', 'Delete...')}
          {isFolderPage && <li className={styles.menuNote}>{why}</li>}
        </ul>
      )}
    </div>
  );
}

export function EditButton({ onEdit, onPrefetch, before, onAction, isFolderPage = false }: EditButtonProps) {
  return (
    <div className={styles.editRow}>
      {before}
      {onAction && (
        <button type="button" className={`button button--sm button--outline button--secondary ${styles.editButton}`} data-testid="new-page-button"
          title={isFolderPage ? 'Add a page to this folder' : 'Add a page next to this one'}
          onClick={() => onAction('new')} onMouseEnter={onPrefetch} onFocus={onPrefetch}>
          + New page
        </button>
      )}
      <button type="button" className={`button button--sm button--outline button--primary ${styles.editButton}`} data-testid="inplace-edit-button"
        onClick={onEdit} onMouseEnter={onPrefetch} onFocus={onPrefetch}>
        <IconEdit /> Edit
      </button>
      {onAction && <MoreMenu isFolderPage={isFolderPage} onAction={onAction} onPrefetch={onPrefetch} />}
    </div>
  );
}
