import { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import ProductSearchGrid from '../components/pos/ProductSearchGrid.jsx';
import CheckoutCart from '../components/pos/CheckoutCart.jsx';
import PaymentModal from '../components/pos/PaymentModal.jsx';
import ThermalReceipt from '../components/pos/ThermalReceipt.jsx';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function PosPage() {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();
  const searchInputRef = useRef(null);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [completedSale, setCompletedSale] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['pos-products', search, selectedCategory],
    queryFn: async () => {
      const { data: res } = await api.get('/products', {
        params: {
          search,
          category: selectedCategory === 'ALL' ? '' : selectedCategory,
          posMode: 'true',
        },
      });
      return res;
    },
  });

  const products = data?.products || [];
  const categories = data?.categories || [];

  const totals = useMemo(() => {
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;

    for (const item of cart) {
      const gross = round2(item.sellingPrice * item.qty);
      const disc = round2(gross * ((item.discountPercent || 0) / 100));
      const taxable = round2(gross - disc);
      const tax = round2(taxable * (item.taxRate / 100));
      subtotal = round2(subtotal + gross);
      totalDiscount = round2(totalDiscount + disc);
      totalTax = round2(totalTax + tax);
    }

    return {
      subtotal,
      totalDiscount,
      totalTax,
      grandTotal: round2(subtotal - totalDiscount + totalTax),
    };
  }, [cart]);

  const addToCart = (product) => {
    if (product.isExpired) {
      toast.error(`Batch ${product.batchNumber} is expired and locked from sale.`);
      return;
    }
    if (product.stockQty <= 0) {
      toast.error(`${product.name} is out of stock.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i._id === product._id);
      if (existing) {
        if (existing.qty >= product.stockQty) {
          toast.error(`Maximum stock (${product.stockQty}) reached for ${product.sku}`);
          return prev;
        }
        return prev.map((i) =>
          i._id === product._id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { ...product, qty: 1, discountPercent: 0 }];
    });
  };

  const handleExactSubmit = (term) => {
    const lower = term.toLowerCase();
    const match = products.find(
      (p) =>
        p.sku.toLowerCase() === lower ||
        (p.barcode && p.barcode.toLowerCase() === lower)
    );
    if (match) {
      addToCart(match);
      setSearch('');
    }
  };

  const updateQty = (id, nextQty) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i._id !== id));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i._id === id ? { ...i, qty: Math.min(nextQty, i.stockQty) } : i
      )
    );
  };

  const updateDiscount = (id, rawVal) => {
    const val = Math.max(0, Math.min(100, Number(rawVal) || 0));
    setCart((prev) =>
      prev.map((i) => (i._id === id ? { ...i, discountPercent: val } : i))
    );
  };

  // Keyboard shortcuts: / or F2 -> search, F9 -> payment modal, Esc -> close modal
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'F2' || (e.key === '/' && document.activeElement?.tagName !== 'INPUT')) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F9') {
        if (cart.length > 0 && !completedSale) {
          e.preventDefault();
          setPaymentOpen(true);
        }
      } else if (e.key === 'Escape') {
        setPaymentOpen(false);
        setCompletedSale(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cart.length, completedSale]);

  const checkoutMutation = useMutation({
    mutationFn: async ({ paymentMethod, paymentBreakdown }) => {
      const payload = {
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
        items: cart.map((item) => ({
          productId: item._id,
          sku: item.sku,
          qty: item.qty,
          discountPercent: item.discountPercent || 0,
        })),
        paymentMethod,
        paymentBreakdown,
      };
      const { data: res } = await api.post('/sales', payload);
      return res.sale;
    },
    onSuccess: (sale) => {
      toast.success(`Invoice ${sale.invoiceNumber} settled`);
      setCart([]);
      setCustomerName('Walk-in Customer');
      setCustomerPhone('');
      setPaymentOpen(false);
      setCompletedSale(sale);
      queryClient.invalidateQueries({ queryKey: ['pos-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Checkout failed');
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (product) => {
      await api.delete(`/products/${product._id}`);
      return product;
    },
    onSuccess: (deleted) => {
      toast.success(`SKU ${deleted.sku} archived`);
      setCart((prev) => prev.filter((item) => item._id !== deleted._id));
      queryClient.invalidateQueries({ queryKey: ['pos-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Could not delete product');
    },
  });

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">Point of Sale</h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            FEFO batch order active · Shortcuts:{' '}
            <span className="font-mono text-slate-800 dark:text-slate-300">/</span> or{' '}
            <span className="font-mono text-slate-800 dark:text-slate-300">F2</span> lookup,{' '}
            <span className="font-mono text-slate-800 dark:text-slate-300">F9</span> pay,{' '}
            <span className="font-mono text-slate-800 dark:text-slate-300">Esc</span> close
          </p>
        </div>
      </div>

      <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ProductSearchGrid
            searchInputRef={searchInputRef}
            search={search}
            onSearchChange={setSearch}
            onExactSubmit={handleExactSubmit}
            categories={categories}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            products={products}
            isLoading={isLoading}
            onAddToCart={addToCart}
            canDelete={isOwner}
            isDeleting={deleteProductMutation.isPending}
            onDeleteProduct={(product) => deleteProductMutation.mutate(product)}
          />
        </div>

        <div className="lg:col-span-4">
          <CheckoutCart
            items={cart}
            totals={totals}
            customerName={customerName}
            customerPhone={customerPhone}
            onCustomerNameChange={setCustomerName}
            onCustomerPhoneChange={setCustomerPhone}
            onUpdateQty={updateQty}
            onUpdateDiscount={updateDiscount}
            onRemoveItem={(id) => setCart((prev) => prev.filter((i) => i._id !== id))}
            onClearCart={() => setCart([])}
            onOpenPayment={() => setPaymentOpen(true)}
          />
        </div>
      </div>

      <PaymentModal
        isOpen={paymentOpen}
        grandTotal={totals.grandTotal}
        isSubmitting={checkoutMutation.isPending}
        onClose={() => setPaymentOpen(false)}
        onConfirm={(payload) => checkoutMutation.mutate(payload)}
      />

      <ThermalReceipt sale={completedSale} onClose={() => setCompletedSale(null)} />
    </div>
  );
}
