// Whether the current doc can be edited in place (Latest docs, editing enabled).
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import { usePluginData } from '@docusaurus/useGlobalData';
import { isGeneratedFolderList, toEditablePage, type EditablePage } from '@site/src/platform/inplace/pagePath';

export interface EditableState {
  /** The page to edit, or null. */
  page: EditablePage | null;
  /** A page of a frozen version (never editable; no edit link at all). */
  frozen: boolean;
  /** A folder list that OKF Core generates before each build (never edited; no edit link at all). */
  generated: boolean;
}

export function useEditablePage(): EditableState {
  const { metadata } = useDoc();
  const data = usePluginData('platform-inplace-edit') as { enabled?: boolean } | undefined;
  const frozen = metadata.version !== 'current';
  const generated = isGeneratedFolderList(metadata.source);
  const page = data?.enabled ? toEditablePage({ source: metadata.source, version: metadata.version, title: metadata.title }) : null;
  return { page, frozen, generated };
}
