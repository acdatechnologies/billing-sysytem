import { Invoice } from '../models/Invoice.js';
import { Product } from '../models/Product.js';
import { Customer } from '../models/Customer.js';

function formatLocalYMD(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveReportDateRange(period = 'THIS_MONTH', customStart, customEnd) {
  const now = new Date();

  if (period === 'CUSTOM' && customStart && customEnd) {
    return {
      startDate: customStart,
      endDate: customEnd,
      label: `Custom: ${customStart} to ${customEnd}`,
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

export async function getSalesReport(req, res, next) {
  try {
    const businessId = req.businessId || 'default';
    const { period, startDate: qStart, endDate: qEnd } = req.query;
    const { startDate, endDate, label } = resolveReportDateRange(period, qStart, qEnd);

    const invoices = await Invoice.find({
      businessId,
      invoiceDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ invoiceDate: 1, createdAt: 1 })
      .lean();

    const activeInvoices = invoices.filter((inv) => (inv.status || 'ACTIVE') === 'ACTIVE');
    const cancelledInvoices = invoices.filter((inv) => inv.status === 'CANCELLED');

    const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

    let totalInvoicedSales = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;
    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let totalDiscount = 0;

    const paymentMap = new Map();
    const taxRateMap = new Map();
    const productMap = new Map();
    const dailyMap = new Map();

    for (const inv of activeInvoices) {
      const grand = Number(inv.grandTotal || 0);
      const received = Number(inv.amountReceived || 0);
      const balance = Number(inv.balanceDue || 0);
      const taxable = Number(inv.taxableAmount || 0);
      const cgst = Number(inv.cgstTotal || 0);
      const sgst = Number(inv.sgstTotal || 0);
      const igst = Number(inv.igstTotal || 0);
      const disc = Number(inv.itemDiscountTotal || 0) + Number(inv.invoiceDiscountTotal || 0);

      totalInvoicedSales += grand;
      totalCollected += received;
      totalOutstanding += balance;
      totalTaxable += taxable;
      totalCgst += cgst;
      totalSgst += sgst;
      totalIgst += igst;
      totalDiscount += disc;

      // Payment method aggregation (use amountReceived if recorded, fallback to grandTotal when PAID)
      const method = (inv.paymentMethod || 'CASH').toUpperCase();
      const paidAmt = received > 0 ? received : (inv.paymentStatus === 'PAID' ? grand : 0);
      const pmEntry = paymentMap.get(method) || { method, count: 0, amount: 0 };
      pmEntry.count += 1;
      pmEntry.amount += paidAmt;
      paymentMap.set(method, pmEntry);

      // Daily timeline aggregation
      const dateKey = inv.invoiceDate || startDate;
      const dayEntry = dailyMap.get(dateKey) || { date: dateKey, invoiceCount: 0, totalSales: 0, collected: 0 };
      dayEntry.invoiceCount += 1;
      dayEntry.totalSales += grand;
      dayEntry.collected += received;
      dailyMap.set(dateKey, dayEntry);

      // Line-item aggregation (GSTR-1 tax slabs & Top Products)
      const items = Array.isArray(inv.items) ? inv.items : [];
      for (const it of items) {
        const rate = Number(it.gstRate ?? it.gst_rate ?? 0);
        const itTaxable = Number(it.taxableValue ?? it.taxable_value ?? 0);
        const itCgst = Number(it.cgstAmount ?? it.cgst_amount ?? 0);
        const itSgst = Number(it.sgstAmount ?? it.sgst_amount ?? 0);
        const itIgst = Number(it.igstAmount ?? it.igst_amount ?? 0);
        const itTotal = Number(it.totalAmount ?? it.total_amount ?? 0);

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

        const prodKey = it.productId || it.productCode || it.productName || 'unknown';
        const qty = Number(it.quantity || 0);
        const unitPrice = Number(it.unitPrice ?? it.unit_price ?? 0);
        const prodEntry = productMap.get(prodKey) || {
          productId: it.productId || prodKey,
          productName: it.productName || 'Unknown Item',
          productCode: it.productCode || '-',
          hsnCode: it.hsnCode || '-',
          unit: it.unit || 'PCS',
          unitsSold: 0,
          totalRevenue: 0,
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
    const cancelledTotal = cancelledInvoices.reduce((sum, inv) => sum + Number(inv.grandTotal || 0), 0);
    const averageBillValue = totalInvoicesCount > 0 ? round2(totalInvoicedSales / totalInvoicesCount) : 0;
    const totalTax = totalCgst + totalSgst + totalIgst;

    const paymentBreakdown = Array.from(paymentMap.values())
      .map((p) => ({
        method: p.method,
        count: p.count,
        amount: round2(p.amount),
        percentage: totalCollected > 0 ? Math.round((p.amount / totalCollected) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const taxRateBreakdown = Array.from(taxRateMap.values())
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

    const topProducts = Array.from(productMap.values())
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

    const dailyTimeline = Array.from(dailyMap.values())
      .map((d) => ({
        date: d.date,
        invoiceCount: d.invoiceCount,
        totalSales: round2(d.totalSales),
        collected: round2(d.collected),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    res.json({
      success: true,
      data: {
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
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDashboardMetrics(req, res, next) {
  try {
    const businessId = req.businessId || 'default';
    const todayStr = new Date().toISOString().split('T')[0];
    const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .split('T')[0];

    // Today's invoices
    const todayInvoices = await Invoice.find({
      businessId,
      invoiceDate: todayStr,
      status: 'ACTIVE',
    });

    const todaySales = todayInvoices.reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);
    const todayInvoiceCount = todayInvoices.length;

    // Monthly invoices
    const monthInvoices = await Invoice.find({
      businessId,
      invoiceDate: { $gte: firstDayOfMonth },
      status: 'ACTIVE',
    });

    const monthlySales = monthInvoices.reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);
    const monthlyInvoiceCount = monthInvoices.length;

    // Product & Low stock counts
    const products = await Product.find({ businessId, isActive: 1 });
    const totalProducts = products.length;
    const lowStockCount = products.filter((p) => p.currentStock <= p.minimumStock).length;

    // Total Customers
    const totalCustomers = await Customer.countDocuments({ businessId });

    // Recent 5 invoices
    const recentInvoices = await Invoice.find({ businessId })
      .sort({ createdAt: -1 })
      .limit(5);

    // Monthly sales formatted as array of month summaries
    const curMonthName = new Date().toLocaleDateString('en-US', { month: 'short' });
    const monthlySalesArray = [
      {
        month: curMonthName,
        sales: monthlySales,
        bills: monthlyInvoiceCount,
      },
    ];

    // Low stock products
    const lowStockProducts = products
      .filter((p) => p.currentStock <= p.minimumStock)
      .slice(0, 10)
      .map((p) => ({
        id: p.productId || p._id,
        name: p.name,
        code: p.code,
        current_stock: p.currentStock,
        minimum_stock: p.minimumStock,
        unit: p.unit,
        selling_price: p.sellingPrice,
      }));

    res.json({
      success: true,
      data: {
        todaySales,
        todayBills: todayInvoiceCount,
        totalProducts,
        availableStock: products.reduce((sum, p) => sum + (p.currentStock || 0), 0),
        lowStockCount,
        lowStockProducts,
        totalCustomers,
        recentTransactions: recentInvoices.map((inv) => ({
          id: inv.invoiceId || inv._id,
          invoice_number: inv.invoiceNumber,
          customer_name: inv.customerName,
          customer_mobile: inv.customerMobile,
          grand_total: inv.grandTotal,
          payment_method: inv.paymentMethod,
          payment_status: inv.paymentStatus,
          status: inv.status,
          created_at: inv.createdAt,
        })),
        monthlySales: monthlySalesArray,
      },
    });
  } catch (err) {
    next(err);
  }
}
