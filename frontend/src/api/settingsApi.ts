import { getElectronAPI, restRequest } from './apiClient';
import { AppUpdateStatus, BusinessInfo, PrinterDevice } from '../types';

export interface PrinterSettingsInput {
  paperSize: string;
  defaultPrinter?: string;
}

export interface PrintInvoiceOptions {
  invoiceId?: string;
  htmlContent: string;
  paperSize?: string;
  printerName?: string;
  silent?: boolean;
}

export interface ExportPDFInput {
  htmlContent: string;
  defaultFilename?: string;
  paperSize?: string;
}

export const settingsApi = {
  // Get system & app information
  async getAppInfo(): Promise<any> {
    const electron = getElectronAPI();
    if (electron) {
      return await electron.getAppInfo();
    }
    return {
      appName: 'VND Tech Billing Software',
      version: '1.0.0',
      environment: 'Web Browser Mode',
    };
  },

  // Get business details
  async getBusinessInfo(): Promise<BusinessInfo | null> {
    const electron = getElectronAPI();
    if (electron) {
      return await electron.getBusinessInfo();
    }
    try {
      const token = localStorage.getItem('vnd_cloud_token');
      if (!token) return null;
      const res = await restRequest<{ success: boolean; business: any }>('/auth/me');
      const b = res?.business;
      if (!b) return null;
      return {
        id: b.businessId || b._id || '',
        name: b.name || '',
        gstin: b.gstin || '',
        phone: b.phone || '',
        email: b.email || '',
        address: b.address || '',
        state: b.state || 'Tamil Nadu',
        state_code: b.stateCode || '33',
        website: b.website || 'vndtech.in',
      };
    } catch {
      return null;
    }
  },

  // Update business details in Web mode
  async updateBusinessInfo(input: Partial<BusinessInfo>): Promise<BusinessInfo | null> {
    const electron = getElectronAPI();
    if (electron && typeof electron.updateBusinessInfo === 'function') {
      return await electron.updateBusinessInfo(input);
    }
    const res = await restRequest<{ success: boolean; business: any }>('/auth/me', {
      method: 'PUT',
      body: JSON.stringify({
        name: input.name,
        phone: input.phone,
        gstin: input.gstin,
        address: input.address,
        state: input.state,
        stateCode: input.state_code,
        website: input.website,
      }),
    });
    const b = res?.business;
    if (!b) return null;
    return {
      id: b.businessId || b._id || '',
      name: b.name || '',
      gstin: b.gstin || '',
      phone: b.phone || '',
      email: b.email || '',
      address: b.address || '',
      state: b.state || 'Tamil Nadu',
      state_code: b.stateCode || '33',
      website: b.website || 'vndtech.in',
    };
  },

  // Save printer hardware and paper size configuration
  async savePrinterSettings(input: PrinterSettingsInput): Promise<boolean> {
    const electron = getElectronAPI();
    if (electron) {
      return await electron.savePrinterSettings(input);
    }
    return true;
  },

  // List hardware printers connected to this machine
  async getInstalledPrinters(): Promise<PrinterDevice[]> {
    const electron = getElectronAPI();
    if (electron) {
      return await electron.getInstalledPrinters();
    }
    return [];
  },

  // Trigger high-speed physical invoice printing
  async printInvoice(options: PrintInvoiceOptions): Promise<{ success: boolean; message?: string }> {
    const electron = getElectronAPI();
    if (electron) {
      return await electron.printInvoice({
        ...options,
        paperFormat: options.paperSize || 'A4',
      });
    }
    window.print();
    return { success: true };
  },

  // Export invoice directly to vector PDF file
  async exportPDF(input: ExportPDFInput): Promise<{ success: boolean; filePath?: string }> {
    const electron = getElectronAPI();
    if (electron) {
      return await electron.exportPDF({
        ...input,
        paperFormat: input.paperSize || 'A4',
        defaultFileName: input.defaultFilename || 'VND_Invoice.pdf',
      });
    }
    window.print();
    return { success: true };
  },

  // Desktop Auto-Updater controls
  async getUpdateStatus(): Promise<AppUpdateStatus> {
    const electron = getElectronAPI();
    if (electron && typeof electron.getUpdateStatus === 'function') {
      return await electron.getUpdateStatus();
    }
    return { state: 'unsupported', currentVersion: '1.0.0' };
  },

  async checkForUpdates(): Promise<AppUpdateStatus> {
    const electron = getElectronAPI();
    if (electron && typeof electron.checkForUpdates === 'function') {
      return await electron.checkForUpdates();
    }
    return { state: 'unsupported', currentVersion: '1.0.0', message: 'Updates apply only to the installed desktop app.' };
  },

  async downloadUpdate(): Promise<{ success: boolean; message?: string }> {
    const electron = getElectronAPI();
    if (electron && typeof electron.downloadUpdate === 'function') {
      return await electron.downloadUpdate();
    }
    return { success: false, message: 'Unsupported in browser mode.' };
  },

  async installUpdate(): Promise<void> {
    const electron = getElectronAPI();
    if (electron && typeof electron.installUpdate === 'function') {
      await electron.installUpdate();
    }
  },

  onUpdateStatus(callback: (status: AppUpdateStatus) => void): () => void {
    const electron = getElectronAPI();
    if (electron && typeof electron.onUpdateStatus === 'function') {
      return electron.onUpdateStatus(callback);
    }
    return () => {};
  },
};
