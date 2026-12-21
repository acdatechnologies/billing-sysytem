import { BrowserWindow, dialog, app } from 'electron';
import path from 'path';
import fs from 'fs';

export interface PrintOptions {
  printerName?: string;
  silent?: boolean;
  paperFormat?: '58mm' | '80mm' | 'A4' | 'A5' | string;
  paperSize?: '58mm' | '80mm' | 'A4' | 'A5' | string;
  htmlContent: string;
}

function normalizePaperFormat(raw?: string): '58mm' | '80mm' | 'A4' | 'A5' {
  if (raw === '58mm' || raw === '80mm' || raw === 'A4' || raw === 'A5') {
    return raw;
  }
  return 'A4';
}

export async function getInstalledPrinters(window: BrowserWindow) {
  try {
    const printers = await window.webContents.getPrintersAsync();
    return printers.map((p: any) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      description: p.description,
      isDefault: p.isDefault,
      status: p.status,
    }));
  } catch (err) {
    console.error('[PrintService] Failed to list printers:', err);
    return [];
  }
}

export async function printHtml(options: PrintOptions): Promise<{ success: boolean; message: string }> {
  const format = normalizePaperFormat(options.paperFormat || options.paperSize);

  return new Promise((resolve, reject) => {
    // Create an invisible background BrowserWindow for clean, deterministic rendering
    const printWindow = new BrowserWindow({
      show: false,
      width: format === '58mm' ? 220 : format === '80mm' ? 310 : 800,
      height: 900,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    const fullHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            @page {
              margin: ${format.endsWith('mm') ? '2mm' : '10mm'};
              size: ${
                format === '58mm'
                  ? '58mm auto'
                  : format === '80mm'
                  ? '80mm auto'
                  : format === 'A5'
                  ? 'A5'
                  : 'A4'
              };
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
              margin: 0;
              padding: ${format.endsWith('mm') ? '4px' : '16px'};
              color: #111827;
              background: #fff;
              font-size: ${format === '58mm' ? '10px' : format === '80mm' ? '11px' : '12px'};
            }
            * { box-sizing: border-box; }
          </style>
        </head>
        <body>
          ${options.htmlContent}
        </body>
      </html>
    `;

    printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(fullHtml)}`);

    printWindow.webContents.on('did-finish-load', () => {
      // Determine pageSize configuration
      let pageSize: any = 'A4';
      if (format === 'A5') pageSize = 'A5';
      else if (format === '58mm') pageSize = { width: 58000, height: 200000 };
      else if (format === '80mm') pageSize = { width: 80000, height: 297000 };

      printWindow.webContents.print(
        {
          silent: options.silent ?? false,
          printBackground: true,
          deviceName: options.printerName || '',
          pageSize,
          margins: {
            marginType: format.endsWith('mm') ? 'none' : 'default',
          },
        },
        (success, failureReason) => {
          printWindow.destroy();
          if (success) {
            resolve({ success: true, message: 'Print job dispatched successfully.' });
          } else {
            resolve({ success: false, message: `Printing failed: ${failureReason}` });
          }
        }
      );
    });

    printWindow.webContents.on('did-fail-load', () => {
      printWindow.destroy();
      reject(new Error('Failed to load invoice layout into print engine.'));
    });
  });
}

export async function exportToPdfFile(
  parentWindow: BrowserWindow,
  htmlContent: string,
  paperFormat?: '58mm' | '80mm' | 'A4' | 'A5' | string,
  defaultFileName = 'VND_Invoice.pdf'
): Promise<{ success: boolean; filePath?: string; message: string }> {
  const format = normalizePaperFormat(paperFormat);
  const saveResult = await dialog.showSaveDialog(parentWindow, {
    title: 'Save Invoice as PDF',
    defaultPath: path.join(app.getPath('documents'), defaultFileName),
    filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
  });

  if (saveResult.canceled || !saveResult.filePath) {
    return { success: false, message: 'Save cancelled by user.' };
  }

  const pdfWindow = new BrowserWindow({
    show: false,
    width: 800,
    height: 1000,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const fullHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          @page {
            margin: ${format.endsWith('mm') ? '4mm' : '10mm'};
            size: ${
              format === '58mm'
                ? '58mm auto'
                : format === '80mm'
                ? '80mm auto'
                : format === 'A5'
                ? 'A5'
                : 'A4'
            };
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            margin: 0;
            padding: ${format.endsWith('mm') ? '4px' : '20px'};
            color: #111827;
            background: #fff;
            font-size: ${format === '58mm' ? '10px' : format === '80mm' ? '11px' : '12px'};
          }
          * { box-sizing: border-box; }
        </style>
      </head>
      <body>
        ${htmlContent}
      </body>
    </html>
  `;

  return new Promise((resolve, reject) => {
    pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(fullHtml)}`);

    pdfWindow.webContents.on('did-finish-load', async () => {
      try {
        let pageSize: any = 'A4';
        if (format === 'A5') pageSize = 'A5';
        else if (format === '58mm') pageSize = { width: 58000, height: 200000 };
        else if (format === '80mm') pageSize = { width: 80000, height: 297000 };

        const pdfData = await pdfWindow.webContents.printToPDF({
          printBackground: true,
          pageSize,
          margins: {
            marginType: format.endsWith('mm') ? 'none' : 'default',
          } as any,
        });

        fs.writeFileSync(saveResult.filePath!, pdfData);
        pdfWindow.destroy();

        resolve({
          success: true,
          filePath: saveResult.filePath,
          message: 'PDF exported successfully.',
        });
      } catch (err: any) {
        pdfWindow.destroy();
        resolve({ success: false, message: err.message || 'Failed to generate PDF' });
      }
    });

    pdfWindow.webContents.on('did-fail-load', () => {
      pdfWindow.destroy();
      reject(new Error('Failed to load invoice layout into PDF engine.'));
    });
  });
}
