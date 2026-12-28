import { sdk } from '../sdk'
import { dependencies } from '../dependencies'
import { setInterfaces } from '../interfaces'
import { versionGraph } from '../versions'
import { actions } from '../actions'
import { restoreInit } from '../backups'
import { primaryUrlTask, seed, tasks } from './setup'

export const init = sdk.setupInit(
  restoreInit,
  versionGraph,
  setInterfaces,
  actions,
  dependencies,
  seed,
  tasks,
  primaryUrlTask,
)

export const uninit = sdk.setupUninit(versionGraph)
