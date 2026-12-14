// The branded welcome banner shown at the top of the docs home page (root index.md).
// Pulls title and tagline from platform.config.js and uses only --theme-* variables.
import React from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { usePlatformConfig } from '@site/src/platform/usePlatformConfig';
import styles from './styles.module.css';

export function BrandHero() {
  const platform = usePlatformConfig();
  const logoSrc = useBaseUrl('/img/logo.png');
  const heroSrc = useBaseUrl('/img/oxi-hero.webp');
  const howToUse = useBaseUrl('/how-to-use/');
  const gettingStarted = useBaseUrl('/getting-started');

  return (
    <section className={styles.hero} aria-label="Welcome banner" data-testid="brand-hero">
      <div className={styles.copy}>
        <span className={styles.badge}>
          <img src={logoSrc} alt="" className={styles.badgeLogo} />
          <span>{platform.navbarTitle}</span>
        </span>
        <h2 className={styles.title}>{platform.title}</h2>
        <p className={styles.tagline}>{platform.tagline}</p>
        <div className={styles.actions}>
          <Link className={styles.primaryBtn} to={howToUse}>How to use these docs</Link>
          <Link className={styles.secondaryBtn} to={gettingStarted}>Getting started</Link>
        </div>
      </div>
      <div className={styles.visual}>
        <img
          src={heroSrc}
          alt="Oxi, the PraxiLabs virtual lab mascot, presenting holographic science documentation"
          className={styles.artwork}
        />
      </div>
    </section>
  );
}
