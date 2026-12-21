import { app, BrowserWindow, ipcMain } from 'electron';
import { autoUpdater, UpdateInfo, ProgressInfo } from 'electron-updater';

export type UpdateState =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'
  | 'unsupported';

export interface UpdateStatus {
  state: UpdateState;
  currentVersion: string;
  availableVersion?: string;
  releaseNotes?: string;
  downloadProgress?: number;
  message?: string;
}

let currentStatus: UpdateStatus = {
  state: 'idle',
  currentVersion: app.getVersion(),
};

let mainWinRef: BrowserWindow | null = null;
let isManualCheck = false;
let initialized = false;

function broadcastStatus(next: Partial<UpdateStatus>) {
  currentStatus = {
    ...currentStatus,
    currentVersion: app.getVersion(),
    ...next,
  };
  if (mainWinRef && !mainWinRef.isDestroyed()) {
    mainWinRef.webContents.send('updater:status', currentStatus);
  }
}

function formatReleaseNotes(notes: UpdateInfo['releaseNotes']): string | undefined {
  if (!notes) return undefined;
  if (typeof notes === 'string') return notes.replace(/<[^>]+>/g, '').trim();
  if (Array.isArray(notes)) {
    return notes
      .map((n) => (typeof n === 'string' ? n : n?.note || ''))
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();
  }
  return undefined;
}

export function initAutoUpdater(win: BrowserWindow) {
  mainWinRef = win;

  if (!initialized) {
    initialized = true;

    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = false;

    autoUpdater.on('checking-for-update', () => {
      broadcastStatus({
        state: 'checking',
        message: 'Checking GitHub Releases for updates...',
      });
    });

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      isManualCheck = false;
      broadcastStatus({
        state: 'available',
        availableVersion: info.version,
        releaseNotes: formatReleaseNotes(info.releaseNotes),
        downloadProgress: 0,
        message: `New version v${info.version} is available!`,
      });
    });

    autoUpdater.on('update-not-available', () => {
      const wasManual = isManualCheck;
      isManualCheck = false;
      broadcastStatus({
        state: wasManual ? 'not-available' : 'idle',
        availableVersion: undefined,
        downloadProgress: undefined,
        message: wasManual ? 'You are already running the latest version.' : undefined,
      });
    });

    autoUpdater.on('download-progress', (progress: ProgressInfo) => {
      broadcastStatus({
        state: 'downloading',
        downloadProgress: Math.round(progress.percent || 0),
        message: `Downloading update... ${Math.round(progress.percent || 0)}%`,
      });
    });

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      broadcastStatus({
        state: 'downloaded',
        availableVersion: info.version,
        downloadProgress: 100,
        message: `Update v${info.version} is ready to install.`,
      });
    });

    autoUpdater.on('error', (err: Error) => {
      const wasManual = isManualCheck;
      isManualCheck = false;
      console.warn('[AutoUpdater] Update check error:', err?.message || err);

      if (wasManual) {
        broadcastStatus({
          state: 'error',
          message: err?.message || 'Unable to check for updates. Verify internet connection.',
        });
      } else {
        // Silent fallback when shop PC is offline during background startup check
        broadcastStatus({ state: 'idle', message: undefined });
      }
    });
  }

  // Trigger a quiet background update check 8 seconds after startup in packaged builds
  if (app.isPackaged) {
    setTimeout(() => {
      if (currentStatus.state === 'idle') {
        isManualCheck = false;
        autoUpdater.checkForUpdates().catch(() => {});
      }
    }, 8000);
  }
}

export function registerUpdaterIpcHandlers() {
  ipcMain.handle('updater:getStatus', async () => {
    return currentStatus;
  });

  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      broadcastStatus({
        state: 'unsupported',
        message: 'Auto-update checks run in the installed desktop app (.exe).',
      });
      return currentStatus;
    }

    try {
      isManualCheck = true;
      await autoUpdater.checkForUpdates();
    } catch (err: any) {
      isManualCheck = false;
      broadcastStatus({
        state: 'error',
        message: err?.message || 'Failed to check for updates.',
      });
    }
    return currentStatus;
  });

  ipcMain.handle('updater:download', async () => {
    if (!app.isPackaged) {
      return { success: false, message: 'Download is only supported in packaged desktop builds.' };
    }
    try {
      broadcastStatus({
        state: 'downloading',
        downloadProgress: 0,
        message: 'Starting update download...',
      });
      await autoUpdater.downloadUpdate();
      return { success: true };
    } catch (err: any) {
      broadcastStatus({
        state: 'error',
        message: err?.message || 'Failed to download update.',
      });
      return { success: false, message: err?.message || 'Download failed.' };
    }
  });

  ipcMain.handle('updater:install', async () => {
    if (!app.isPackaged) return;
    setImmediate(() => {
      autoUpdater.quitAndInstall(false, true);
    });
  });
}
