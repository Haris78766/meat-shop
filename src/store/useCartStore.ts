import { create } from 'zustand';
import { CartItem, Customer, PaymentMethod, ProductDefinition } from '../types';

interface CartState {
  items: CartItem[];
  selectedCustomer: Customer | null;
  customerName: string;
  customerMobile: string;
  customerBalance: number;
  discountPercent: number;
  paymentMethod: PaymentMethod;
  cashReceived: number;
  creditAmount: number;
  notes: string;

  // Actions
  addItem: (product: ProductDefinition, rate: number, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  setCustomer: (customer: Customer | null) => void;
  setCustomerDetails: (name: string, mobile: string) => void;
  setDiscountPercent: (percent: number) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setPaymentAllocation: (cash: number, credit: number) => void;
  setNotes: (notes: string) => void;

  // Getters / Computations
  getSubtotal: () => number;
  getDiscountAmount: () => number;
  getNetTotal: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  selectedCustomer: null,
  customerName: 'Walk-in Customer',
  customerMobile: '',
  customerBalance: 0,
  discountPercent: 0,
  paymentMethod: 'cash',
  cashReceived: 0,
  creditAmount: 0,
  notes: '',

  addItem: (product: ProductDefinition, rate: number, quantity: number = 1) => {
    const current = get().items;
    const existingIndex = current.findIndex((i) => i.product_id === product.id);

    if (existingIndex >= 0) {
      const updated = [...current];
      const newQty = updated[existingIndex].quantity + quantity;
      updated[existingIndex].quantity = newQty;
      updated[existingIndex].subtotal = Math.round(newQty * rate);
      set({ items: updated });
    } else {
      const newItem: CartItem = {
        product_id: product.id,
        product_name: product.name_en,
        product_name_ur: product.name_ur,
        unit: product.unit,
        unit_price: rate,
        quantity: quantity,
        subtotal: Math.round(quantity * rate),
      };
      set({ items: [...current, newItem] });
    }

    // Auto-update cash allocation to match net total for cash sales
    const net = get().getNetTotal();
    if (get().paymentMethod === 'cash') {
      set({ cashReceived: net, creditAmount: 0 });
    } else if (get().paymentMethod === 'credit') {
      set({ cashReceived: 0, creditAmount: net });
    }
  },

  updateQuantity: (productId: string, quantity: number) => {
    if (quantity <= 0) {
      get().removeItem(productId);
      return;
    }
    const updated = get().items.map((item) => {
      if (item.product_id === productId) {
        return {
          ...item,
          quantity,
          subtotal: Math.round(quantity * item.unit_price),
        };
      }
      return item;
    });
    set({ items: updated });

    const net = get().getNetTotal();
    if (get().paymentMethod === 'cash') {
      set({ cashReceived: net, creditAmount: 0 });
    } else if (get().paymentMethod === 'credit') {
      set({ cashReceived: 0, creditAmount: net });
    }
  },

  removeItem: (productId: string) => {
    const updated = get().items.filter((i) => i.product_id !== productId);
    set({ items: updated });
    const net = get().getNetTotal();
    if (get().paymentMethod === 'cash') {
      set({ cashReceived: net, creditAmount: 0 });
    } else if (get().paymentMethod === 'credit') {
      set({ cashReceived: 0, creditAmount: net });
    }
  },

  clearCart: () => {
    set({
      items: [],
      selectedCustomer: null,
      customerName: 'Walk-in Customer',
      customerMobile: '',
      customerBalance: 0,
      discountPercent: 0,
      paymentMethod: 'cash',
      cashReceived: 0,
      creditAmount: 0,
      notes: '',
    });
  },

  setCustomer: (customer: Customer | null) => {
    if (customer) {
      const discount = customer.membership_status ? customer.discount_percent || 5 : 0;
      set({
        selectedCustomer: customer,
        customerName: customer.name,
        customerMobile: customer.mobile,
        customerBalance: customer.current_balance,
        discountPercent: discount,
      });
    } else {
      set({
        selectedCustomer: null,
        customerName: 'Walk-in Customer',
        customerMobile: '',
        customerBalance: 0,
        discountPercent: 0,
      });
    }
  },

  setCustomerDetails: (name: string, mobile: string) => {
    set({ customerName: name, customerMobile: mobile });
  },

  setDiscountPercent: (percent: number) => {
    set({ discountPercent: Math.max(0, Math.min(100, percent)) });
    const net = get().getNetTotal();
    if (get().paymentMethod === 'cash') {
      set({ cashReceived: net, creditAmount: 0 });
    } else if (get().paymentMethod === 'credit') {
      set({ cashReceived: 0, creditAmount: net });
    }
  },

  setPaymentMethod: (method: PaymentMethod) => {
    const net = get().getNetTotal();
    if (method === 'cash') {
      set({ paymentMethod: method, cashReceived: net, creditAmount: 0 });
    } else if (method === 'credit') {
      set({ paymentMethod: method, cashReceived: 0, creditAmount: net });
    } else {
      // Split: half/half default or preserve
      const half = Math.round(net / 2);
      set({ paymentMethod: method, cashReceived: half, creditAmount: net - half });
    }
  },

  setPaymentAllocation: (cash: number, credit: number) => {
    set({ cashReceived: cash, creditAmount: credit });
  },

  setNotes: (notes: string) => set({ notes }),

  getSubtotal: () => {
    return get().items.reduce((sum, item) => sum + item.subtotal, 0);
  },

  getDiscountAmount: () => {
    const sub = get().getSubtotal();
    const pct = get().discountPercent;
    return Math.round((sub * pct) / 100);
  },

  getNetTotal: () => {
    const sub = get().getSubtotal();
    const disc = get().getDiscountAmount();
    return Math.max(0, sub - disc);
  },
}));
