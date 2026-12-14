// Wraps the doc content (swizzle --wrap): readers get the original content plus a small Edit button; on
// Edit the editor chunk is loaded and the page is edited in place, in the same content column. After a
// save (or while this tab has a save the deployed site does not show yet) the saved version is shown.
// Nothing here imports the editor: it arrives through the lazy "inplace-editor" chunk.
import React, { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import Content from '@theme-original/DocItem/Content';
import MDXContent from '@theme/MDXContent';
import { ThemeClassNames } from '@docusaurus/theme-common';
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import type ContentType from '@theme/DocItem/Content';
import type { WrapperProps } from '@docusaurus/types';
import useIsBrowser from '@docusaurus/useIsBrowser';
import ErrorBoundary from '@docusaurus/ErrorBoundary';
import { EditButton, type ReaderAction } from '@site/src/components/InPlaceEdit/EditButton';
import { onEditRequest, setFlashNotice, takeFlashNotice } from '@site/src/components/InPlaceEdit/editRequest';
import { useEditablePage } from '@site/src/components/InPlaceEdit/useEditablePage';
import { useCommentsEnabled } from '@site/src/components/Comments/useCommentsEnabled';
import { FeatureHeader } from '@site/src/components/FeatureHeader';
import { featureHeaderOf } from '@site/src/components/FeatureHeader/featureHeader';
import { BrandHero } from '@site/src/components/BrandHero';
import { FolderPages } from '@site/src/components/FolderPages';
import { RebuildStatus } from '@site/src/components/RebuildStatus';
import { startRebuildWatch } from '@site/src/components/RebuildStatus/rebuildWatch';

type Props = WrapperProps<typeof ContentType>;

const loadEditor = () => import(/* webpackChunkName: "inplace-editor" */ '@site/src/platform/inplace/mountInPlaceEditor');
const InPlaceEditorMount = lazy(loadEditor);
const SavedPreviewMount = lazy(() => loadEditor().then((m) => ({ default: m.SavedPreviewMount })));
// Comments: a small chunk of its own, loaded after the page is shown; it never loads the editor.
const CommentsMount = lazy(() => import(/* webpackChunkName: "comments" */ '@site/src/platform/comments/mountComments'));
const commentsUnavailable = ({ error }: { error: Error }) => {
  console.warn('[comments] not shown on this page:', error);
  return null;
};

/** Same key the editor's pendingEdits uses; only checked for presence here (the editor checks expiry). */
const PENDING_EDITS_KEY = 'docs-platform.pending-edits';
function hasPendingEdit(path: string): boolean {
  try { return !!(JSON.parse(sessionStorage.getItem(PENDING_EDITS_KEY) ?? '{}') as Record<string, unknown>)[path]; } catch { return false; }
}

type Saved = { text: string; commitSha: string; commitUrl: string | null };
type View =
  | { kind: 'read' }
  | { kind: 'edit'; action?: ReaderAction }
  | { kind: 'saved'; saved?: Saved; contentType: unknown };

const contentTypeOf = (children: ReactNode): unknown => (React.isValidElement(children) ? children.type : null);

export default function ContentWrapper(props: Props) {
  const isBrowser = useIsBrowser();
  const { page } = useEditablePage();
  const commentsOn = useCommentsEnabled();
  const [view, setView] = useState<View>({ kind: 'read' });
  const [notice, setNotice] = useState<string | null>(null);
  // A notice from an editor exit that navigated here (delete -> folder page, rename -> new address).
  useEffect(() => { const m = takeFlashNotice(); if (m) setNotice(m); }, []);
  const contentType = contentTypeOf(props.children);
  // A feature page shows its header card (name, version, status, owner) in place of the plain title.
  const { metadata, frontMatter, contentTitle } = useDoc();
  const feature = featureHeaderOf(frontMatter as Record<string, unknown>, metadata.title);
  // The home page is the root overview (site/plugins/okf-front-matter.mjs gives it the address "/").
  const isHome = metadata.slug === '/';
  const body = feature
    ? (
      <div className={clsx(ThemeClassNames.docs.docMarkdown, 'markdown')}>
        <FeatureHeader info={feature} withTitle={!contentTitle} />
        <MDXContent>{props.children}</MDXContent>
      </div>
    )
    : isHome
      ? (
        <>
          <BrandHero />
          <Content {...props} />
        </>
      )
      : <Content {...props} />;
  // A folder page (a folder's overview) lists the folder's pages under its text.
  const doc = <>{body}<FolderPages permalink={metadata.permalink} isHome={isHome} /></>;

  const startEdit = useCallback(() => { setNotice(null); setView({ kind: 'edit' }); }, []);
  const startAction = useCallback((action: ReaderAction) => { setNotice(null); setView({ kind: 'edit', action }); }, []);
  useEffect(() => (page ? onEditRequest(startEdit) : undefined), [page, startEdit]);

  // A save from this tab that the built page does not show yet.
  useEffect(() => {
    if (page && hasPendingEdit(page.path)) setView((v) => (v.kind === 'read' ? { kind: 'saved', contentType } : v));
  }, [page]); // once per page (contentType is only recorded)

  // The dev server hot-reloaded the saved file: the built content is current again.
  useEffect(() => {
    if (view.kind === 'saved' && view.saved && view.contentType !== contentType) setView({ kind: 'read' });
  }, [view, contentType]);

  const backToRead = useCallback(() => setView({ kind: 'read' }), []);

  const noticeEl = notice && <div className="alert alert--info margin-bottom--md" role="status">{notice}</div>;
  if (!isBrowser) return doc;
  // Not editable (a frozen version, a generated list): still shows a notice from an editor exit that
  // navigated here, such as "Deleted <page>" on the folder page, and the rebuild status.
  if (!page) return <>{noticeEl}{doc}<RebuildStatus /></>;

  // Not while editing: the highlights go away with the layer and come back after the save.
  // Keyed by page: moving to another doc starts with that page's comments only (no card or panel carried over).
  // Comments are extra: if their chunk cannot load (offline, a deploy replaced it) or they fail, the page is
  // still shown, only without comments; without this boundary the error would replace the whole page.
  const comments = commentsOn && view.kind !== 'edit'
    ? <ErrorBoundary key={page.path} fallback={commentsUnavailable}><Suspense fallback={null}><CommentsMount page={page} /></Suspense></ErrorBoundary>
    : null;

  if (view.kind === 'edit') {
    return (
      <Suspense fallback={<><p className="margin-bottom--sm" role="status"><em>Loading editor...</em></p>{doc}</>}>
        <InPlaceEditorMount page={page} initialAction={view.action} onExit={(r) => {
          setNotice(r.notice ?? null);
          setFlashNotice(r.notice ?? null);
          if (r.changed) startRebuildWatch(r.changed.url);
          setView(r.saved ? { kind: 'saved', saved: { text: r.saved.text, commitSha: r.saved.commitSha, commitUrl: r.saved.commitUrl }, contentType } : { kind: 'read' });
        }} />
      </Suspense>
    );
  }

  if (view.kind === 'saved') {
    return (
      <>
        {noticeEl}
        <EditButton onEdit={startEdit} onAction={startAction} isFolderPage={page.isOverview} onPrefetch={() => void loadEditor()} before={comments} />
        <Suspense fallback={doc}>
          <SavedPreviewMount page={page} saved={view.saved} onGone={backToRead} />
        </Suspense>
        <RebuildStatus />
      </>
    );
  }

  return (
    <>
      {noticeEl}
      <EditButton onEdit={startEdit} onAction={startAction} isFolderPage={page.isOverview} onPrefetch={() => void loadEditor()} before={comments} />
      {doc}
      <RebuildStatus />
    </>
  );
}
