import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

const connection = z.looseObject({
  profileId: z.number().int().positive(),
  profileName: z.string(),
  rootFolder: z.string(),
})

const withMetadata = connection.extend({
  metadataProfileId: z.number().int().positive(),
  metadataProfileName: z.string(),
})
const shape = z.looseObject({
  jellyfinConfigured: z.boolean().catch(false),
  email: z.string().nullable().catch(null),
  adminPassword: z.string().nullable().catch(null),
  primaryUrl: z.string().nullable().catch(null),
  radarr: connection.nullable().catch(null),
  sonarr: connection.nullable().catch(null),
  lidarr: withMetadata.nullable().catch(null),
  // Absent means leave the user's single-server settings alone.
  bazarr: z
    .looseObject({ apiKey: z.string() })
    .nullable()
    .optional()
    .catch(undefined),
  audiobookshelf: z.string().nullable().optional().catch(undefined),
})
export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: 'store.json' },
  shape,
)
export type Store = z.infer<typeof shape>
