import { FileHelper, T, z } from '@start9labs/start-sdk'
import {
  uiHostId as jellyfinHostId,
  uiPort as jellyfinPort,
} from 'jellyfin-startos/startos/utils'
import {
  uiHostId as radarrHostId,
  uiPort as radarrPort,
} from 'radarr-startos/startos/utils'
import {
  uiHostId as sonarrHostId,
  uiPort as sonarrPort,
} from 'sonarr-startos/startos/utils'
import { manifest as radarrManifest } from 'radarr-startos/startos/manifest'
import { manifest as sonarrManifest } from 'sonarr-startos/startos/manifest'
import {
  uiHostId as lidarrHostId,
  uiPort as lidarrPort,
} from 'lidarr-startos/startos/utils'
import { manifest as lidarrManifest } from 'lidarr-startos/startos/manifest'
import {
  uiHostId as bazarrHostId,
  uiPort as bazarrPort,
} from 'bazarr-startos/startos/utils'
import { uiPort as shelfPort } from 'audiobookshelf-startos/startos/utils'
import { sdk } from './sdk'
import { i18n } from './i18n'

export const uiPort = 5055
export const uiHostId = 'ui-multi'
export const uiInterfaceId = 'ui'
export const arrIds = ['radarr', 'sonarr', 'lidarr'] as const
export type ArrId = (typeof arrIds)[number]
export const arrServices = {
  lidarr: {
    title: 'Lidarr',
    hostId: lidarrHostId,
    port: lidarrPort,
    api: 'v1',
  },
  bazarr: { title: 'Bazarr', hostId: bazarrHostId, port: bazarrPort, api: '' },
  radarr: {
    title: 'Radarr',
    hostId: radarrHostId,
    port: radarrPort,
    api: 'v3',
  },
  sonarr: {
    title: 'Sonarr',
    hostId: sonarrHostId,
    port: sonarrPort,
    api: 'v3',
  },
} as const

export function jellyfinAddress(effects: T.Effects) {
  return sdk.host.getBridgeAddress(effects, {
    packageId: 'jellyfin',
    hostId: jellyfinHostId,
    internalPort: jellyfinPort,
    ssl: false,
  })
}

async function uiUrls(
  effects: T.Effects,
  packageId: string,
  hostId: string,
  port: number,
) {
  const host = await sdk.host.get(effects, { packageId, hostId }).once()
  const address = host?.bindings[port]?.interfaces.ui?.addressInfo.nonLocal
  const rank = (h: T.HostnameInfo) =>
    h.metadata.kind === 'public-domain'
      ? 0
      : h.hostname.endsWith('.local')
        ? 1
        : 2
  return (
    address
      ?.format('hostname-info')
      .filter((h) => h.ssl)
      .sort((a, b) => rank(a) - rank(b))
      .map((h) => address.toUrl(h).replace(/\/$/, '')) ?? []
  )
}

export const shelfUrls = (effects: T.Effects) =>
  uiUrls(effects, 'audiobookshelf', 'ui-multi', shelfPort)

export const shelfAddress = (effects: T.Effects) =>
  sdk.host.getBridgeAddress(effects, {
    packageId: 'audiobookshelf',
    hostId: 'ui-multi',
    internalPort: shelfPort,
    ssl: false,
  })

export const jellyfinUrl = async (effects: T.Effects) =>
  (await uiUrls(effects, 'jellyfin', jellyfinHostId, jellyfinPort))[0]

export const arrUrl = async (
  effects: T.Effects,
  id: keyof typeof arrServices,
) =>
  (await uiUrls(effects, id, arrServices[id].hostId, arrServices[id].port))[0]

export function arrAddress(effects: T.Effects, id: keyof typeof arrServices) {
  const service = arrServices[id]
  return sdk.host.getBridgeAddress(effects, {
    packageId: id,
    hostId: service.hostId,
    internalPort: service.port,
    ssl: false,
  })
}

export function configMounts() {
  return sdk.Mounts.of().mountVolume({
    volume: sdk.volumes.main,
    subpath: null,
    mountpoint: '/app/config',
    readonly: false,
  })
}

export function addArrMount(
  mounts: ReturnType<typeof configMounts>,
  id: ArrId,
) {
  return mounts.mountDependency<
    typeof radarrManifest | typeof sonarrManifest | typeof lidarrManifest
  >({
    dependencyId: id,
    volumeId: 'public',
    subpath: null,
    mountpoint: `/mnt/${id}`,
    readonly: true,
  })
}

export async function readArr(
  effects: T.Effects,
  id: keyof typeof arrServices,
  suppliedKey?: string,
) {
  const address = await arrAddress(effects, id).once()
  if (!address)
    throw new Error(
      i18n('Install and start the selected service, then try again.'),
    )
  const apiKey =
    id === 'bazarr'
      ? suppliedKey
      : await sdk.SubContainer.withTemp(
          effects,
          { imageId: 'seerr' },
          addArrMount(sdk.Mounts.of(), id),
          'read-integration-key',
          async (sub) =>
            (
              await FileHelper.string(sub.subpath(`/mnt/${id}/api-key`))
                .read()
                .once()
            )?.trim(),
        )
  if (!apiKey)
    throw new Error(i18n('The selected service has not published an API key.'))
  const base = id === 'bazarr' ? 'api' : 'api/' + arrServices[id].api
  async function get(path: string): Promise<unknown> {
    const response = await fetch(`http://${address}/${base}/${path}`, {
      headers: { 'X-Api-Key': apiKey! },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    }).catch(() => null)
    if (!response?.ok)
      throw new Error(i18n('The selected service rejected the connection.'))
    return response.json()
  }
  return { address, apiKey, get }
}

// Runs inside the pinned upstream image, using its own credential and settings models.
export const maintenanceScript = String.raw`
const fs = require('node:fs');
const db = require('/app/dist/datasource').default;
const { User } = require('/app/dist/entity/User');
const { UserType } = require('/app/dist/constants/user');
const { Permission } = require('/app/dist/lib/permissions');
const { MediaServerType } = require('/app/dist/constants/server');
const { getSettings } = require('/app/dist/lib/settings');
const JellyfinAPI = require('/app/dist/api/jellyfin').default;
async function run(input) {
  fs.mkdirSync('/app/config/db', { recursive: true });
  await db.initialize();
  try {
    if (input.mode !== 'password') {
      await db.query('PRAGMA foreign_keys=OFF');
      await db.runMigrations();
      await db.query('PRAGMA foreign_keys=ON');
    }
    const users = db.getRepository(User);
    let owner = await users.findOne({ where: { id: 1 } });
    if (input.mode === 'password') {
      if (!owner) throw new Error(input.errors.connectFirst);
      await owner.setPassword(input.password);
      await users.save(owner);
      return;
    }
    const settingsPath = '/app/config/settings.json';
    if (fs.existsSync(settingsPath)) JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    const settings = await getSettings().load();
    if (input.mode === 'connect') {
      const deviceId = 'BOT_seerr';
      const client = new JellyfinAPI('http://' + input.address, undefined, deviceId);
      const account = await client.login(input.username, input.password).catch(e => {
        throw e.statusCode === 401 ? new Error(input.errors.loginRejected) : e;
      });
      if (!account.User.Policy.IsAdministrator) throw new Error(input.errors.administratorRequired);
      const tokenClient = new JellyfinAPI('http://' + input.address, account.AccessToken, deviceId);
      let apiKey = settings.jellyfin.apiKey;
      if (settings.jellyfin.serverId !== account.User.ServerId) apiKey = '';
      if (apiKey) {
        try { await new JellyfinAPI('http://' + input.address, apiKey, deviceId).getSystemInfo(); }
        catch { apiKey = ''; }
      }
      if (!apiKey) apiKey = await tokenClient.createApiToken('Allseerr');
      owner = owner || new User({ id: 1 });
      Object.assign(owner, {
        email: input.email, jellyfinUsername: account.User.Name,
        jellyfinUserId: account.User.Id, jellyfinDeviceId: deviceId,
        jellyfinAuthToken: account.AccessToken, permissions: Permission.ADMIN,
        avatar: '/avatarproxy/' + account.User.Id + '?v=0', userType: UserType.JELLYFIN,
      });
      await users.save(owner);
      settings.jellyfin = { ...settings.jellyfin, name: await client.getServerName(),
        serverId: account.User.ServerId, apiKey };
    }
    if (!owner) throw new Error(input.errors.connectFirst);
    if (input.adminPassword) {
      const saved = await users.createQueryBuilder('user').addSelect('user.password').where('user.id = :id', { id: 1 }).getOneOrFail();
      if (!(await saved.passwordMatch(input.adminPassword))) {
        await saved.setPassword(input.adminPassword);
        await users.save(saved);
      }
    }
    if (input.email) { owner.email = input.email; await users.save(owner); }
    settings.main = { ...settings.main, mediaServerType: MediaServerType.JELLYFIN,
      localLogin: true, mediaServerLogin: true, versionCheck: false };
    if (input.mode === 'connect') settings.main.newPlexLogin = false;
    settings.network = { ...settings.network, trustProxy: true };
    settings.public = { ...settings.public, initialized: true };
    if (input.address) {
      const url = new URL('http://' + input.address);
      settings.jellyfin = { ...settings.jellyfin, ip: url.hostname, port: Number(url.port), useSsl: false, urlBase: '' };
    }
    settings.jellyfin.externalHostname ||= input.jellyfinUrl || '';
    if (input.applicationUrl) settings.main.applicationUrl = input.applicationUrl;
    if (input.bazarr === null) {
      settings.bazarr = {hostname:'', port:0, apiKey:'', useSsl:false, urlBase:'', externalUrl:''};
    } else if (input.bazarr?.address) {
      const url = new URL('http://' + input.bazarr.address);
      settings.bazarr = {hostname:url.hostname, port:Number(url.port), apiKey:input.bazarr.apiKey, useSsl:false, urlBase:'',
        externalUrl:settings.bazarr?.externalUrl || input.bazarr.url || ''};
    }
    if (input.audiobookshelf === null) {
      settings.userAccess = { ...settings.userAccess, audiobookshelf: { url: '', publicUrl: '', apiKey: '', username: '', password: '' } };
    } else if (input.audiobookshelf?.address) {
      settings.userAccess = { ...settings.userAccess, audiobookshelf: { ...settings.userAccess.audiobookshelf,
        url: 'http://' + input.audiobookshelf.address, publicUrl: input.audiobookshelf.url, removed: false } };
    }
    for (const id of ['radarr', 'sonarr', 'lidarr']) {
      if (!Object.hasOwn(input, id)) continue;
      const desired = input[id];
      const name = id[0].toUpperCase() + id.slice(1) + ' (StartOS)';
      const previous = settings[id].find(s => s.name === name);
      if (desired === null) { settings[id] = settings[id].filter(s => s.name !== name); continue; }
      if (!desired.address || !desired.apiKey) continue;
      const url = new URL('http://' + desired.address);
      const entry = { ...previous, id: previous?.id ?? Math.max(-1, ...settings[id].map(s => s.id)) + 1,
        name, hostname: url.hostname, port: Number(url.port), apiKey: desired.apiKey,
        useSsl: false, baseUrl: '', externalUrl: previous?.externalUrl || desired.url || '', activeProfileId: desired.profileId,
        activeProfileName: desired.profileName, activeDirectory: desired.rootFolder,
        tags: previous?.tags ?? [], is4k: false, isDefault: true,
        syncEnabled: true, preventSearch: previous?.preventSearch ?? false,
        tagRequests: previous?.tagRequests ?? false, overrideRule: previous?.overrideRule ?? [],
      };
      if (id === 'radarr') entry.minimumAvailability = previous?.minimumAvailability ?? 'released';
      else if (id === 'lidarr') Object.assign(entry, { activeMetadataProfileId: desired.metadataProfileId,
        activeMetadataProfileName: desired.metadataProfileName });
      else Object.assign(entry, { seriesType: previous?.seriesType ?? 'standard',
        animeSeriesType: previous?.animeSeriesType ?? 'anime', enableSeasonFolders: previous?.enableSeasonFolders ?? true,
        monitorNewItems: previous?.monitorNewItems ?? 'all' });
      settings[id] = settings[id].filter(s => s.name !== name).map(s => s.is4k ? s : { ...s, isDefault: false }).concat(entry);
    }
    await settings.save();
  } finally { await db.destroy(); }
}
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => input += chunk);
process.stdin.on('end', () => run(JSON.parse(input)).then(() => process.exit(0)).catch(error => {
  console.error(error.message || error.errorCode); process.exit(1);
}));
`

export async function maintain(
  effects: T.Effects,
  input: Record<string, unknown>,
) {
  await sdk.SubContainer.withTemp(
    effects,
    { imageId: 'seerr' },
    configMounts(),
    'seerr-maintenance',
    async (sub) => {
      await sub.execFail(['chown', '-R', '1000:1000', '/app/config'], {
        user: 'root',
      })
      await sub.execFail(['node', '-e', maintenanceScript], {
        user: 'node',
        cwd: '/app',
        input: JSON.stringify({
          ...input,
          errors: {
            connectFirst: i18n('Connect Jellyfin first.'),
            administratorRequired: i18n(
              'A Jellyfin administrator account is required.',
            ),
            loginRejected: i18n('Jellyfin rejected the username or password.'),
          },
        }),
        timeout: 120000,
      })
    },
  )
}

export const appSettings = FileHelper.json(
  { base: sdk.volumes.main, subpath: 'settings.json' },
  z.looseObject({
    main: z
      .looseObject({ applicationUrl: z.string().catch('') })
      .catch({ applicationUrl: '' }),
    jellyfin: z
      .looseObject({ apiKey: z.string().catch('') })
      .catch({ apiKey: '' }),
  }),
)

export async function ready(url: string, headers?: Record<string, string>) {
  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(5000),
    })
    if (response.ok)
      return {
        result: 'success' as const,
        message: i18n('The service is ready.'),
      }
  } catch {}
  return {
    result: 'failure' as const,
    message: i18n(
      'The service is unreachable. Check its health and connection settings.',
    ),
  }
}
