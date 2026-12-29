const { syncAllFeeds } = require('./services/feedSync')
const { exportProductsToJson } = require('./exportJson')

let isSyncing = false
let lastSyncTime = null
let lastSyncResult = null

async function runScheduledSync() {
  if (isSyncing) {
    console.log('⏰ Sync is already running, skipping scheduled execution.')
    return { status: 'already_running' }
  }

  isSyncing = true
  console.log('⏰ Starting automated background feed sync...')

  try {
    const result = await syncAllFeeds()
    await exportProductsToJson()

    lastSyncTime = new Date().toISOString()
    lastSyncResult = result
    console.log('⏰ Automated feed sync completed successfully at', lastSyncTime)

    return { status: 'success', timestamp: lastSyncTime, result }
  } catch (err) {
    console.error('❌ Error during automated feed sync:', err.message)
    lastSyncResult = { error: err.message }
    return { status: 'error', error: err.message }
  } finally {
    isSyncing = false
  }
}

function startCronScheduler(intervalHours = 24) {
  const intervalMs = intervalHours * 60 * 60 * 1000
  console.log(`⏰ Cron scheduler enabled: Syncing feeds every ${intervalHours} hours.`)

  // Schedule recurring interval
  setInterval(() => {
    runScheduledSync()
  }, intervalMs)
}

function getSyncStatus() {
  return {
    isSyncing,
    lastSyncTime,
    lastSyncResult,
  }
}

module.exports = {
  startCronScheduler,
  runScheduledSync,
  getSyncStatus,
}
