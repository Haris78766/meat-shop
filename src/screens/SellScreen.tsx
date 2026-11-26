import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Linking,
} from 'react-native';
import { THEME, PRODUCT_CATALOG } from '../constants';
import { useCartStore } from '../store/useCartStore';
import { useAppStore } from '../store/useAppStore';
import { Customer, DailyRatesMap, ProductDefinition, SaleRecord } from '../types';
import { getRatesForDate } from '../db/repositories/ratesRepo';
import { getAllCustomers, searchCustomers, createCustomer } from '../db/repositories/customerRepo';
import { saveSaleTransaction } from '../db/repositories/salesRepo';
import { getAllInventory } from '../db/repositories/inventoryRepo';
import { parseSaleVoiceInput } from '../services/voiceParser';
import {
  formatCurrency,
  formatUnit,
  normalizePakistaniPhone,
} from '../utils/formatters';
import { printReceipt, shareReceiptPdf } from '../services/receiptService';
import { buildWhatsAppLink, createBillReceiptMessage } from '../services/whatsappService';
import {
  ShoppingCart,
  Mic,
  Trash2,
  Plus,
  Minus,
  Search,
  UserPlus,
  AlertTriangle,
  Printer,
  Share2,
  CheckCircle2,
  Sparkles,
} from 'lucide-react-native';

export const SellScreen: React.FC = () => {
  const { selectedDate, settings, refreshKey, triggerRefresh } = useAppStore();
  const cart = useCartStore();

  const [rates, setRates] = useState<DailyRatesMap>({});
  const [inventoryMap, setInventoryMap] = useState<Record<string, number>>({});
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchCustQuery, setSearchCustQuery] = useState<string>('');
  const [isCustModalOpen, setIsCustModalOpen] = useState<boolean>(false);
  const [isNewCustModalOpen, setIsNewCustModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // New Customer Form State
  const [newCustName, setNewCustName] = useState<string>('');
  const [newCustMobile, setNewCustMobile] = useState<string>('');
  const [newCustAddress, setNewCustAddress] = useState<string>('');
  const [newCustIsMember, setNewCustIsMember] = useState<boolean>(false);
  const [newCustDiscount, setNewCustDiscount] = useState<string>('5');
  const [newCustOpeningBal, setNewCustOpeningBal] = useState<string>('0');

  // Success Receipt Modal
  const [completedSale, setCompletedSale] = useState<SaleRecord | null>(null);

  // Defaulter warning modal state
  const [showDefaulterWarning, setShowDefaulterWarning] = useState<boolean>(false);

  // Voice POS simulation
  const [voiceQueryText, setVoiceQueryText] = useState<string>('');
  const [isVoiceListening, setIsVoiceListening] = useState<boolean>(false);

  const loadData = async () => {
    try {
      const [todayRates, invList, custList] = await Promise.all([
        getRatesForDate(selectedDate),
        getAllInventory(),
        getAllCustomers(),
      ]);
      setRates(todayRates);

      const invMap: Record<string, number> = {};
      invList.forEach((item) => {
        invMap[item.product_id] = item.current_stock;
      });
      setInventoryMap(invMap);
      setCustomers(custList);
    } catch (err: any) {
      Alert.alert('Load Error', err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDate, refreshKey]);

  // Handle adding product to cart
  const handleProductTap = (product: ProductDefinition) => {
    const rate = rates[product.id] || product.default_rate;
    cart.addItem(product, rate, 1);
  };

  // Customer selection & Defaulter Warning Check
  const handleSelectCustomer = (customer: Customer) => {
    cart.setCustomer(customer);
    setIsCustModalOpen(false);

    // If customer has outstanding debt > threshold, show warning
    if (customer.current_balance > settings.credit_warning_threshold) {
      setShowDefaulterWarning(true);
    }
  };

  const handleCreateCustomer = async () => {
    if (!newCustName.trim()) {
      Alert.alert('Error', 'Customer name is required.');
      return;
    }
    if (!newCustMobile.trim()) {
      Alert.alert('Error', 'Customer mobile number is required.');
      return;
    }
    try {
      const created = await createCustomer({
        name: newCustName,
        mobile: newCustMobile,
        address: newCustAddress,
        membership_status: newCustIsMember,
        discount_percent: newCustIsMember ? parseFloat(newCustDiscount) || 5 : 0,
        opening_balance: parseFloat(newCustOpeningBal) || 0,
      });

      handleSelectCustomer(created);
      setIsNewCustModalOpen(false);
      setNewCustName('');
      setNewCustMobile('');
      setNewCustAddress('');
      setNewCustIsMember(false);
      setNewCustDiscount('5');
      setNewCustOpeningBal('0');
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Customer Error', err.message);
    }
  };

  // Voice parsing for POS
  const handleVoiceSimulate = () => {
    setIsVoiceListening(true);
    const sample = 'Meat 2.5 kg leg cash';
    setVoiceQueryText(sample);
    setTimeout(() => {
      setIsVoiceListening(false);
      handleParseVoiceText(sample);
    }, 800);
  };

  const handleParseVoiceText = (textToParse?: string) => {
    const raw = textToParse || voiceQueryText;
    if (!raw.trim()) {
      Alert.alert('Notice', 'Please type or speak sales text first.');
      return;
    }
    const parsed = parseSaleVoiceInput(raw);
    if (parsed.productQuery) {
      const product = PRODUCT_CATALOG.find((p) => p.id === parsed.productQuery);
      if (product) {
        const rate = rates[product.id] || product.default_rate;
        cart.addItem(product, rate, parsed.quantity || 1);
      }
    }
    if (parsed.paymentMethod) {
      cart.setPaymentMethod(parsed.paymentMethod);
    }
    if (parsed.customerName) {
      // Find matching customer
      const found = customers.find((c) =>
        c.name.toLowerCase().includes(parsed.customerName!.toLowerCase())
      );
      if (found) {
        handleSelectCustomer(found);
      } else {
        cart.setCustomerDetails(parsed.customerName, '');
      }
    }

    Alert.alert(
      'Voice Sale Parsed',
      `Parsed: Product: ${parsed.productQuery || 'None'}, Qty: ${parsed.quantity || 1}, Pay: ${
        parsed.paymentMethod || 'cash'
      }\nPlease verify before checkout.`
    );
  };

  // Checkout and complete bill
  const handleCheckout = async () => {
    if (cart.items.length === 0) {
      Alert.alert('Empty Cart', 'Please add products to the cart before completing bill.');
      return;
    }

    const net = cart.getNetTotal();
    const cash = cart.cashReceived;
    const credit = cart.creditAmount;

    if (credit > 0 && !cart.selectedCustomer) {
      Alert.alert('Credit Sale Required', 'Please select an existing customer to record credit sales.');
      return;
    }

    if (Math.abs(cash + credit - net) > 1) {
      Alert.alert(
        'Payment Mismatch',
        `Net Bill is ${formatCurrency(net)}, but Cash (${formatCurrency(
          cash
        )}) + Credit (${formatCurrency(credit)}) equals ${formatCurrency(cash + credit)}.`
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await saveSaleTransaction({
        date: selectedDate,
        customerId: cart.selectedCustomer?.id || null,
        customerName: cart.customerName,
        customerMobile: cart.customerMobile,
        items: cart.items,
        subtotal: cart.getSubtotal(),
        discountPercent: cart.discountPercent,
        discountAmount: cart.getDiscountAmount(),
        netTotal: net,
        cashReceived: cash,
        creditAmount: credit,
        paymentMethod: cart.paymentMethod,
        notes: cart.notes,
      });

      const saleRecord: SaleRecord = {
        id: res.saleId,
        bill_no: res.billNo,
        date: selectedDate,
        customer_id: cart.selectedCustomer?.id || null,
        customer_name: cart.customerName,
        customer_mobile: cart.customerMobile,
        subtotal: cart.getSubtotal(),
        discount_percent: cart.discountPercent,
        discount_amount: cart.getDiscountAmount(),
        net_total: net,
        cash_received: cash,
        credit_amount: credit,
        payment_method: cart.paymentMethod,
        token_no: res.tokenNo,
        items: [...cart.items],
      };

      setCompletedSale(saleRecord);
      cart.clearCart();
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Transaction Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleShareWhatsAppReceipt = async (sale: SaleRecord) => {
    const custBal = cart.customerBalance + sale.credit_amount;
    const msg = createBillReceiptMessage(sale, settings, custBal);
    const link = buildWhatsAppLink(sale.customer_mobile || '', msg);
    const canOpen = await Linking.canOpenURL(link);
    if (canOpen) {
      await Linking.openURL(link);
    } else {
      Alert.alert('Receipt WhatsApp Message', msg);
    }
  };

  const subtotal = cart.getSubtotal();
  const discountAmount = cart.getDiscountAmount();
  const netTotal = cart.getNetTotal();

  return (
    <View style={styles.container}>
      {/* Defaulter Warning Banner if selected customer has overdue balance */}
      {cart.selectedCustomer && cart.customerBalance > settings.credit_warning_threshold && (
        <View style={styles.defaulterBanner}>
          <AlertTriangle size={18} color={THEME.colors.dangerRed} />
          <View style={styles.defaulterTextContainer}>
            <Text style={styles.defaulterTitle}>⚠️ Customer Outstanding Balance Warning</Text>
            <Text style={styles.defaulterDesc}>
              {cart.customerName} owes {formatCurrency(cart.customerBalance)}. Cash sales allowed.
            </Text>
          </View>
        </View>
      )}

      <ScrollView style={styles.leftCol} contentContainerStyle={styles.scrollPad}>
        {/* Voice POS Card */}
        <View style={styles.voiceCard}>
          <View style={styles.voiceHeader}>
            <Sparkles size={16} color={THEME.colors.primaryMaroon} />
            <Text style={styles.voiceTitle}>Voice / Quick Text POS Entry</Text>
          </View>
          <View style={styles.voiceRow}>
            <TextInput
              style={styles.voiceInput}
              value={voiceQueryText}
              onChangeText={setVoiceQueryText}
              placeholder="e.g. Meat 2.5 kg leg cash / Liver half kg credit Ahmed Khan"
              placeholderTextColor={THEME.colors.mutedText}
            />
            <TouchableOpacity
              style={[styles.micBtn, isVoiceListening && styles.micBtnActive]}
              onPress={handleVoiceSimulate}
            >
              <Mic size={16} color={THEME.colors.white} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.parseBtn}
              onPress={() => handleParseVoiceText()}
            >
              <Text style={styles.parseBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Catalog Section 1: Fresh Meat & Mince */}
        <Text style={styles.catalogSectionTitle}>🥩 Fresh Meat & Mince (صاف گوشت و قیمہ)</Text>
        <View style={styles.catalogGrid}>
          {PRODUCT_CATALOG.filter((p) => p.category === 'meat' || p.category === 'mince').map((prod) => {
            const rate = rates[prod.id] || prod.default_rate;
            const stock = inventoryMap[prod.id] || 0;
            return (
              <TouchableOpacity
                key={prod.id}
                style={styles.productButton}
                onPress={() => handleProductTap(prod)}
                activeOpacity={0.7}
              >
                <Text style={styles.prodBtnName}>{prod.name_en}</Text>
                <Text style={styles.prodBtnUrdu}>{prod.name_ur}</Text>
                <View style={styles.prodBtnMeta}>
                  <Text style={styles.prodBtnRate}>Rs. {rate}/{prod.unit}</Text>
                  <Text style={[styles.prodBtnStock, stock <= 5 && styles.lowStock]}>
                    Stock: {formatUnit(stock, prod.unit)}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Catalog Section 2: Fresh By-Products */}
        <Text style={styles.catalogSectionTitle}>🍲 Fresh By-Products (پیک، سیٹ اور عدد)</Text>
        <View style={styles.catalogGrid}>
          {PRODUCT_CATALOG.filter((p) => p.category.startsWith('byproduct')).map((prod) => {
            const rate = rates[prod.id] || prod.default_rate;
            const stock = inventoryMap[prod.id] || 0;
            return (
              <TouchableOpacity
                key={prod.id}
                style={styles.productButtonSmall}
                onPress={() => handleProductTap(prod)}
                activeOpacity={0.7}
              >
                <Text style={styles.prodBtnNameSmall}>{prod.name_en}</Text>
                <Text style={styles.prodBtnUrduSmall}>{prod.name_ur}</Text>
                <Text style={styles.prodBtnRateSmall}>Rs. {rate}/{prod.unit}</Text>
                <Text style={[styles.prodBtnStockSmall, stock <= 3 && styles.lowStock]}>
                  {stock} left
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Cart & Billing Sidebar */}
      <View style={styles.cartSidebar}>
        {/* Customer Header */}
        <View style={styles.customerBar}>
          <TouchableOpacity
            style={styles.custSelectBtn}
            onPress={() => setIsCustModalOpen(true)}
          >
            <View>
              <Text style={styles.custLabel}>Customer (گاہک):</Text>
              <Text style={styles.custName} numberOfLines={1}>
                {cart.customerName} {cart.selectedCustomer?.membership_status ? '⭐ (Member)' : ''}
              </Text>
            </View>
            <Search size={16} color={THEME.colors.primaryMaroon} />
          </TouchableOpacity>
        </View>

        {/* Cart Item List */}
        <ScrollView style={styles.cartList}>
          {cart.items.length === 0 ? (
            <View style={styles.emptyCartBox}>
              <ShoppingCart size={32} color={THEME.colors.mutedText} />
              <Text style={styles.emptyCartText}>Cart is empty. Tap products to add.</Text>
            </View>
          ) : (
            cart.items.map((item) => (
              <View key={item.product_id} style={styles.cartItem}>
                <View style={styles.cartItemLeft}>
                  <Text style={styles.cartItemName}>{item.product_name}</Text>
                  <Text style={styles.cartItemRate}>
                    Rs. {item.unit_price} / {item.unit}
                  </Text>
                </View>

                {/* Qty Controls */}
                <View style={styles.qtyControls}>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() =>
                      cart.updateQuantity(
                        item.product_id,
                        item.unit === 'kg' ? Math.max(0, item.quantity - 0.5) : item.quantity - 1
                      )
                    }
                  >
                    <Minus size={12} color={THEME.colors.charcoal} />
                  </TouchableOpacity>
                  <Text style={styles.qtyText}>
                    {item.unit === 'kg' ? item.quantity.toFixed(1) : item.quantity} {item.unit}
                  </Text>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() =>
                      cart.updateQuantity(
                        item.product_id,
                        item.unit === 'kg' ? item.quantity + 0.5 : item.quantity + 1
                      )
                    }
                  >
                    <Plus size={12} color={THEME.colors.charcoal} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.cartItemSubtotal}>{formatCurrency(item.subtotal)}</Text>

                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => cart.removeItem(item.product_id)}
                >
                  <Trash2 size={14} color={THEME.colors.dangerRed} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>

        {/* Cart Totals & Payment Section */}
        <View style={styles.cartFooter}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal:</Text>
            <Text style={styles.totalVal}>{formatCurrency(subtotal)}</Text>
          </View>

          {cart.discountPercent > 0 && (
            <View style={styles.totalRow}>
              <Text style={styles.discountLabel}>Discount ({cart.discountPercent}%):</Text>
              <Text style={styles.discountVal}>-{formatCurrency(discountAmount)}</Text>
            </View>
          )}

          <View style={[styles.totalRow, styles.netRow]}>
            <Text style={styles.netLabel}>NET TOTAL:</Text>
            <Text style={styles.netVal}>{formatCurrency(netTotal)}</Text>
          </View>

          {/* Payment Method Selector */}
          <View style={styles.payMethodRow}>
            {(['cash', 'credit', 'split'] as const).map((method) => {
              const isSelected = cart.paymentMethod === method;
              return (
                <TouchableOpacity
                  key={method}
                  style={[styles.payMethodBtn, isSelected && styles.payMethodBtnActive]}
                  onPress={() => cart.setPaymentMethod(method)}
                >
                  <Text
                    style={[
                      styles.payMethodText,
                      isSelected && styles.payMethodTextActive,
                    ]}
                  >
                    {method.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Split Payment Inputs */}
          {cart.paymentMethod === 'split' && (
            <View style={styles.splitInputRow}>
              <View style={styles.splitCol}>
                <Text style={styles.splitLabel}>Cash (Rs):</Text>
                <TextInput
                  style={styles.splitInput}
                  value={String(cart.cashReceived)}
                  onChangeText={(val) => {
                    const c = parseInt(val, 10) || 0;
                    cart.setPaymentAllocation(c, Math.max(0, netTotal - c));
                  }}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.splitCol}>
                <Text style={styles.splitLabel}>Credit (Rs):</Text>
                <TextInput
                  style={styles.splitInput}
                  value={String(cart.creditAmount)}
                  onChangeText={(val) => {
                    const cr = parseInt(val, 10) || 0;
                    cart.setPaymentAllocation(Math.max(0, netTotal - cr), cr);
                  }}
                  keyboardType="numeric"
                />
              </View>
            </View>
          )}

          {/* Checkout Button */}
          <TouchableOpacity
            style={[
              styles.checkoutBtn,
              (cart.items.length === 0 || isSubmitting) && styles.checkoutBtnDisabled,
            ]}
            onPress={handleCheckout}
            disabled={cart.items.length === 0 || isSubmitting}
            activeOpacity={0.8}
          >
            {isSubmitting ? (
              <ActivityIndicator color={THEME.colors.white} />
            ) : (
              <Text style={styles.checkoutBtnText}>COMPLETE BILL ({formatCurrency(netTotal)})</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Customer Selection Modal */}
      <Modal visible={isCustModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Customer</Text>
              <TouchableOpacity onPress={() => setIsCustModalOpen(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchBoxRow}>
              <TextInput
                style={styles.searchModalInput}
                value={searchCustQuery}
                onChangeText={setSearchCustQuery}
                placeholder="Search by customer name or phone..."
              />
              <TouchableOpacity
                style={styles.newCustBtn}
                onPress={() => {
                  setIsCustModalOpen(false);
                  setIsNewCustModalOpen(true);
                }}
              >
                <UserPlus size={16} color={THEME.colors.white} />
              </TouchableOpacity>
            </View>

            {/* Walk-in Customer Option */}
            <TouchableOpacity
              style={styles.walkInBtn}
              onPress={() => {
                cart.setCustomer(null);
                setIsCustModalOpen(false);
              }}
            >
              <Text style={styles.walkInText}>Walk-in Cash Customer (نقد گاہک)</Text>
            </TouchableOpacity>

            <ScrollView style={styles.custList}>
              {customers
                .filter(
                  (c) =>
                    c.name.toLowerCase().includes(searchCustQuery.toLowerCase()) ||
                    c.mobile.includes(searchCustQuery)
                )
                .map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={styles.custItem}
                    onPress={() => handleSelectCustomer(c)}
                  >
                    <View>
                      <Text style={styles.custItemName}>
                        {c.name} {c.membership_status ? '⭐ (VIP Member)' : ''}
                      </Text>
                      <Text style={styles.custItemPhone}>{c.mobile}</Text>
                    </View>
                    <View style={styles.custBalBox}>
                      <Text
                        style={[
                          styles.custBalVal,
                          c.current_balance > 0 ? styles.debtBal : styles.cleanBal,
                        ]}
                      >
                        {formatCurrency(c.current_balance)}
                      </Text>
                      <Text style={styles.custBalLabel}>
                        {c.current_balance > 0 ? 'Due Debt' : 'Clear'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Register New Customer Modal */}
      <Modal visible={isNewCustModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Register New Customer</Text>
              <TouchableOpacity onPress={() => setIsNewCustModalOpen(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <Text style={styles.inputLabel}>Full Name (نام):</Text>
              <TextInput
                style={styles.textInput}
                value={newCustName}
                onChangeText={setNewCustName}
                placeholder="e.g. Tariq Mehmood"
              />

              <Text style={styles.inputLabel}>Mobile Number (موبائل نمبر):</Text>
              <TextInput
                style={styles.textInput}
                value={newCustMobile}
                onChangeText={setNewCustMobile}
                keyboardType="phone-pad"
                placeholder="e.g. 03001234567"
              />

              <Text style={styles.inputLabel}>Address / Area (پتہ):</Text>
              <TextInput
                style={styles.textInput}
                value={newCustAddress}
                onChangeText={setNewCustAddress}
                placeholder="e.g. Main Bazar"
              />

              <TouchableOpacity
                style={[styles.memberCheckBtn, newCustIsMember && styles.memberCheckBtnActive]}
                onPress={() => setNewCustIsMember(!newCustIsMember)}
              >
                <CheckCircle2
                  size={18}
                  color={newCustIsMember ? THEME.colors.primaryMaroon : THEME.colors.mutedText}
                />
                <Text style={styles.memberCheckText}>Enable VIP Membership Discount</Text>
              </TouchableOpacity>

              {newCustIsMember && (
                <View>
                  <Text style={styles.inputLabel}>Discount Percentage (%):</Text>
                  <TextInput
                    style={styles.textInput}
                    value={newCustDiscount}
                    onChangeText={setNewCustDiscount}
                    keyboardType="numeric"
                  />
                </View>
              )}

              <Text style={styles.inputLabel}>Opening Balance (شروع ادھار Rs):</Text>
              <TextInput
                style={styles.textInput}
                value={newCustOpeningBal}
                onChangeText={setNewCustOpeningBal}
                keyboardType="numeric"
              />

              <TouchableOpacity style={styles.submitCustBtn} onPress={handleCreateCustomer}>
                <Text style={styles.submitCustBtnText}>SAVE & SELECT CUSTOMER</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Bill Success Receipt Modal */}
      {completedSale && (
        <Modal visible={true} animationType="fade" transparent>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxHeight: '90%' }]}>
              <View style={styles.successHeader}>
                <CheckCircle2 size={36} color={THEME.colors.successGreen} />
                <Text style={styles.successTitle}>Bill Saved Successfully!</Text>
                <Text style={styles.successBillNo}>Bill #{completedSale.bill_no}</Text>
                <Text style={styles.successToken}>Token #{completedSale.token_no}</Text>
              </View>

              <View style={styles.receiptSummary}>
                <Text style={styles.recCust}>Customer: {completedSale.customer_name}</Text>
                <Text style={styles.recTotal}>Net Amount: {formatCurrency(completedSale.net_total)}</Text>
                <Text style={styles.recPay}>
                  Paid: {formatCurrency(completedSale.cash_received)} | Credit: {formatCurrency(completedSale.credit_amount)}
                </Text>
              </View>

              <View style={styles.receiptActions}>
                <TouchableOpacity
                  style={styles.receiptBtn}
                  onPress={() => printReceipt(completedSale, settings)}
                >
                  <Printer size={16} color={THEME.colors.white} />
                  <Text style={styles.receiptBtnText}>Print Receipt</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.receiptBtn}
                  onPress={() => shareReceiptPdf(completedSale, settings)}
                >
                  <Share2 size={16} color={THEME.colors.white} />
                  <Text style={styles.receiptBtnText}>Share PDF</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.receiptBtn, { backgroundColor: '#10B981' }]}
                  onPress={() => handleShareWhatsAppReceipt(completedSale)}
                >
                  <Text style={styles.receiptBtnText}>WhatsApp</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.closeReceiptBtn}
                onPress={() => setCompletedSale(null)}
              >
                <Text style={styles.closeReceiptBtnText}>Start New Sale</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: THEME.colors.lightBg,
  },
  leftCol: {
    flex: 1,
  },
  scrollPad: {
    padding: 12,
    gap: 12,
  },
  defaulterBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: '#FEE2E2',
    borderBottomWidth: 1,
    borderBottomColor: '#F87171',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    gap: 8,
  },
  defaulterTextContainer: {
    flex: 1,
  },
  defaulterTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.dangerRed,
  },
  defaulterDesc: {
    fontSize: 11,
    color: '#7F1D1D',
  },
  voiceCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  voiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  voiceTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  voiceRow: {
    flexDirection: 'row',
    gap: 6,
  },
  voiceInput: {
    flex: 1,
    backgroundColor: THEME.colors.white,
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 34,
    fontSize: 11,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  micBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 6,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnActive: {
    backgroundColor: THEME.colors.dangerRed,
  },
  parseBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    paddingHorizontal: 10,
    borderRadius: 6,
    justifyContent: 'center',
  },
  parseBtnText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  catalogSectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    marginTop: 4,
  },
  catalogGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  productButton: {
    width: '48%',
    backgroundColor: THEME.colors.white,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  prodBtnName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  prodBtnUrdu: {
    fontSize: 12,
    color: THEME.colors.primaryMaroon,
    fontWeight: '600',
  },
  prodBtnMeta: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prodBtnRate: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  prodBtnStock: {
    fontSize: 10,
    color: THEME.colors.mutedText,
  },
  lowStock: {
    color: THEME.colors.dangerRed,
    fontWeight: 'bold',
  },
  productButtonSmall: {
    width: '31%',
    backgroundColor: THEME.colors.white,
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  prodBtnNameSmall: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  prodBtnUrduSmall: {
    fontSize: 10,
    color: THEME.colors.primaryMaroon,
  },
  prodBtnRateSmall: {
    fontSize: 10,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    marginTop: 2,
  },
  prodBtnStockSmall: {
    fontSize: 9,
    color: THEME.colors.mutedText,
  },
  cartSidebar: {
    width: 320,
    backgroundColor: THEME.colors.white,
    borderLeftWidth: 1,
    borderLeftColor: THEME.colors.cardBorder,
    display: 'flex',
    flexDirection: 'column',
  },
  customerBar: {
    padding: 10,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.cardBorder,
  },
  custSelectBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  custLabel: {
    fontSize: 10,
    color: THEME.colors.mutedText,
    fontWeight: '600',
  },
  custName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  cartList: {
    flex: 1,
    padding: 8,
  },
  emptyCartBox: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
    gap: 8,
  },
  emptyCartText: {
    fontSize: 12,
    color: THEME.colors.mutedText,
    textAlign: 'center',
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cartItemLeft: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  cartItemRate: {
    fontSize: 10,
    color: THEME.colors.mutedText,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginHorizontal: 6,
  },
  qtyBtn: {
    backgroundColor: '#F1F3F7',
    width: 22,
    height: 22,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    minWidth: 40,
    textAlign: 'center',
  },
  cartItemSubtotal: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    marginRight: 6,
  },
  removeBtn: {
    padding: 4,
  },
  cartFooter: {
    padding: 12,
    backgroundColor: '#FAFAFC',
    borderTopWidth: 1,
    borderTopColor: THEME.colors.cardBorder,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  totalLabel: {
    fontSize: 12,
    color: THEME.colors.mutedText,
  },
  totalVal: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  discountLabel: {
    fontSize: 12,
    color: THEME.colors.successGreen,
  },
  discountVal: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.successGreen,
  },
  netRow: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 6,
    marginTop: 4,
    marginBottom: 10,
  },
  netLabel: {
    fontSize: 14,
    fontWeight: '900',
    color: THEME.colors.primaryMaroon,
  },
  netVal: {
    fontSize: 16,
    fontWeight: '900',
    color: THEME.colors.primaryMaroon,
  },
  payMethodRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  payMethodBtn: {
    flex: 1,
    backgroundColor: '#F1F3F7',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  payMethodBtnActive: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderColor: THEME.colors.accentGold,
  },
  payMethodText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  payMethodTextActive: {
    color: THEME.colors.white,
  },
  splitInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  splitCol: {
    flex: 1,
  },
  splitLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  splitInput: {
    backgroundColor: THEME.colors.white,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 6,
    paddingHorizontal: 6,
    height: 32,
    fontSize: 12,
    fontWeight: 'bold',
  },
  checkoutBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutBtnDisabled: {
    opacity: 0.5,
  },
  checkoutBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: THEME.colors.white,
    borderRadius: 14,
    padding: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  modalCloseText: {
    fontSize: 18,
    color: THEME.colors.mutedText,
    padding: 4,
  },
  searchBoxRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  searchModalInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
  },
  newCustBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walkInBtn: {
    backgroundColor: '#F1F5F9',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  walkInText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  custList: {
    maxHeight: 280,
  },
  custItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  custItemName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  custItemPhone: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  custBalBox: {
    alignItems: 'flex-end',
  },
  custBalVal: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  debtBal: {
    color: THEME.colors.dangerRed,
  },
  cleanBal: {
    color: THEME.colors.successGreen,
  },
  custBalLabel: {
    fontSize: 9,
    color: THEME.colors.mutedText,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
  },
  memberCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  memberCheckBtnActive: {},
  memberCheckText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  submitCustBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitCustBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  successHeader: {
    alignItems: 'center',
    paddingVertical: 12,
    gap: 4,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: THEME.colors.successGreen,
  },
  successBillNo: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  successToken: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.primaryMaroon,
  },
  receiptSummary: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 8,
    marginVertical: 10,
    gap: 4,
  },
  recCust: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  recTotal: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  recPay: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  receiptActions: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 10,
  },
  receiptBtn: {
    flex: 1,
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  receiptBtnText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  closeReceiptBtn: {
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeReceiptBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
});
