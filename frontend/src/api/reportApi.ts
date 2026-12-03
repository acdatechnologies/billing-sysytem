import { getElectronAPI, restRequest } from './apiClient';
import { invoiceApi } from './invoiceApi';
import {
  Invoice,
  ReportFilter,
  SalesReportSummary,
  PaymentBreakdownItem,
  TaxRateBreakdownItem,
  ProductSalesItem,
  DailySalesItem,
} from '../types';

export function formatLocalYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveReportDateRange(filter?: ReportFilter): {
  startDate: string;
  endDate: string;
  label: string;
} {
  const now = new Date();
  const period = filter?.period || 'THIS_MONTH';

  if (period === 'CUSTOM' && filter?.startDate && filter?.endDate) {
    return {
      startDate: filter.startDate,
      endDate: filter.endDate,
      label: `Custom: ${filter.startDate} to ${filter.endDate}`,
    };
  }

  if (period === 'TODAY') {
    const today = formatLocalYMD(now);
    return { startDate: today, endDate: today, label: 'Today' };
  }

  if (period === 'YESTERDAY') {
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const d = formatLocalYMD(yest);
    return { startDate: d, endDate: d, label: 'Yesterday' };
  }

  if (period === 'THIS_WEEK') {
    const current = new Date(now);
    const dayOfWeek = current.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(current.getFullYear(), current.getMonth(), current.getDate() + diffToMonday);
    return {
      startDate: formatLocalYMD(monday),
      endDate: formatLocalYMD(now),
      label: 'This Week',
    };
  }

  if (period === 'LAST_MONTH') {
    const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    return {
      startDate: formatLocalYMD(firstDayLastMonth),
      endDate: formatLocalYMD(lastDayLastMonth),
      label: 'Last Month',
    };
  }

  if (period === 'THIS_YEAR') {
    const firstDayYear = new Date(now.getFullYear(), 0, 1);
    return {
      startDate: formatLocalYMD(firstDayYear),
      endDate: formatLocalYMD(now),
      label: `This Year (${now.getFullYear()})`,
    };
  }

  const firstDayMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    startDate: formatLocalYMD(firstDayMonth),
    endDate: formatLocalYMD(now),
    label: 'This Month',
  };
}

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function buildSalesReportFromInvoices(
  allInvoices: Invoice[],
  filter?: ReportFilter
): SalesReportSummary {
  const { startDate, endDate, label } = resolveReportDateRange(filter);

  const inRange = (allInvoices || []).filter((inv) => {
    const d = (inv.invoice_date || '').slice(0, 10);
    return d >= startDate && d <= endDate;
  });

  const activeInvoices = inRange.filter((inv) => (inv.status || 'ACTIVE') === 'ACTIVE');
  const cancelledInvoices = inRange.filter((inv) => inv.status === 'CANCELLED');

  let totalInvoicedSales = 0;
  let totalCollected = 0;
  let totalOutstanding = 0;
  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;
  let totalDiscount = 0;

  const paymentMap = new Map<string, { method: string; count: number; amount: number }>();
  const taxRateMap = new Map<number, TaxRateBreakdownItem>();
  const productMap = new Map<
    string,
    ProductSalesItem & { _priceSum: number; _priceCount: number }
  >();
  const dailyMap = new Map<string, DailySalesItem>();

  for (const inv of activeInvoices) {
    const grand = Number(inv.grand_total || 0);
    const received = Number(inv.amount_received || 0);
    const balance = Number(inv.balance_due || 0);
    const taxable = Number(inv.taxable_amount || 0);
    const cgst = Number(inv.cgst_total || 0);
    const sgst = Number(inv.sgst_total || 0);
    const igst = Number(inv.igst_total || 0);
    const disc = Number(inv.item_discount_total || 0) + Number(inv.invoice_discount_total || 0);

    totalInvoicedSales += grand;
    totalCollected += received;
    totalOutstanding += balance;
    totalTaxable += taxable;
    totalCgst += cgst;
    totalSgst += sgst;
    totalIgst += igst;
    totalDiscount += disc;

    const method = (inv.payment_method || 'CASH').toUpperCase();
    const paidAmt = received > 0 ? received : inv.payment_status === 'PAID' ? grand : 0;
    const pmEntry = paymentMap.get(method) || { method, count: 0, amount: 0 };
    pmEntry.count += 1;
    pmEntry.amount += paidAmt;
    paymentMap.set(method, pmEntry);

    const dateKey = (inv.invoice_date || startDate).slice(0, 10);
    const dayEntry = dailyMap.get(dateKey) || {
      date: dateKey,
      invoiceCount: 0,
      totalSales: 0,
      collected: 0,
    };
    dayEntry.invoiceCount += 1;
    dayEntry.totalSales += grand;
    dayEntry.collected += received;
    dailyMap.set(dateKey, dayEntry);

    const items = Array.isArray(inv.items) ? inv.items : [];
    for (const it of items) {
      const rate = Number(it.gst_rate ?? 0);
      const itTaxable = Number(it.taxable_value ?? 0);
      const itCgst = Number(it.cgst_amount ?? 0);
      const itSgst = Number(it.sgst_amount ?? 0);
      const itIgst = Number(it.igst_amount ?? 0);
      const itTotal = Number(it.total_amount ?? 0);

      const taxEntry = taxRateMap.get(rate) || {
        gstRate: rate,
        taxableAmount: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalTax: 0,
        totalAmount: 0,
      };
      taxEntry.taxableAmount += itTaxable;
      taxEntry.cgstAmount += itCgst;
      taxEntry.sgstAmount += itSgst;
      taxEntry.igstAmount += itIgst;
      taxEntry.totalTax += itCgst + itSgst + itIgst;
      taxEntry.totalAmount += itTotal;
      taxRateMap.set(rate, taxEntry);

      const prodKey = it.product_id || it.product_code || it.product_name || 'unknown';
      const qty = Number(it.quantity || 0);
      const unitPrice = Number(it.unit_price ?? 0);
      const prodEntry = productMap.get(prodKey) || {
        productId: it.product_id || prodKey,
        productName: it.product_name || 'Unknown Item',
        productCode: it.product_code || '-',
        hsnCode: it.hsn_code || '-',
        unit: it.unit || 'PCS',
        unitsSold: 0,
        totalRevenue: 0,
        avgPrice: 0,
        _priceSum: 0,
        _priceCount: 0,
      };
      prodEntry.unitsSold += qty;
      prodEntry.totalRevenue += itTotal;
      prodEntry._priceSum += unitPrice;
      prodEntry._priceCount += 1;
      productMap.set(prodKey, prodEntry);
    }
  }

  const totalInvoicesCount = activeInvoices.length;
  const cancelledInvoicesCount = cancelledInvoices.length;
  const cancelledTotal = cancelledInvoices.reduce((sum, inv) => sum + Number(inv.grand_total || 0), 0);
  const averageBillValue = totalInvoicesCount > 0 ? round2(totalInvoicedSales / totalInvoicesCount) : 0;
  const totalTax = totalCgst + totalSgst + totalIgst;

  const paymentBreakdown: PaymentBreakdownItem[] = Array.from(paymentMap.values())
    .map((p) => ({
      method: p.method,
      count: p.count,
      amount: round2(p.amount),
      percentage: totalCollected > 0 ? Math.round((p.amount / totalCollected) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const taxRateBreakdown: TaxRateBreakdownItem[] = Array.from(taxRateMap.values())
    .map((t) => ({
      gstRate: t.gstRate,
      taxableAmount: round2(t.taxableAmount),
      cgstAmount: round2(t.cgstAmount),
      sgstAmount: round2(t.sgstAmount),
      igstAmount: round2(t.igstAmount),
      totalTax: round2(t.totalTax),
      totalAmount: round2(t.totalAmount),
    }))
    .sort((a, b) => a.gstRate - b.gstRate);

  const topProducts: ProductSalesItem[] = Array.from(productMap.values())
    .map((p) => ({
      productId: p.productId,
      productName: p.productName,
      productCode: p.productCode,
      hsnCode: p.hsnCode,
      unit: p.unit,
      unitsSold: p.unitsSold,
      totalRevenue: round2(p.totalRevenue),
      avgPrice: p._priceCount > 0 ? round2(p._priceSum / p._priceCount) : 0,
    }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .slice(0, 25);

  const dailyTimeline: DailySalesItem[] = Array.from(dailyMap.values())
    .map((d) => ({
      date: d.date,
      invoiceCount: d.invoiceCount,
      totalSales: round2(d.totalSales),
      collected: round2(d.collected),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    periodLabel: label,
    startDate,
    endDate,
    totalInvoicedSales: round2(totalInvoicedSales),
    totalCollected: round2(totalCollected),
    totalOutstanding: round2(totalOutstanding),
    totalInvoicesCount,
    cancelledInvoicesCount,
    cancelledTotal: round2(cancelledTotal),
    averageBillValue,
    totalTaxable: round2(totalTaxable),
    totalCgst: round2(totalCgst),
    totalSgst: round2(totalSgst),
    totalIgst: round2(totalIgst),
    totalTax: round2(totalTax),
    totalDiscount: round2(totalDiscount),
    paymentBreakdown,
    taxRateBreakdown,
    topProducts,
    dailyTimeline,
  };
}

function escapeCSV(val: any): string {
  if (val === null || val === undefined) return '""';
  const s = String(val).replace(/"/g, '""');
  return `"${s}"`;
}

function triggerBrowserCsvDownload(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const reportApi = {
  async getSalesReport(filter?: ReportFilter): Promise<SalesReportSummary> {
    const electron = getElectronAPI();
    if (electron && typeof electron.getSalesReport === 'function') {
      return await electron.getSalesReport(filter);
    }

    const { startDate, endDate } = resolveReportDateRange(filter);

    try {
      const params = new URLSearchParams();
      if (filter?.period) params.append('period', filter.period);
      if (filter?.startDate) params.append('startDate', filter.startDate);
      if (filter?.endDate) params.append('endDate', filter.endDate);
      const query = params.toString() ? `?${params.toString()}` : '';
      const serverReport = await restRequest<SalesReportSummary>(`/dashboard/reports${query}`);
      if (serverReport && typeof serverReport.totalInvoicesCount === 'number') {
        return serverReport;
      }
    } catch (err) {
      console.warn('[reportApi] Server /dashboard/reports unavailable, computing from /invoices:', err);
    }

    const invoices = await invoiceApi.getInvoices({
      status: 'ALL',
      startDate,
      endDate,
      limit: 1000,
    });
    return buildSalesReportFromInvoices(invoices, filter);
  },

  async exportSalesReportCSV(input: {
    type: 'INVOICES' | 'GSTR1';
    filter?: ReportFilter;
  }): Promise<{ success: boolean; filename?: string; canceled?: boolean; message: string }> {
    const electron = getElectronAPI();
    if (electron && typeof electron.exportSalesReportCSV === 'function') {
      return await electron.exportSalesReportCSV(input);
    }

    const { startDate, endDate } = resolveReportDateRange(input.filter);
    const invoices = await invoiceApi.getInvoices({
      status: 'ALL',
      startDate,
      endDate,
      limit: 1000,
    });

    if (input.type === 'GSTR1') {
      const summary = buildSalesReportFromInvoices(invoices, input.filter);
      const headers = [
        'GST Rate (%)',
        'Taxable Value (INR)',
        'Central GST / CGST (INR)',
        'State GST / SGST (INR)',
        'Integrated GST / IGST (INR)',
        'Total Tax Collected (INR)',
        'Gross Invoice Value (INR)',
      ];
      const rows = summary.taxRateBreakdown.map((r) =>
        [
          `"${r.gstRate}%"`,
          r.taxableAmount.toFixed(2),
          r.cgstAmount.toFixed(2),
          r.sgstAmount.toFixed(2),
          r.igstAmount.toFixed(2),
          r.totalTax.toFixed(2),
          r.totalAmount.toFixed(2),
        ].join(',')
      );
      const csv = [headers.join(','), ...rows].join('\r\n');
      const filename = `VND_GSTR1_Tax_Report_${startDate}_to_${endDate}.csv`;
      triggerBrowserCsvDownload(csv, filename);
      return { success: true, filename, message: `Exported ${filename}` };
    }

    const inRange = (invoices || []).filter((inv) => {
      const d = (inv.invoice_date || '').slice(0, 10);
      return d >= startDate && d <= endDate;
    });

    const headers = [
      'Invoice Number',
      'Date',
      'Time',
      'Customer Name',
      'Mobile',
      'GSTIN',
      'Tax Type',
      'Subtotal (INR)',
      'Discount (INR)',
      'Taxable Value (INR)',
      'CGST (INR)',
      'SGST (INR)',
      'IGST (INR)',
      'Grand Total (INR)',
      'Amount Received (INR)',
      'Balance Due (INR)',
      'Payment Method',
      'Payment Status',
      'Invoice Status',
    ];

    const rows = inRange.map((inv) => {
      const disc = Number(inv.item_discount_total || 0) + Number(inv.invoice_discount_total || 0);
      return [
        escapeCSV(inv.invoice_number),
        escapeCSV(inv.invoice_date),
        escapeCSV(inv.invoice_time),
        escapeCSV(inv.customer_name),
        escapeCSV(inv.customer_mobile || ''),
        escapeCSV(inv.customer_gstin || ''),
        escapeCSV(inv.is_interstate ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)'),
        Number(inv.subtotal || 0).toFixed(2),
        disc.toFixed(2),
        Number(inv.taxable_amount || 0).toFixed(2),
        Number(inv.cgst_total || 0).toFixed(2),
        Number(inv.sgst_total || 0).toFixed(2),
        Number(inv.igst_total || 0).toFixed(2),
        Number(inv.grand_total || 0).toFixed(2),
        Number(inv.amount_received || 0).toFixed(2),
        Number(inv.balance_due || 0).toFixed(2),
        escapeCSV(inv.payment_method),
        escapeCSV(inv.payment_status),
        escapeCSV(inv.status),
      ].join(',');
    });

    const csv = [headers.join(','), ...rows].join('\r\n');
    const filename = `VND_Sales_Report_${startDate}_to_${endDate}.csv`;
    triggerBrowserCsvDownload(csv, filename);
    return { success: true, filename, message: `Exported ${filename}` };
  },
};
