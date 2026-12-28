import { FileHelper } from '@start9labs/start-sdk'
import { sdk } from './sdk'
import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { primaryUrl } from './primaryUrl'
import {
  addArrMount,
  appSettings,
  arrAddress,
  arrIds,
  arrUrl,
  configMounts,
  jellyfinAddress,
  jellyfinUrl,
  maintain,
  ready,
  shelfAddress,
  uiPort,
} from './utils'

export const main = sdk.setupMain(async ({ effects }) => {
  const store = await storeJson.read().const(effects)
  if (!store?.jellyfinConfigured || !store.adminPassword)
    throw new Error(
      i18n('Complete the setup actions before starting Allseerr.'),
    )
  const address = await jellyfinAddress(effects).const()
  const providers = await Promise.all(
    arrIds.map(async (id) => ({
      id,
      desired: store[id],
      address: store[id] ? await arrAddress(effects, id).const() : null,
    })),
  )
  let mounts = configMounts()
  for (const { id, address } of providers)
    if (address) mounts = addArrMount(mounts, id)
  const sub = sdk.SubContainer.of(
    effects,
    { imageId: 'seerr' },
    mounts,
    'seerr-sub',
  )
  const connections: Record<string, unknown> = {}
  for (const { id, desired, address } of providers) {
    const apiKey = address
      ? (
          await FileHelper.string(await sub.subpath(`/mnt/${id}/api-key`))
            .read()
            .const(effects)
        )?.trim()
      : null
    connections[id] = desired
      ? { ...desired, address, apiKey, url: await arrUrl(effects, id) }
      : null
  }
  connections.bazarr = store.bazarr
    ? {
        ...store.bazarr,
        address: await arrAddress(effects, 'bazarr').const(),
        url: await arrUrl(effects, 'bazarr'),
      }
    : store.bazarr
  await maintain(effects, {
    mode: 'reconcile',
    address,
    jellyfinUrl: await jellyfinUrl(effects),
    applicationUrl: (await primaryUrl.bestUsable(effects).const())?.replace(
      /\/$/,
      '',
    ),
    urlChosen: !!store.primaryUrl,
    email: store.email,
    adminPassword: store.adminPassword,
    ...connections,
    audiobookshelf: store.audiobookshelf
      ? {
          url: store.audiobookshelf,
          address: await shelfAddress(effects).const(),
        }
      : store.audiobookshelf,
  })
  await sub.writeFile('/app/startos-root-ca.crt', await sdk.getRootCa(effects))
  return sdk.Daemons.of(effects)
    .addDaemon('primary', {
      subcontainer: sub,
      exec: {
        command: sdk.useEntrypoint(),
        env: {
          HOST: '::',
          PORT: String(uiPort),
          TZ: 'Etc/UTC',
          NODE_EXTRA_CA_CERTS: '/app/startos-root-ca.crt',
          NEXT_TELEMETRY_DISABLED: '1',
        },
      },
      ready: {
        display: i18n('Web Interface'),
        gracePeriod: 60000,
        fn: () => ready(`http://127.0.0.1:${uiPort}/api/v1/settings/public`),
      },
      requires: [],
    })
    .addHealthCheck('jellyfin', {
      ready: {
        display: i18n('Jellyfin Connection'),
        fn: async () => {
          const key = await appSettings.read((s) => s.jellyfin.apiKey).once()
          return ready(address && key ? `http://${address}/System/Info` : '', {
            Authorization: `MediaBrowser Client="Allseerr", Device="StartOS Health", DeviceId="seerr-health", Version="1", Token="${key ?? ''}"`,
          })
        },
      },
      requires: ['primary'],
    })
})
