import { setupManifest } from '@start9labs/start-sdk'
import { long, migrationWarning, short } from './i18n'

// Any package revision of the Seerr release Allseerr is based on.
export const seerrRange = '>=3.5.2:0 && <=3.5.2:999'

export const manifest = setupManifest({
  id: 'seerr',
  title: 'Allseerr',
  license: 'MIT',
  packageRepo: 'https://github.com/Start9-Community/seerr-startos',
  upstreamRepo: 'https://github.com/DanCue44/Allseerr',
  marketingUrl: 'https://github.com/DanCue44/Allseerr',
  donationUrl: null,
  description: { short, long },
  preDownloadAlert: {
    message: migrationWarning,
    when: { sourceVersion: seerrRange },
  },
  volumes: ['main', 'startos'],
  images: {
    seerr: {
      source: {
        dockerTag:
          'ghcr.io/dancue44/allseerr:3.5.2.35@sha256:24247327eb8dede521097eff3998bbb8591a40182cadbd9f5662b8d74cd5874f',
      },
      arch: ['x86_64'],
      emulateMissing: false,
    },
  },
})
