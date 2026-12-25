import { Invoice } from '../types';

// Common BLE GATT service UUIDs used by 58mm/80mm thermal receipt printers
const PRINTER_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
];

let connectedDevice: any = null;
let writableCharacteristic: any = null;

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function getConnectedBluetoothPrinterName(): string | null {
  if (connectedDevice?.gatt?.connected && writableCharacteristic) {
    return connectedDevice.name || 'Bluetooth Thermal Printer';
  }
  return null;
}

export function disconnectBluetoothPrinter(): void {
  try {
    if (connectedDevice?.gatt?.connected) {
      connectedDevice.gatt.disconnect();
    }
  } catch {
    // Ignore disconnect errors
  } finally {
    connectedDevice = null;
    writableCharacteristic = null;
  }
}

export async function connectBluetoothPrinter(): Promise<string> {
  if (!isWebBluetoothSupported()) {
    throw new Error(
      'Web Bluetooth is not supported in this browser. Use Android Chrome or Desktop Chrome/Edge over HTTPS.'
    );
  }

  const device = await (navigator as any).bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: PRINTER_SERVICE_UUIDS,
  });

  if (!device.gatt) {
    throw new Error('Selected Bluetooth device does not support GATT.');
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let foundChar: any = null;
  for (const service of services) {
    const characteristics = await service.getCharacteristics();
    for (const char of characteristics) {
      if (char.properties?.writeWithoutResponse || char.properties?.write) {
        foundChar = char;
        break;
      }
    }
    if (foundChar) break;
  }

  if (!foundChar) {
    device.gatt.disconnect();
    throw new Error(
      'No writable print characteristic found on this Bluetooth device. Ensure it is a BLE thermal printer.'
    );
  }

  connectedDevice = device;
  writableCharacteristic = foundChar;

  device.addEventListener('gattserverdisconnected', () => {
    writableCharacteristic = null;
  });

  return device.name || 'Bluetooth Thermal Printer';
}

// ESC/POS byte helpers
const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

const textEncoder = new TextEncoder();

function encodeLine(text = ''): number[] {
  // Replace rupee symbol with "Rs." for compatibility with standard ESC/POS codepages
  const safe = text.replace(/₹/g, 'Rs.');
  return [...textEncoder.encode(safe), LF];
}

function padLeftRight(left: string, right: string, width: number): string {
  const l = left.slice(0, Math.max(0, width - right.length - 1));
  const spaces = Math.max(1, width - l.length - right.length);
  return `${l}${' '.repeat(spaces)}${right}`;
}

export function buildEscPosInvoiceBytes(
  invoice: Invoice,
  paperWidth: '58mm' | '80mm' = '80mm'
): Uint8Array {
  const cols = paperWidth === '58mm' ? 32 : 48;
  const divider = '-'.repeat(cols);
  const bytes: number[] = [];

  const push = (...arr: number[]) => bytes.push(...arr);

  // Initialize printer
  push(ESC, 0x40);

  // Center align + Bold + Double size for Business Name
  push(ESC, 0x61, 0x01); // Center
  push(ESC, 0x45, 0x01); // Bold on
  push(GS, 0x21, 0x11); // Double height & width
  push(...encodeLine(invoice.business?.name || 'VND Tech Enterprises'));
  push(GS, 0x21, 0x00); // Normal size
  push(ESC, 0x45, 0x00); // Bold off

  if (invoice.business?.address) {
    push(...encodeLine(invoice.business.address));
  }
  if (invoice.business?.phone) {
    push(...encodeLine(`Ph: ${invoice.business.phone}`));
  }
  if (invoice.business?.gstin) {
    push(...encodeLine(`GSTIN: ${invoice.business.gstin}`));
  }

  push(...encodeLine(divider));
  push(ESC, 0x45, 0x01);
  push(...encodeLine('TAX INVOICE'));
  push(ESC, 0x45, 0x00);
  push(...encodeLine(divider));

  // Left align for details
  push(ESC, 0x61, 0x00);
  push(...encodeLine(padLeftRight(`Bill: ${invoice.invoice_number}`, invoice.invoice_date, cols)));
  if (invoice.invoice_time) {
    push(...encodeLine(`Time: ${invoice.invoice_time}`));
  }
  push(...encodeLine(`Cust: ${invoice.customer_name || 'Walk-in Customer'}`));
  if (invoice.customer_mobile) {
    push(...encodeLine(`Mob : ${invoice.customer_mobile}`));
  }
  push(...encodeLine(divider));

  // Column header
  push(ESC, 0x45, 0x01);
  push(...encodeLine(padLeftRight('ITEM / QTY x RATE', 'AMT', cols)));
  push(ESC, 0x45, 0x00);
  push(...encodeLine(divider));

  // Items
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  for (const item of items) {
    push(...encodeLine(item.product_name.slice(0, cols)));
    const qtyRate = `  ${item.quantity} ${item.unit || 'PCS'} x ${item.unit_price.toFixed(2)}`;
    const amt = item.total_amount.toFixed(2);
    push(...encodeLine(padLeftRight(qtyRate, amt, cols)));
  }

  push(...encodeLine(divider));

  // Totals
  push(...encodeLine(padLeftRight('Taxable Value:', `Rs.${invoice.taxable_amount.toFixed(2)}`, cols)));
  if (!invoice.is_interstate) {
    push(...encodeLine(padLeftRight('CGST:', `Rs.${invoice.cgst_total.toFixed(2)}`, cols)));
    push(...encodeLine(padLeftRight('SGST:', `Rs.${invoice.sgst_total.toFixed(2)}`, cols)));
  } else {
    push(...encodeLine(padLeftRight('IGST:', `Rs.${invoice.igst_total.toFixed(2)}`, cols)));
  }
  if (invoice.round_off !== 0) {
    push(...encodeLine(padLeftRight('Round Off:', invoice.round_off.toFixed(2), cols)));
  }

  push(...encodeLine(divider));
  push(ESC, 0x45, 0x01);
  push(GS, 0x21, 0x01); // Double height
  push(...encodeLine(padLeftRight('GRAND TOTAL:', `Rs.${invoice.grand_total.toFixed(2)}`, cols)));
  push(GS, 0x21, 0x00);
  push(ESC, 0x45, 0x00);
  push(...encodeLine(divider));

  push(...encodeLine(padLeftRight(`Mode: ${(invoice.payment_method || 'CASH').toUpperCase()}`, `Paid: Rs.${invoice.amount_received.toFixed(2)}`, cols)));
  if (invoice.balance_due > 0) {
    push(...encodeLine(padLeftRight('Balance Due:', `Rs.${invoice.balance_due.toFixed(2)}`, cols)));
  }

  // Footer
  push(...encodeLine(''));
  push(ESC, 0x61, 0x01); // Center
  push(...encodeLine('Thank you! Visit Again!'));
  push(...encodeLine('Powered by VND Tech | vndtech.in'));
  push(...encodeLine(''));
  push(...encodeLine(''));
  push(...encodeLine(''));

  // Partial cut (supported by 80mm/some 58mm printers, safely ignored otherwise)
  push(GS, 0x56, 0x42, 0x00);

  return new Uint8Array(bytes);
}

export async function printInvoiceViaBluetooth(
  invoice: Invoice,
  paperWidth: '58mm' | '80mm' = '80mm'
): Promise<string> {
  if (!writableCharacteristic || !connectedDevice?.gatt?.connected) {
    await connectBluetoothPrinter();
  }

  if (!writableCharacteristic) {
    throw new Error('Bluetooth printer is not connected.');
  }

  const data = buildEscPosInvoiceBytes(invoice, paperWidth);
  const chunkSize = 64;

  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    if (writableCharacteristic.properties?.writeWithoutResponse) {
      await writableCharacteristic.writeValueWithoutResponse(chunk);
    } else {
      await writableCharacteristic.writeValue(chunk);
    }
    // Small delay to prevent BLE buffer overflow on portable thermal printers
    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  return connectedDevice?.name || 'Bluetooth Thermal Printer';
}
