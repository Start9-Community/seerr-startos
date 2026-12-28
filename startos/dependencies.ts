import { i18n } from './i18n'
import { sdk } from './sdk'
import { storeJson } from './fileModels/store.json'

export const dependencies = sdk.Dependencies.of()
  .addDependency(
    sdk.Dependency.required('jellyfin', {
      description: i18n('Provides media libraries and user authentication.'),
      metadata: {
        title: 'Jellyfin',
        icon: 'node_modules/jellyfin-startos/icon.svg',
      },
      versionRange: '>=12.4:4',
      kind: 'running',
      healthChecks: ['primary'],
    }),
  )
  .addDependency(
    sdk.Dependency.optional('radarr', {
      description: i18n('Handles movie requests.'),
      metadata: {
        title: 'Radarr',
        icon: 'node_modules/radarr-startos/icon.svg',
      },
      versionRange: '>=6.4.4.10685:7',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        !!(await storeJson.read((s) => s.radarr).const(effects)),
    }),
  )
  .addDependency(
    sdk.Dependency.optional('sonarr', {
      description: i18n('Handles television requests.'),
      metadata: {
        title: 'Sonarr',
        icon: 'node_modules/sonarr-startos/icon.svg',
      },
      versionRange: '>=4.0.20.3014:9',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        !!(await storeJson.read((s) => s.sonarr).const(effects)),
    }),
  )
  .addDependency(
    sdk.Dependency.optional('lidarr', {
      description: i18n('Handles music requests.'),
      metadata: {
        title: 'Lidarr',
        icon: 'node_modules/lidarr-startos/icon.png',
      },
      versionRange: '>=3.1.6.5079:6',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        !!(await storeJson.read((s) => s.lidarr).const(effects)),
    }),
  )
  .addDependency(
    sdk.Dependency.optional('bazarr', {
      description: i18n('Provides subtitles.'),
      metadata: {
        title: 'Bazarr',
        icon: 'node_modules/bazarr-startos/icon.png',
      },
      versionRange: '>=1.6.3:0',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        !!(await storeJson.read((s) => s.bazarr).const(effects)),
    }),
  )
  .addDependency(
    sdk.Dependency.optional('audiobookshelf', {
      description: i18n('Holds the accounts you manage in User Access.'),
      metadata: {
        title: 'Audiobookshelf',
        icon: 'node_modules/audiobookshelf-startos/icon.svg',
      },
      versionRange: '>=3.0.1:0',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        !!(await storeJson.read((s) => s.audiobookshelf).const(effects)),
    }),
  )
