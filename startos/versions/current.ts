import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { storeJson } from '../fileModels/store.json'
import { migrationWarning } from '../manifest/i18n'
import { appSettings } from '../utils'

const changelog =
  'https://github.com/DanCue44/Allseerr/blob/v3.5.2.35/CHANGELOG.md'

export const current = VersionInfo.of({
  version: '#allseerr:3.5.2.35:0',
  releaseNotes: {
    en_US: `First release of Allseerr for StartOS. Allseerr is a fork of Seerr that also handles music and subtitles.

**Switching from Seerr**

${migrationWarning.en_US}

[Full changelog](${changelog})`,
    es_ES: `Primera versión de Allseerr para StartOS. Allseerr es una bifurcación de Seerr que también gestiona música y subtítulos.

**Cambiar desde Seerr**

${migrationWarning.es_ES}

[Lista de cambios](${changelog})`,
    de_DE: `Erste Version von Allseerr für StartOS. Allseerr ist ein Fork von Seerr, der auch Musik und Untertitel verwaltet.

**Wechsel von Seerr**

${migrationWarning.de_DE}

[Alle Änderungen](${changelog})`,
    pl_PL: `Pierwsze wydanie Allseerr dla StartOS. Allseerr to fork Seerr, który obsługuje także muzykę i napisy.

**Przejście z Seerr**

${migrationWarning.pl_PL}

[Pełna lista zmian](${changelog})`,
    fr_FR: `Première version d’Allseerr pour StartOS. Allseerr est un fork de Seerr qui gère aussi la musique et les sous-titres.

**Passer de Seerr à Allseerr**

${migrationWarning.fr_FR}

[Liste des changements](${changelog})`,
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
    other: {
      // Allseerr's own migrators upgrade the database and settings on start.
      '>=3.5.2:0 && <3.5.3:0': {
        up: async ({ effects }) => {
          const url = await appSettings
            .read((s) => s.main.applicationUrl)
            .once()
          if (url) await storeJson.merge(effects, { primaryUrl: url })
        },
      },
    },
  },
})
