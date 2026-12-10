// The platform config of this build. docusaurus.config.js loads it (platform.config.js, or the file named by
// PLATFORM_CONFIG) and hands it to the browser as `customFields.platform`, so one site build follows one config.
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import type { PlatformConfig } from '@platform/contracts';

export function usePlatformConfig(): PlatformConfig {
  const { siteConfig } = useDocusaurusContext();
  const config = siteConfig.customFields?.['platform'];
  if (!config) throw new Error('customFields.platform is missing from docusaurus.config.js');
  return config as PlatformConfig;
}
