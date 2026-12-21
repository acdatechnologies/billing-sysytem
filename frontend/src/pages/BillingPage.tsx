import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Receipt,
  Search,
  Plus,
  Minus,
  Trash2,
  User,
  ShoppingBag,
  IndianRupee,
  CreditCard,
  QrCode,
  Percent,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Printer,
  Volume2,
  VolumeX,
  Camera,
} from 'lucide-react';
import { CameraBarcodeModal } from '../components/CameraBarcodeModal';
import { Product, Invoice } from '../types';
import {
  calculateLineItem,
  calculateInvoiceTotals,
  LineItemCalculationResult,
} from '../utils/financialMath';
import { InvoiceDetailModal } from '../components/InvoiceDetailModal';
import { invoiceApi } from '../api/invoiceApi';
import { productApi } from '../api/productApi';
import { customerApi } from '../api/customerApi';
import { validateInvoice, validateMobile } from '../utils/validators';
import { playScanSound } from '../utils/barcodeUtils';
import { formatLocalYMD } from '../api/reportApi';
import { useToast } from '../components/common';

interface CartLineItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  gstRate: number;
  calc: LineItemCalculationResult;
}

export const BillingPage: React.FC = () => {
  const toast = useToast();
  // Invoice header
  const [invoiceNumber, setInvoiceNumber] = useState<string>(() => {
    const cached = localStorage.getItem('vnd_last_known_invoice_number');
    if (cached && !/^(VND-1004|INV-1001)$/i.test(cached)) return cached;
    return 'INV-01';
  });
  const [invoiceDate] = useState(() => formatLocalYMD(new Date()));
  const [isInterstate, setIsInterstate] = useState(false);

  // Customer state
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [showMobileSuggestions, setShowMobileSuggestions] = useState(false);
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);
  const mobileWrapperRef = useRef<HTMLDivElement>(null);
  const nameWrapperRef = useRef<HTMLDivElement>(null);

  // Catalog & Search state
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Cart Line Items
  const [cart, setCart] = useState<CartLineItem[]>([]);

  // Bill-level Discount & Payments
  const [invoiceDiscountPercent, setInvoiceDiscountPercent] = useState<number>(0);
  const [invoiceDiscountAmount, setInvoiceDiscountAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [notes, setNotes] = useState<string>('');

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  const [scanSoundEnabled, setScanSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem('vnd_scan_sound') !== 'false';
  });
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    subtext?: string;
  } | null>(null);
  const scanFeedbackTimerRef = useRef<number | null>(null);

  // Saved Invoice Modal
  const [savedInvoice, setSavedInvoice] = useState<Invoice | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);

  // Fetch initial data: Next invoice number, products, customers independently
  const fetchInitialData = useCallback(async () => {
    // 1. Next Invoice Number (never blocked by products/customers)
    invoiceApi.getNextInvoiceNumber().then((nextNum) => {
      if (nextNum && nextNum.trim() !== '' && nextNum !== 'Loading...') {
        setInvoiceNumber(nextNum);
        localStorage.setItem('vnd_last_known_invoice_number', nextNum);
      }
    }).catch((err) => {
      console.warn('[BillingPage] Failed to fetch next invoice number:', err);
    });

    // 2. Products Catalog
    productApi.getProducts({ stockStatus: 'ALL' }).then((prodList) => {
      if (prodList && Array.isArray(prodList)) setProducts(prodList);
    }).catch((err) => {
      console.warn('[BillingPage] Failed to fetch products:', err);
    });

    // 3. Customer Directory merged with historical invoice customers (newest first)
    const normalizeMob10 = (raw: string | undefined | null) => {
      const d = String(raw || '').replace(/\D/g, '');
      if (d.length === 12 && d.startsWith('91')) return d.slice(2);
      if (d.length === 11 && d.startsWith('0')) return d.slice(1);
      return d;
    };

    Promise.all([
      customerApi.getCustomers().catch((err) => {
        console.warn('[BillingPage] Failed to fetch customers:', err);
        return [];
      }),
      invoiceApi.getInvoices({ status: 'ALL', limit: 300 }).catch(() => []),
    ]).then(([custList, invList]) => {
      const byMobile = new Map<string, any>();
      const noMobileList: any[] = [];

      for (const c of custList || []) {
        const mob = normalizeMob10(c.mobile);
        const normalized = { ...c, mobile: mob || c.mobile, isPersisted: true };
        if (mob && mob.length === 10) {
          byMobile.set(mob, normalized);
        } else {
          noMobileList.push(normalized);
        }
      }

      // Include customers from past invoices if not yet in Customers directory
      for (const inv of invList || []) {
        const mob = normalizeMob10(inv.customer_mobile);
        const name = (inv.customer_name || '').trim();
        if (
          mob &&
          mob.length === 10 &&
          name &&
          name.toLowerCase() !== 'walk-in customer' &&
          !byMobile.has(mob)
        ) {
          byMobile.set(mob, {
            id: `inv_cust_${mob}`,
            name,
            mobile: mob,
            gstin: inv.customer_gstin || '',
            isPersisted: false,
          });
        }
      }

      setCustomers([...Array.from(byMobile.values()), ...noMobileList]);
    });
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  // Handle clicking outside customer suggestions
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (mobileWrapperRef.current && !mobileWrapperRef.current.contains(e.target as Node)) {
        setShowMobileSuggestions(false);
      }
      if (nameWrapperRef.current && !nameWrapperRef.current.contains(e.target as Node)) {
        setShowNameSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Recalculate cart item when quantity, price, discount or interstate changes
  const updateCartLineCalculation = (
    item: CartLineItem,
    isInter: boolean
  ): CartLineItem => {
    const calc = calculateLineItem({
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountPercent: item.discountPercent,
      discountAmount: item.discountAmount,
      gstRate: item.gstRate,
      isInterstate: isInter,
    });
    return { ...item, calc };
  };

  // Autocomplete search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }
    const q = searchQuery.toLowerCase().trim();
    const matches = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.hsn_code && p.hsn_code.includes(q)) ||
        (p.size && p.size.toLowerCase().includes(q)) ||
        (p.color && p.color.toLowerCase().includes(q)) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        (p.fabric && p.fabric.toLowerCase().includes(q)) ||
        (p.rack_location && p.rack_location.toLowerCase().includes(q))
    );
    setSearchResults(matches.slice(0, 8));
    setIsSearching(true);
  }, [searchQuery, products]);

  // Add Product to Cart
  const addToCart = useCallback((product: Product) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.product.id === product.id);
      if (existingIndex >= 0) {
        const updated = [...prev];
        const existing = updated[existingIndex];
        const newQty = existing.quantity + 1;
        updated[existingIndex] = updateCartLineCalculation(
          { ...existing, quantity: newQty },
          isInterstate
        );
        return updated;
      } else {
        const newItem: CartLineItem = {
          product,
          quantity: 1,
          unitPrice: product.selling_price,
          discountPercent: 0,
          discountAmount: 0,
          gstRate: product.gst_rate,
          calc: calculateLineItem({
            quantity: 1,
            unitPrice: product.selling_price,
            gstRate: product.gst_rate,
            isInterstate,
          }),
        };
        return [...prev, newItem];
      }
    });

    setSearchQuery('');
    setSearchResults([]);
    setIsSearching(false);
    searchInputRef.current?.focus();
  }, [isInterstate]);

  const showScanToast = useCallback(
    (feedback: { type: 'success' | 'error'; message: string; subtext?: string }) => {
      setScanFeedback(feedback);
      if (scanFeedbackTimerRef.current) {
        window.clearTimeout(scanFeedbackTimerRef.current);
      }
      scanFeedbackTimerRef.current = window.setTimeout(() => {
        setScanFeedback(null);
      }, 3500);
    },
    []
  );

  const toggleScanSound = () => {
    setScanSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('vnd_scan_sound', String(next));
      return next;
    });
  };

  // Look up exact barcode or product code and add to cart with beep & toast feedback
  const handleBarcodeScan = useCallback(
    (rawCode: string, fallbackProduct?: Product): boolean => {
      const cleaned = rawCode.trim();
      if (!cleaned) return false;
      const q = cleaned.toLowerCase();

      const exactMatch = products.find(
        (p) =>
          (p.barcode && p.barcode.toLowerCase() === q) ||
          p.code.toLowerCase() === q
      );

      const matched = exactMatch || fallbackProduct;
      if (matched) {
        addToCart(matched);
        if (scanSoundEnabled) playScanSound('success');
        const details = [
          matched.size ? `Size: ${matched.size}` : '',
          matched.color || '',
          `₹${matched.selling_price.toFixed(2)}`,
          matched.current_stock <= 0 ? 'Out of Stock!' : '',
        ]
          .filter(Boolean)
          .join(' • ');
        showScanToast({
          type: 'success',
          message: `Scanned: ${matched.name}`,
          subtext: details,
        });
        return true;
      }

      if (scanSoundEnabled) playScanSound('error');
      showScanToast({
        type: 'error',
        message: `Barcode "${cleaned}" not found in Products!`,
        subtext: 'Verify the barcode in Products page or generate a new sticker.',
      });
      return false;
    },
    [products, addToCart, scanSoundEnabled, showScanToast]
  );

  // Auto-focus barcode input on mount
  useEffect(() => {
    searchInputRef.current?.focus();
    return () => {
      if (scanFeedbackTimerRef.current) {
        window.clearTimeout(scanFeedbackTimerRef.current);
      }
    };
  }, []);

  // Global hardware barcode scanner listener (works even if search box is not focused)
  useEffect(() => {
    let buffer = '';
    let lastKeyTime = 0;
    let rapidCount = 0;
    let activeFieldPreBurstValue: string | null = null;
    let activeFieldRef: HTMLInputElement | HTMLTextAreaElement | null = null;

    const resetBuffer = () => {
      buffer = '';
      rapidCount = 0;
      activeFieldPreBurstValue = null;
      activeFieldRef = null;
    };

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (isInvoiceModalOpen || isSubmitting) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const isSearchBox = target === searchInputRef.current;
      if (isSearchBox) return; // Handled directly by handleSearchKeyDown

      const now = Date.now();
      const delta = now - lastKeyTime;
      lastKeyTime = now;

      const isInputElement =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable);
      const isActionElement =
        target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement;

      if (e.key === 'Enter') {
        if (
          !isInputElement &&
          buffer.length >= 2 &&
          (!isActionElement || rapidCount >= 3)
        ) {
          e.preventDefault();
          handleBarcodeScan(buffer);
          searchInputRef.current?.focus();
        } else if (
          isInputElement &&
          !(target instanceof HTMLSelectElement) &&
          rapidCount >= 3 &&
          buffer.length >= 4
        ) {
          // Hardware scanner fired rapidly while cashier was inside another input
          const q = buffer.trim().toLowerCase();
          const matched = products.find(
            (p) =>
              (p.barcode && p.barcode.toLowerCase() === q) ||
              p.code.toLowerCase() === q
          );
          if (matched) {
            e.preventDefault();
            if (
              activeFieldRef &&
              activeFieldRef === target &&
              activeFieldPreBurstValue !== null
            ) {
              const proto =
                activeFieldRef instanceof HTMLTextAreaElement
                  ? HTMLTextAreaElement.prototype
                  : HTMLInputElement.prototype;
              const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
              setter?.call(activeFieldRef, activeFieldPreBurstValue);
              activeFieldRef.dispatchEvent(new Event('input', { bubbles: true }));
            }
            handleBarcodeScan(buffer, matched);
            searchInputRef.current?.focus();
          }
        }
        resetBuffer();
        return;
      }

      if (e.key.length === 1) {
        const timeoutThreshold = !isInputElement && !isActionElement ? 600 : 80;
        if (delta > timeoutThreshold || buffer === '') {
          // Start of a new potential scan sequence
          buffer = e.key;
          rapidCount = 0;
          if (
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement
          ) {
            activeFieldRef = target;
            activeFieldPreBurstValue = target.value;
          } else {
            activeFieldRef = null;
            activeFieldPreBurstValue = null;
          }
        } else {
          buffer += e.key;
          if (delta <= 55) {
            rapidCount += 1;
          }
        }
      } else if (e.key === 'Escape') {
        resetBuffer();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [handleBarcodeScan, isInvoiceModalOpen, isSubmitting, products]);

  // Handle barcode / Enter key press in search bar
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!searchQuery.trim()) return;
      const handled = handleBarcodeScan(searchQuery, searchResults[0]);
      if (handled) {
        setSearchQuery('');
        setSearchResults([]);
        setIsSearching(false);
      }
    }
  };

  // Modify line item quantity
  const handleQuantityChange = (index: number, newQty: number) => {
    if (newQty <= 0) return;
    setCart((prev) => {
      const updated = [...prev];
      updated[index] = updateCartLineCalculation(
        { ...updated[index], quantity: newQty },
        isInterstate
      );
      return updated;
    });
  };

  // Modify line item price
  const handlePriceChange = (index: number, newPrice: number) => {
    if (newPrice < 0) return;
    setCart((prev) => {
      const updated = [...prev];
      updated[index] = updateCartLineCalculation(
        { ...updated[index], unitPrice: newPrice },
        isInterstate
      );
      return updated;
    });
  };

  // Modify line item discount
  const handleDiscountChange = (index: number, val: number, isPercent: boolean) => {
    setCart((prev) => {
      const updated = [...prev];
      const current = updated[index];
      if (isPercent) {
        updated[index] = updateCartLineCalculation(
          { ...current, discountPercent: val, discountAmount: 0 },
          isInterstate
        );
      } else {
        updated[index] = updateCartLineCalculation(
          { ...current, discountAmount: val, discountPercent: 0 },
          isInterstate
        );
      }
      return updated;
    });
  };

  // Remove from cart
  const handleRemoveFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  // Recalculate whole cart if Interstate mode changes
  const handleToggleInterstate = (checked: boolean) => {
    setIsInterstate(checked);
    setCart((prev) =>
      prev.map((item) => updateCartLineCalculation(item, checked))
    );
  };

  // Customer selection change
  const handleCustomerSelect = (id: string) => {
    setSelectedCustomerId(id);
    if (!id) {
      setCustomerName('');
      setCustomerMobile('');
      setCustomerGstin('');
      return;
    }
    const c = customers.find((cust) => cust.id === id);
    if (c) {
      setCustomerName(c.name);
      setCustomerMobile(c.mobile || '');
      setCustomerGstin(c.gstin || '');
    }
  };

  // Filtered customer suggestions by mobile number
  const mobileSuggestions = useMemo(() => {
    if (!customerMobile || customerMobile.trim().length < 2) return [];
    const q = customerMobile.trim();
    return customers.filter((c) => c.mobile && c.mobile.includes(q)).slice(0, 6);
  }, [customers, customerMobile]);

  // Filtered customer suggestions by name
  const nameSuggestions = useMemo(() => {
    if (!customerName || customerName.trim().length < 2) return [];
    const q = customerName.trim().toLowerCase();
    return customers
      .filter((c) => c.name && c.name.toLowerCase().includes(q) && c.name.toLowerCase() !== q)
      .slice(0, 6);
  }, [customers, customerName]);

  // Check if current 10-digit mobile already exists in directory
  const matchedCustomer = useMemo(() => {
    if (!customerMobile || customerMobile.length < 10) return null;
    return customers.find((c) => c.mobile === customerMobile);
  }, [customers, customerMobile]);

  const selectCustomerRecord = (c: any) => {
    setSelectedCustomerId(c.id);
    setCustomerName(c.name);
    setCustomerMobile(c.mobile || '');
    setCustomerGstin(c.gstin || '');
    setShowMobileSuggestions(false);
    setShowNameSuggestions(false);
  };

  const handleMobileInputChange = (rawVal: string) => {
    const clean = rawVal.replace(/\D/g, '').slice(0, 10);
    setCustomerMobile(clean);
    setShowMobileSuggestions(clean.length >= 2);

    // Auto-match exact 10-digit number
    if (clean.length === 10) {
      const match = customers.find((c) => c.mobile === clean);
      if (match) {
        setSelectedCustomerId(match.id);
        setCustomerName(match.name);
        if (match.gstin) setCustomerGstin(match.gstin);
        setShowMobileSuggestions(false);
      }
    } else if (selectedCustomerId) {
      const current = customers.find((c) => c.id === selectedCustomerId);
      if (current && current.mobile !== clean) {
        setSelectedCustomerId('');
      }
    }
  };

  const handleNameInputChange = (val: string) => {
    if (matchedCustomer) return; // Locked to existing registered customer for this mobile
    setCustomerName(val);
    setShowNameSuggestions(val.trim().length >= 2);
    if (selectedCustomerId) {
      const current = customers.find((c) => c.id === selectedCustomerId);
      if (current && current.name !== val) {
        setSelectedCustomerId('');
      }
    }
  };

  // Compute overall invoice totals (partial payments disabled: full settlement)
  const totals = calculateInvoiceTotals({
    items: cart.map((c) => c.calc),
    invoiceDiscountPercent,
    invoiceDiscountAmount,
    amountReceived: undefined,
  });

  const handleClearBill = () => {
    if (cart.length > 0 && !confirm('Are you sure you want to clear this bill?')) return;
    setCart([]);
    setCustomerName('');
    setSelectedCustomerId('');
    setCustomerMobile('');
    setCustomerGstin('');
    setInvoiceDiscountPercent(0);
    setInvoiceDiscountAmount(0);
    setNotes('');
  };

  // Submit Invoice (Always Paid in Full)
  const handleFinalizeInvoice = async () => {
    const trimmedMobile = customerMobile.trim();
    const trimmedName = customerName.trim();

    if (matchedCustomer && trimmedName && trimmedName.toLowerCase() !== matchedCustomer.name.trim().toLowerCase()) {
      toast.error(
        `Mobile number ${trimmedMobile} is already registered to "${matchedCustomer.name}". Different name ("${trimmedName}") is not allowed.`
      );
      return;
    }

    if (trimmedMobile.length === 10 && !matchedCustomer && (!trimmedName || trimmedName.toLowerCase() === 'walk-in customer')) {
      toast.error('Please enter the Customer Name for this mobile number.');
      return;
    }

    const resolvedName = matchedCustomer ? matchedCustomer.name : (trimmedName || 'Walk-in Customer');

    const validation = validateInvoice({
      items: cart.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
      customerName: resolvedName,
      customerMobile: trimmedMobile,
      customerGstin,
      paymentMethod,
      amountReceived: totals.grandTotal,
      grandTotal: totals.grandTotal,
    });

    if (!validation.isValid) {
      toast.error(Object.values(validation.errors)[0]);
      return;
    }

    try {
      setIsSubmitting(true);
      const now = new Date();
      const invoiceTime = now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });

      const rawId = selectedCustomerId || matchedCustomer?.id || '';
      let resolvedCustomerId = rawId && !String(rawId).startsWith('inv_cust_') ? rawId : '';
      let finalCustomerName = resolvedName;

      // Auto-register customer when billing with a 10-digit mobile number not yet in Customers table
      if (trimmedMobile.length === 10 && !resolvedCustomerId) {
        try {
          const createdCust = await customerApi.createCustomer({
            name: resolvedName,
            mobile: trimmedMobile,
            gstin: customerGstin.trim() || undefined,
          });
          if (createdCust?.id) {
            resolvedCustomerId = createdCust.id;
            finalCustomerName = createdCust.name;
          }
        } catch (custErr: any) {
          // If customer already exists in DB (409), verify exact name match
          const latestList = await customerApi.getCustomers({ search: trimmedMobile }).catch(() => []);
          const existing = latestList.find((c) => c.mobile === trimmedMobile);
          if (existing) {
            if (
              trimmedName &&
              trimmedName.toLowerCase() !== 'walk-in customer' &&
              trimmedName.toLowerCase() !== existing.name.trim().toLowerCase()
            ) {
              toast.error(
                `Mobile number ${trimmedMobile} is already registered to "${existing.name}". Cannot bill under "${trimmedName}".`
              );
              setIsSubmitting(false);
              return;
            }
            resolvedCustomerId = existing.id;
            finalCustomerName = existing.name;
          }
        }
      }

      const payload = {
        invoiceDate,
        invoiceTime,
        customerId: resolvedCustomerId && !String(resolvedCustomerId).startsWith('inv_cust_') ? resolvedCustomerId : undefined,
        customerName: finalCustomerName,
        customerMobile: trimmedMobile || undefined,
        customerGstin: customerGstin.trim() || undefined,
        isInterstate,
        items: cart.map((item) => ({
          productId: item.product.id,
          productName: item.product.name,
          productCode: item.product.code,
          hsnCode: item.product.hsn_code,
          unit: item.product.unit,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discountPercent: item.discountPercent,
          discountAmount: item.calc.discountAmount,
          taxableValue: item.calc.taxableValue,
          gstRate: item.calc.gstRate,
          cgstRate: item.calc.cgstRate,
          cgstAmount: item.calc.cgstAmount,
          sgstRate: item.calc.sgstRate,
          sgstAmount: item.calc.sgstAmount,
          igstRate: item.calc.igstRate,
          igstAmount: item.calc.igstAmount,
          totalAmount: item.calc.totalAmount,
        })),
        subtotal: totals.subtotal,
        itemDiscountTotal: totals.itemDiscountTotal,
        invoiceDiscountTotal: totals.invoiceDiscountTotal,
        taxableAmount: totals.taxableAmount,
        cgstTotal: totals.cgstTotal,
        sgstTotal: totals.sgstTotal,
        igstTotal: totals.igstTotal,
        grandTotal: totals.grandTotal,
        roundOff: totals.roundOff,
        amountReceived: totals.grandTotal,
        balanceDue: 0,
        paymentMethod,
        paymentStatus: 'PAID',
        notes: notes.trim() || undefined,
      };

      const createdInvoice = await invoiceApi.createInvoice(payload);
      setSavedInvoice(createdInvoice);
      setIsInvoiceModalOpen(true);

      // Update local cache & UI immediately from saved invoice number
      if (createdInvoice?.invoice_number) {
        const m = String(createdInvoice.invoice_number).trim().match(/(\d+)$/);
        if (m) {
          const prefix = createdInvoice.invoice_number.slice(0, m.index);
          const nextNum = `${prefix}${String(parseInt(m[1], 10) + 1).padStart(2, '0')}`;
          localStorage.setItem('vnd_last_known_invoice_number', nextNum);
          setInvoiceNumber(nextNum);
        }
      }

      // Reset form for next billing and fetch next invoice number
      setCart([]);
      setCustomerName('');
      setSelectedCustomerId('');
      setCustomerMobile('');
      setCustomerGstin('');
      setInvoiceDiscountPercent(0);
      setInvoiceDiscountAmount(0);
      setNotes('');
      fetchInitialData();
      toast.success(`Invoice ${createdInvoice?.invoice_number || ''} saved!`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save invoice.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(val || 0);
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Invoice Number, Date, Customer & Interstate Switch */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 lg:grid-cols-4 gap-4 text-xs">
        {/* Invoice Number & Date */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center border border-red-100 flex-shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 font-semibold uppercase">Invoice Number</div>
            <div className="font-mono font-bold text-slate-800 text-sm">
              {!invoiceNumber || invoiceNumber === 'Loading...' ? (localStorage.getItem('vnd_last_known_invoice_number') || 'INV-01') : invoiceNumber}
            </div>
            <div className="text-[10px] text-slate-500">{invoiceDate}</div>
          </div>
        </div>

        {/* Customer Select / Input */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="block text-[10px] text-slate-400 font-semibold uppercase mb-1">
              Customer Select
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => handleCustomerSelect(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.mobile})
                </option>
              ))}
            </select>
          </div>

          <div ref={nameWrapperRef} className="relative">
            <label className="block text-[10px] text-slate-400 font-semibold uppercase mb-1">
              Customer Name
            </label>
            <input
              type="text"
              placeholder="Customer name"
              readOnly={Boolean(matchedCustomer)}
              value={customerName}
              onFocus={() => {
                if (!matchedCustomer) setShowNameSuggestions(customerName.trim().length >= 2);
              }}
              onChange={(e) => handleNameInputChange(e.target.value)}
              title={matchedCustomer ? `Locked to registered mobile owner: ${matchedCustomer.name}` : undefined}
              className={`w-full p-2 border rounded-lg font-medium focus:outline-none focus:ring-2 ${
                matchedCustomer
                  ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900 cursor-not-allowed select-none'
                  : 'bg-slate-50 border-slate-200 text-slate-800 focus:ring-red-500/20'
              }`}
            />
            {showNameSuggestions && nameSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                  <span>Customer Suggestions</span>
                  <span className="text-red-600 font-semibold">{nameSuggestions.length} found</span>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {nameSuggestions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={() => selectCustomerRecord(c)}
                      className="w-full text-left px-3 py-2 hover:bg-red-50/70 transition-colors flex items-center justify-between group cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-800 group-hover:text-red-600">
                          {c.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          📞 {c.mobile}
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-red-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        Select ↵
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div ref={mobileWrapperRef} className="relative">
            <label className="block text-[10px] text-slate-400 font-semibold uppercase mb-1">
              Mobile Number
            </label>
            <input
              type="tel"
              maxLength={10}
              placeholder="10-digit mobile"
              value={customerMobile}
              onFocus={() => setShowMobileSuggestions(customerMobile.length >= 2)}
              onChange={(e) => handleMobileInputChange(e.target.value)}
              className={`w-full p-2 bg-slate-50 border rounded-lg font-mono text-slate-800 focus:outline-none focus:ring-2 ${
                customerMobile && validateMobile(customerMobile, false)
                  ? 'border-red-400 focus:ring-red-500/20'
                  : matchedCustomer
                  ? 'border-emerald-300 focus:ring-emerald-500/20'
                  : 'border-slate-200 focus:ring-red-500/20'
              }`}
            />
            {showMobileSuggestions && mobileSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                  <span>Customer Suggestions</span>
                  <span className="text-red-600 font-semibold">{mobileSuggestions.length} found</span>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {mobileSuggestions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={() => selectCustomerRecord(c)}
                      className="w-full text-left px-3 py-2 hover:bg-red-50/70 transition-colors flex items-center justify-between group cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-800 group-hover:text-red-600 flex items-center gap-1.5">
                          <span>{c.name}</span>
                          {c.gstin && <span className="text-[9px] px-1 py-0.5 rounded bg-slate-100 text-slate-500 font-mono">GST</span>}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          📞 {c.mobile}
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-red-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        Select ↵
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {customerMobile && validateMobile(customerMobile, false) && (
              <p className="text-[10px] text-red-500 mt-0.5 leading-tight">
                {validateMobile(customerMobile, false)}
              </p>
            )}
            {matchedCustomer && customerName && customerName.trim().toLowerCase() !== matchedCustomer.name.toLowerCase() && (
              <div className="mt-1 p-1.5 bg-amber-50 border border-amber-200 rounded text-[10px] text-amber-800 flex items-center justify-between gap-1">
                <span>Number belongs to <b>{matchedCustomer.name}</b></span>
                <button
                  type="button"
                  onClick={() => selectCustomerRecord(matchedCustomer)}
                  className="px-1.5 py-0.5 bg-amber-600 text-white rounded font-bold hover:bg-amber-700 transition-colors"
                >
                  Use {matchedCustomer.name}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Place of supply: Intra-state vs Inter-state */}
        <div className="flex items-center justify-between lg:justify-end gap-3 border-t lg:border-t-0 pt-2 lg:pt-0">
          <div className="text-right">
            <div className="font-semibold text-slate-700">Inter-State (IGST)</div>
            <div className="text-[10px] text-slate-400">
              {isInterstate ? '100% IGST applied' : 'CGST (50%) + SGST (50%)'}
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={isInterstate}
              onChange={(e) => handleToggleInterstate(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
          </label>
        </div>
      </div>

      {/* Main Billing Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column: Product Search & Cart Line Items Table */}
        <div className="lg:col-span-2 space-y-4">
          {/* Barcode & Product Search Input */}
          <div className="relative bg-white p-3 rounded-xl border border-slate-200 shadow-xs space-y-2">
            <div className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-red-600 flex-shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Scan barcode anywhere or search by name, size, color, code... (Enter)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 text-slate-800"
              />
              <button
                type="button"
                onClick={() => setIsCameraScannerOpen(true)}
                title="Scan Barcode with Camera"
                className="p-2 rounded-lg border bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100 transition-colors shrink-0 flex items-center gap-1"
              >
                <Camera className="w-4 h-4" />
                <span className="hidden sm:inline text-xs font-semibold">Camera</span>
              </button>
              <button
                type="button"
                onClick={toggleScanSound}
                title={scanSoundEnabled ? 'Mute Scan Beep' : 'Enable Scan Beep'}
                className={`p-2 rounded-lg border transition-colors shrink-0 ${
                  scanSoundEnabled
                    ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    : 'bg-slate-100 border-slate-200 text-slate-400 hover:text-slate-600'
                }`}
              >
                {scanSoundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>

            {scanFeedback && (
              <div
                className={`px-3 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-2 animate-in fade-in duration-150 ${
                  scanFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  {scanFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  )}
                  <span className="font-bold">{scanFeedback.message}</span>
                  {scanFeedback.subtext && (
                    <span className="text-[11px] opacity-85 hidden sm:inline">• {scanFeedback.subtext}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setScanFeedback(null)}
                  className="text-[10px] font-semibold underline opacity-75 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Instant Search Dropdown Results */}
            {isSearching && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 max-h-64 overflow-y-auto divide-y divide-slate-100">
                {searchResults.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className="p-2.5 hover:bg-red-50/70 cursor-pointer flex items-center justify-between text-xs transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">{p.name}</span>
                        {p.size && (
                          <span className="text-[10px] font-bold bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded border border-rose-200">
                            Size: {p.size}
                          </span>
                        )}
                        {p.color && (
                          <span className="text-[10px] font-medium bg-red-50 text-red-700 px-1.5 py-0.2 rounded border border-red-200">
                            {p.color}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Code: <span className="font-mono">{p.code}</span> | GST: {p.gst_rate}% {p.brand ? `| Brand: ${p.brand}` : ''} | Stock:{' '}
                        <strong className={p.current_stock <= p.minimum_stock ? 'text-amber-600' : 'text-emerald-600'}>
                          {p.current_stock} {p.unit}
                        </strong>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-900 text-sm">
                        ₹{p.selling_price.toFixed(2)}
                      </div>
                      <span className="text-[10px] text-red-600 font-semibold">+ Add Item</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cart Line Items Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-red-600" />
                <h3 className="font-bold text-xs text-slate-800">
                  Cart Line Items ({cart.length})
                </h3>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={handleClearBill}
                  className="text-[11px] text-red-600 hover:text-red-800 font-semibold flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Clear Cart
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Item Description</th>
                    <th className="py-2.5 px-2 text-center w-28">Quantity</th>
                    <th className="py-2.5 px-2 text-right w-24">Price (₹)</th>
                    <th className="py-2.5 px-2 text-right w-20">Disc (%)</th>
                    <th className="py-2.5 px-2 text-right">Taxable</th>
                    <th className="py-2.5 px-2 text-center">GST</th>
                    <th className="py-2.5 px-3 text-right">Total (₹)</th>
                    <th className="py-2.5 px-2 text-center w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-slate-700">Bill is empty</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Scan barcode or search products above to start billing.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    cart.map((item, idx) => (
                      <tr key={item.product.id} className="hover:bg-slate-50/60">
                        {/* Name & Code */}
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">{item.product.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {item.product.size && (
                              <span className="text-[10px] font-bold bg-red-50 text-red-700 px-1.5 py-0.2 rounded border border-red-200">
                                Size: {item.product.size}
                              </span>
                            )}
                            {item.product.color && (
                              <span className="text-[10px] font-medium bg-red-50 text-red-700 px-1.5 py-0.2 rounded border border-red-200">
                                {item.product.color}
                              </span>
                            )}
                            {item.product.fabric && (
                              <span className="text-[10px] font-medium bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded border border-emerald-200">
                                {item.product.fabric}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {item.product.code} {item.product.hsn_code ? `| HSN: ${item.product.hsn_code}` : ''}
                          </div>
                        </td>

                        {/* Quantity with +/- */}
                        <td className="py-2.5 px-2 text-center">
                          <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                            <button
                              onClick={() => handleQuantityChange(idx, item.quantity - 1)}
                              className="p-1 hover:bg-slate-200 text-slate-600"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleQuantityChange(idx, Number(e.target.value))}
                              className="w-10 text-center font-bold text-xs bg-transparent border-0 focus:outline-none"
                            />
                            <button
                              onClick={() => handleQuantityChange(idx, item.quantity + 1)}
                              className="p-1 hover:bg-slate-200 text-slate-600"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          {item.quantity > item.product.current_stock && (
                            <div className="text-[9px] text-red-500 font-medium mt-0.5">
                              Exceeds stock ({item.product.current_stock})
                            </div>
                          )}
                        </td>

                        {/* Unit Price */}
                        <td className="py-2.5 px-2 text-right">
                          <input
                            type="number"
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(e) => handlePriceChange(idx, Number(e.target.value))}
                            className="w-20 p-1 text-right bg-slate-50 border border-slate-200 rounded font-mono font-medium text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                          />
                        </td>

                        {/* Discount % */}
                        <td className="py-2.5 px-2 text-right">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            onKeyDown={(e) => {
                              if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                            }}
                            value={item.discountPercent}
                            onChange={(e) => handleDiscountChange(idx, Math.max(0, Math.min(100, Number(e.target.value) || 0)), true)}
                            className="w-14 p-1 text-right bg-slate-50 border border-slate-200 rounded font-mono text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                          />
                        </td>

                        {/* Taxable Value */}
                        <td className="py-2.5 px-2 text-right font-mono text-slate-700">
                          ₹{item.calc.taxableValue.toFixed(2)}
                        </td>

                        {/* GST Rate & Tax Amount */}
                        <td className="py-2.5 px-2 text-center">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
                            {item.calc.gstRate}%
                          </span>
                          <div className="text-[9px] text-slate-400 mt-0.5">
                            ₹{item.calc.totalTax.toFixed(2)}
                          </div>
                        </td>

                        {/* Total Line Amount */}
                        <td className="py-2.5 px-3 text-right font-bold font-mono text-slate-900 text-xs">
                          ₹{item.calc.totalAmount.toFixed(2)}
                        </td>

                        {/* Remove */}
                        <td className="py-2.5 px-2 text-center">
                          <button
                            onClick={() => handleRemoveFromCart(idx)}
                            className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Billing Summary & Payment Processing */}
        <div className="space-y-4">
          {/* Financial Calculation Breakdown Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3 text-xs">
            <h4 className="font-bold text-slate-800 border-b border-slate-200 pb-2">
              Bill Summary
            </h4>

            <div className="space-y-2">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal (Gross)</span>
                <span className="font-mono font-medium">{formatCurrency(totals.subtotal)}</span>
              </div>

              {totals.itemDiscountTotal > 0 && (
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Item Discounts</span>
                  <span className="font-mono text-emerald-600">
                    -{formatCurrency(totals.itemDiscountTotal)}
                  </span>
                </div>
              )}

              {/* Bill-level Discount Input */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                <span className="text-slate-600">Bill Discount (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={invoiceDiscountAmount || ''}
                  onKeyDown={(e) => {
                    if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                  }}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setInvoiceDiscountAmount(val);
                    setInvoiceDiscountPercent(0);
                  }}
                  placeholder="0.00"
                  className="w-24 p-1 text-right bg-slate-50 border border-slate-200 rounded text-xs font-mono"
                />
              </div>

              <div className="flex justify-between text-slate-700 font-medium border-t border-slate-200 pt-2">
                <span>Net Taxable Value</span>
                <span className="font-mono">{formatCurrency(totals.taxableAmount)}</span>
              </div>

              {/* GST Breakdown */}
              {!isInterstate ? (
                <>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>CGST Total</span>
                    <span className="font-mono">{formatCurrency(totals.cgstTotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>SGST Total</span>
                    <span className="font-mono">{formatCurrency(totals.sgstTotal)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>IGST Total</span>
                  <span className="font-mono">{formatCurrency(totals.igstTotal)}</span>
                </div>
              )}

              {totals.roundOff !== 0 && (
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Round Off</span>
                  <span className="font-mono">
                    {totals.roundOff > 0 ? `+${totals.roundOff.toFixed(2)}` : totals.roundOff.toFixed(2)}
                  </span>
                </div>
              )}

              {/* Grand Total */}
              <div className="flex justify-between items-center text-sm font-bold text-slate-900 border-t-2 border-slate-300 pt-3">
                <span>Grand Total</span>
                <span className="text-xl font-mono text-red-600">
                  {formatCurrency(totals.grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Details Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4 text-xs">
            <h4 className="font-bold text-slate-800 border-b border-slate-200 pb-2">
              Payment Settlement
            </h4>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800 focus:outline-none"
              >
                <option value="CASH">Cash Payment</option>
                <option value="UPI">UPI / QR Payment (GPay, PhonePe, Paytm)</option>
                <option value="CARD">Credit / Debit Card</option>
                <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
                <option value="OTHER">Other Mode</option>
              </select>
            </div>

            <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-emerald-900 text-xs font-semibold">Payment Settlement:</span>
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  FULL PAYMENT (PAID)
                </span>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-emerald-200/70">
                <span className="text-slate-600 text-xs">Total Amount Paid:</span>
                <span className="font-mono font-bold text-base text-emerald-700">
                  {formatCurrency(totals.grandTotal)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-slate-500 text-[11px] mb-1">
                Bill Notes <span className="text-slate-400">(Optional)</span>
              </label>
              <input
                type="text"
                placeholder="Reference info..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              />
            </div>

            {/* Finalize Button */}
            <button
              onClick={handleFinalizeInvoice}
              disabled={isSubmitting || cart.length === 0}
              className="w-full py-3 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 active:from-red-800 active:to-rose-800 text-white font-bold rounded-xl shadow-md shadow-red-600/30 transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{isSubmitting ? 'Finalizing Invoice...' : 'Save & Print Invoice'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Post-Save Invoice Detail & Print Modal */}
      <InvoiceDetailModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        invoice={savedInvoice}
      />

      {/* Mobile Camera Barcode Scanner Modal */}
      <CameraBarcodeModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScan={(code) => handleBarcodeScan(code)}
      />
    </div>
  );
};
