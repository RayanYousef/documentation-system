// The header card of a feature page: the name, version, status and owner, and what the feature is, on top
// of the page before its tabs. Shown for pages with `type: feature` (see DocItem/Content).
import React from 'react';
import clsx from 'clsx';
import Heading from '@theme/Heading';
import type { FeatureHeaderInfo } from './featureHeader';
import styles from './styles.module.css';

export function FeatureHeader({ info, withTitle }: { info: FeatureHeaderInfo; withTitle: boolean }) {
  return (
    <header className={styles.card} data-testid="feature-header">
      {withTitle ? <Heading as="h1" className={styles.title}>{info.title}</Heading> : <p className={styles.title}>{info.title}</p>}
      <dl className={styles.facts}>
        <div><dt>Version</dt><dd data-testid="feature-version">{info.version ?? 'not set'}</dd></div>
        <div><dt>Status</dt><dd><span className={clsx(styles.status, info.status && styles[info.status])}>{info.status ?? 'not set'}</span></dd></div>
        <div><dt>Owner</dt><dd>{info.owner ?? 'not set'}</dd></div>
      </dl>
      {info.description && <p className={styles.description}>{info.description}</p>}
    </header>
  );
}
