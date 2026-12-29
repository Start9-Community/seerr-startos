import { sdk } from '../sdk'
import { primaryUrl } from '../primaryUrl'
import { connectJellyfin } from './connectJellyfin'
import { setAdminPassword } from './setAdminPassword'
import { connectRadarr, connectSonarr, connectLidarr } from './connectArr'
import { connectBazarr, connectAudiobookshelf } from './connectServices'

export const actions = sdk.Actions.of()
  .addAction(connectJellyfin)
  .addAction(setAdminPassword)
  .addAction(primaryUrl.action)
  .addAction(connectRadarr)
  .addAction(connectSonarr)
  .addAction(connectLidarr)
  .addAction(connectBazarr)
  .addAction(connectAudiobookshelf)
