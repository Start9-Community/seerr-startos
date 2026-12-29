import { z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { i18n } from '../i18n'
import { storeJson } from '../fileModels/store.json'
import { readArr, shelfUrls } from '../utils'

function saved() {
  return {
    version: '1' as const,
    title: i18n('Connection Saved'),
    message: i18n('The connection will be applied when Allseerr starts.'),
    result: null,
  }
}

export const connectBazarr = sdk.Action.withInput(
  'connect-bazarr',
  {
    name: i18n('Connect Bazarr'),
    description: i18n(
      'Enter the Bazarr API key to replace the subtitle connection. Changes restart Allseerr.',
    ),
    warning: null,
    allowedStatuses: 'any',
    group: i18n('Connections'),
    visibility: 'enabled',
  },
  sdk.InputSpec.of({
    connection: sdk.Value.union({
      name: i18n('Connection'),
      default: 'disabled',
      variants: sdk.Variants.of({
        disabled: { name: i18n('Disabled'), spec: sdk.InputSpec.of({}) },
        enabled: {
          name: i18n('Enabled'),
          spec: sdk.InputSpec.of({
            apiKey: sdk.Value.text({
              name: i18n('API Key'),
              required: true,
              masked: true,
              default: null,
            }),
          }),
        },
      }),
    }),
  }),
  async () => ({
    connection: (await storeJson.read((s) => s.bazarr).once())
      ? { selection: 'enabled' as const, value: { apiKey: undefined } }
      : { selection: 'disabled' as const, value: {} },
  }),
  async ({ effects, input: { connection } }) => {
    if (connection.selection === 'disabled') {
      if (await storeJson.read((s) => s.bazarr).once())
        await storeJson.merge(effects, { bazarr: null })
    } else {
      const apiKey = connection.value.apiKey.trim()
      const status = await (
        await readArr(effects, 'bazarr', apiKey)
      ).get('system/status')
      if (
        !z
          .looseObject({ data: z.looseObject({ bazarr_version: z.string() }) })
          .safeParse(status).success
      )
        throw new Error(i18n('The selected service rejected the connection.'))
      await storeJson.merge(effects, { bazarr: { apiKey } })
    }
    return saved()
  },
)

export const connectAudiobookshelf = sdk.Action.withInput(
  'connect-audiobookshelf',
  {
    name: i18n('Connect Audiobookshelf'),
    description: i18n(
      'Manage Audiobookshelf accounts from Allseerr. Choose the address people open Audiobookshelf at. Disabling clears the saved API key. Changes restart Allseerr.',
    ),
    warning: null,
    allowedStatuses: 'any',
    group: i18n('Connections'),
    visibility: 'enabled',
  },
  async ({ effects }) => {
    const urls = await shelfUrls(effects)
    const stored = await storeJson.read((s) => s.audiobookshelf).once()
    if (stored) urls.push(stored)
    const values: Record<string, string> = { disabled: i18n('Disabled') }
    for (const url of urls) values[url] = url
    return sdk.InputSpec.of({
      url: sdk.Value.select({
        name: i18n('Connection'),
        values,
        default: 'disabled',
      }),
    })
  },
  async () => ({
    url: (await storeJson.read((s) => s.audiobookshelf).once()) ?? 'disabled',
  }),
  async ({ effects, input }) => {
    if (input.url === 'disabled') {
      if (await storeJson.read((s) => s.audiobookshelf).once())
        await storeJson.merge(effects, { audiobookshelf: null })
    } else {
      if (!(await shelfUrls(effects)).includes(input.url))
        throw new Error(
          i18n('Install and start the selected service, then try again.'),
        )
      await storeJson.merge(effects, { audiobookshelf: input.url })
    }
    return saved()
  },
)
