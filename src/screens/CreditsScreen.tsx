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
import { THEME } from '../constants';
import { useAppStore } from '../store/useAppStore';
import { Customer, CustomerLedgerEntry } from '../types';
import {
  getAllCustomers,
  receiveCustomerPayment,
  getCustomerLedger,
} from '../db/repositories/customerRepo';
import {
  formatCurrency,
  formatDisplayDate,
  normalizePakistaniPhone,
} from '../utils/formatters';
import { buildWhatsAppLink, createCreditReminderMessage } from '../services/whatsappService';
import {
  BookOpen,
  Search,
  DollarSign,
  TrendingUp,
  Clock,
  ArrowDownCircle,
  ArrowUpCircle,
  Send,
  PlusCircle,
  CheckCircle2,
  FileText,
} from 'lucide-react-native';

export const CreditsScreen: React.FC = () => {
  const { selectedDate, settings, refreshKey, triggerRefresh } = useAppStore();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected customer for detail/ledger modal
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [ledgerEntries, setLedgerEntries] = useState<CustomerLedgerEntry[]>([]);
  const [isLedgerLoading, setIsLedgerLoading] = useState<boolean>(false);

  // Receive Payment Modal
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('Cash');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState<boolean>(false);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const list = await getAllCustomers();
      setCustomers(list);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  // Aggregate credit calculations
  const totalOutstanding = customers.reduce((sum, c) => sum + c.current_balance, 0);
  const customersWithDebt = customers.filter((c) => c.current_balance > 0);

  const handleOpenLedger = async (customer: Customer) => {
    setSelectedCustomer(customer);
    try {
      setIsLedgerLoading(true);
      const entries = await getCustomerLedger(customer.id);
      setLedgerEntries(entries);
    } catch (err: any) {
      Alert.alert('Ledger Error', err.message);
    } finally {
      setIsLedgerLoading(false);
    }
  };

  const handleOpenPayment = (customer: Customer) => {
    setSelectedCustomer(customer);
    setPaymentAmount('');
    setPaymentNotes('');
    setIsPaymentModalOpen(true);
  };

  const handleProcessPayment = async () => {
    if (!selectedCustomer) return;
    const amount = parseFloat(paymentAmount) || 0;

    if (amount <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid payment amount greater than Rs. 0.');
      return;
    }

    if (amount > selectedCustomer.current_balance) {
      Alert.alert(
        'Validation Error',
        `Payment (Rs. ${amount}) cannot exceed current outstanding debt of ${formatCurrency(
          selectedCustomer.current_balance
        )}.`
      );
      return;
    }

    try {
      setIsSubmittingPayment(true);
      const { newBalance } = await receiveCustomerPayment({
        customerId: selectedCustomer.id,
        date: selectedDate,
        amount,
        paymentMethod,
        notes: paymentNotes,
      });

      Alert.alert(
        'Payment Recorded',
        `Received ${formatCurrency(amount)} from ${selectedCustomer.name}!\nRemaining Balance: ${formatCurrency(
          newBalance
        )}`
      );

      setIsPaymentModalOpen(false);
      triggerRefresh();
      if (selectedCustomer) {
        setSelectedCustomer({ ...selectedCustomer, current_balance: newBalance });
        const refreshedLedger = await getCustomerLedger(selectedCustomer.id);
        setLedgerEntries(refreshedLedger);
      }
    } catch (err: any) {
      Alert.alert('Payment Error', err.message);
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleWhatsAppReminder = async (customer: Customer) => {
    if (!customer.mobile) {
      Alert.alert('Error', 'Customer mobile number is not registered.');
      return;
    }

    const message = createCreditReminderMessage(customer, settings);
    const link = buildWhatsAppLink(customer.mobile, message);
    const canOpen = await Linking.canOpenURL(link);
    if (canOpen) {
      await Linking.openURL(link);
    } else {
      Alert.alert('WhatsApp Reminder Preview', message);
    }
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.mobile.includes(searchQuery)
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* 4 Summary Dashboard Cards */}
      <View style={styles.metricsGrid}>
        <View style={[styles.metricCard, { borderLeftColor: THEME.colors.dangerRed }]}>
          <Text style={styles.metricLabel}>Total Outstanding Debt</Text>
          <Text style={[styles.metricValue, { color: THEME.colors.dangerRed }]}>
            {formatCurrency(totalOutstanding)}
          </Text>
          <Text style={styles.metricSub}>{customersWithDebt.length} customers with dues</Text>
        </View>

        <View style={[styles.metricCard, { borderLeftColor: THEME.colors.successGreen }]}>
          <Text style={styles.metricLabel}>Credit Recovered Today</Text>
          <Text style={[styles.metricValue, { color: THEME.colors.successGreen }]}>
            {formatCurrency(0)}
          </Text>
          <Text style={styles.metricSub}>Recorded cash collections</Text>
        </View>
      </View>

      {/* Customer Ledger Search & List */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Customer Credit Khata Ledger</Text>
            <Text style={styles.cardSubtitle}>ادھار کھاتہ و بقایا جات</Text>
          </View>
          <BookOpen size={20} color={THEME.colors.primaryMaroon} />
        </View>

        <View style={styles.searchBar}>
          <Search size={16} color={THEME.colors.mutedText} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by customer name or phone..."
          />
        </View>

        {isLoading ? (
          <ActivityIndicator color={THEME.colors.primaryMaroon} style={{ marginVertical: 20 }} />
        ) : filteredCustomers.length === 0 ? (
          <Text style={styles.emptyText}>No customers found.</Text>
        ) : (
          filteredCustomers.map((c) => (
            <View key={c.id} style={styles.custCard}>
              <View style={styles.custMainRow}>
                <View style={styles.custInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.custName}>{c.name}</Text>
                    {c.membership_status && (
                      <View style={styles.vipBadge}>
                        <Text style={styles.vipBadgeText}>VIP ({c.discount_percent}%)</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.custPhone}>📞 {c.mobile} • {c.address || 'Local'}</Text>
                </View>

                <View style={styles.balanceBox}>
                  <Text
                    style={[
                      styles.balanceVal,
                      c.current_balance > 0 ? styles.debtColor : styles.clearColor,
                    ]}
                  >
                    {formatCurrency(c.current_balance)}
                  </Text>
                  <Text style={styles.balanceStatus}>
                    {c.current_balance > 0 ? 'Due Debt' : 'Clear'}
                  </Text>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.custActionsRow}>
                <TouchableOpacity
                  style={styles.actionLedgerBtn}
                  onPress={() => handleOpenLedger(c)}
                >
                  <FileText size={14} color={THEME.colors.charcoal} />
                  <Text style={styles.actionLedgerText}>View Statement</Text>
                </TouchableOpacity>

                {c.current_balance > 0 && (
                  <>
                    <TouchableOpacity
                      style={styles.actionWaBtn}
                      onPress={() => handleWhatsAppReminder(c)}
                    >
                      <Send size={14} color="#047857" />
                      <Text style={styles.actionWaText}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionPayBtn}
                      onPress={() => handleOpenPayment(c)}
                    >
                      <PlusCircle size={14} color={THEME.colors.white} />
                      <Text style={styles.actionPayText}>Receive Pay</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          ))
        )}
      </View>

      {/* Customer Account Details & Ledger Statement Modal */}
      {selectedCustomer && (
        <Modal visible={Boolean(selectedCustomer) && !isPaymentModalOpen} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>{selectedCustomer.name}'s Account</Text>
                  <Text style={styles.modalPhone}>📞 {selectedCustomer.mobile}</Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedCustomer(null)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Balance Header */}
              <View style={styles.ledgerBalanceCard}>
                <Text style={styles.ledgerBalLabel}>Current Outstanding Debt:</Text>
                <Text
                  style={[
                    styles.ledgerBalVal,
                    selectedCustomer.current_balance > 0 ? styles.debtColor : styles.clearColor,
                  ]}
                >
                  {formatCurrency(selectedCustomer.current_balance)}
                </Text>
              </View>

              {/* Ledger Entries List */}
              <Text style={styles.statementTitle}>Ledger History (کھاتہ تفصیل):</Text>
              {isLedgerLoading ? (
                <ActivityIndicator color={THEME.colors.primaryMaroon} style={{ marginVertical: 20 }} />
              ) : ledgerEntries.length === 0 ? (
                <Text style={styles.emptyText}>No transaction history found.</Text>
              ) : (
                <ScrollView style={styles.ledgerScroll}>
                  {ledgerEntries.map((e) => {
                    const isCredit = e.type === 'sale_credit' || e.type === 'opening_balance';
                    return (
                      <View key={e.id} style={styles.ledgerItem}>
                        <View style={styles.ledgerItemIcon}>
                          {isCredit ? (
                            <ArrowDownCircle size={18} color={THEME.colors.dangerRed} />
                          ) : (
                            <ArrowUpCircle size={18} color={THEME.colors.successGreen} />
                          )}
                        </View>
                        <View style={styles.ledgerItemDetails}>
                          <Text style={styles.ledgerItemType}>
                            {e.type === 'sale_credit'
                              ? `Credit Sale (${e.reference_id})`
                              : e.type === 'payment_received'
                              ? 'Payment Received'
                              : 'Opening Balance'}
                          </Text>
                          <Text style={styles.ledgerItemDate}>
                            {formatDisplayDate(e.date)} • {e.notes || ''}
                          </Text>
                        </View>
                        <View style={styles.ledgerItemAmounts}>
                          <Text
                            style={[
                              styles.ledgerAmount,
                              isCredit ? styles.debtColor : styles.clearColor,
                            ]}
                          >
                            {isCredit ? '+' : '-'}{formatCurrency(e.amount)}
                          </Text>
                          <Text style={styles.ledgerBalAfter}>
                            Bal: {formatCurrency(e.balance_after)}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              )}

              {/* Action Buttons in Modal */}
              <View style={styles.modalBottomActions}>
                {selectedCustomer.current_balance > 0 && (
                  <TouchableOpacity
                    style={styles.receivePayModalBtn}
                    onPress={() => setIsPaymentModalOpen(true)}
                  >
                    <PlusCircle size={16} color={THEME.colors.white} />
                    <Text style={styles.receivePayModalBtnText}>Receive Payment</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.closeModalBtn}
                  onPress={() => setSelectedCustomer(null)}
                >
                  <Text style={styles.closeModalBtnText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Receive Payment Modal */}
      {selectedCustomer && isPaymentModalOpen && (
        <Modal visible={true} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Receive Customer Payment</Text>
                <TouchableOpacity onPress={() => setIsPaymentModalOpen(false)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.payTargetCard}>
                <Text style={styles.payTargetCust}>{selectedCustomer.name}</Text>
                <Text style={styles.payTargetDebt}>
                  Total Due: {formatCurrency(selectedCustomer.current_balance)}
                </Text>
              </View>

              <Text style={styles.inputLabel}>Payment Date:</Text>
              <TextInput style={styles.textInputDisabled} value={selectedDate} editable={false} />

              <Text style={styles.inputLabel}>Amount Received (وصول شدہ رقم Rs.):</Text>
              <TextInput
                style={styles.textInputHighlight}
                value={paymentAmount}
                onChangeText={setPaymentAmount}
                keyboardType="numeric"
                placeholder="Enter amount..."
                autoFocus
              />

              {/* Quick Amount Buttons */}
              <View style={styles.quickAmtRow}>
                <TouchableOpacity
                  style={styles.quickAmtBtn}
                  onPress={() => setPaymentAmount(String(selectedCustomer.current_balance))}
                >
                  <Text style={styles.quickAmtText}>Full Payment</Text>
                </TouchableOpacity>
                {selectedCustomer.current_balance >= 2000 && (
                  <TouchableOpacity
                    style={styles.quickAmtBtn}
                    onPress={() =>
                      setPaymentAmount(String(Math.round(selectedCustomer.current_balance / 2)))
                    }
                  >
                    <Text style={styles.quickAmtText}>Half (50%)</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={styles.inputLabel}>Payment Method:</Text>
              <View style={styles.methodRow}>
                {['Cash', 'Bank Transfer', 'EasyPaisa / JazzCash'].map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.methodBtn, paymentMethod === m && styles.methodBtnActive]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Text
                      style={[
                        styles.methodText,
                        paymentMethod === m && styles.methodTextActive,
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Notes / Reference (اختیاری):</Text>
              <TextInput
                style={styles.textInput}
                value={paymentNotes}
                onChangeText={setPaymentNotes}
                placeholder="e.g. Cleared part of last month dues"
              />

              <TouchableOpacity
                style={[styles.savePaymentBtn, isSubmittingPayment && styles.savePaymentBtnDisabled]}
                onPress={handleProcessPayment}
                disabled={isSubmittingPayment}
              >
                {isSubmittingPayment ? (
                  <ActivityIndicator color={THEME.colors.white} />
                ) : (
                  <Text style={styles.savePaymentBtnText}>SAVE PAYMENT & UPDATE KHATA</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.lightBg,
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 40,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    backgroundColor: THEME.colors.white,
    borderRadius: 10,
    padding: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '900',
    marginVertical: 2,
  },
  metricSub: {
    fontSize: 10,
    color: THEME.colors.mutedText,
  },
  card: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  cardSubtitle: {
    fontSize: 12,
    color: THEME.colors.primaryMaroon,
    fontWeight: 'bold',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F3F7',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    marginBottom: 12,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: THEME.colors.charcoal,
  },
  emptyText: {
    fontSize: 12,
    color: THEME.colors.mutedText,
    textAlign: 'center',
    marginVertical: 14,
  },
  custCard: {
    backgroundColor: '#FAFAFC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  custMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  custInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  custName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  vipBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  vipBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#B45309',
  },
  custPhone: {
    fontSize: 11,
    color: THEME.colors.mutedText,
    marginTop: 2,
  },
  balanceBox: {
    alignItems: 'flex-end',
  },
  balanceVal: {
    fontSize: 15,
    fontWeight: '900',
  },
  balanceStatus: {
    fontSize: 10,
    color: THEME.colors.mutedText,
  },
  debtColor: {
    color: THEME.colors.dangerRed,
  },
  clearColor: {
    color: THEME.colors.successGreen,
  },
  custActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  actionLedgerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2F6',
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  actionLedgerText: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  actionWaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  actionWaText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#065F46',
  },
  actionPayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primaryMaroon,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  actionPayText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.white,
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
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  modalPhone: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  modalCloseText: {
    fontSize: 18,
    color: THEME.colors.mutedText,
    padding: 4,
  },
  ledgerBalanceCard: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  ledgerBalLabel: {
    fontSize: 12,
    color: THEME.colors.mutedText,
  },
  ledgerBalVal: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 2,
  },
  statementTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    marginBottom: 6,
  },
  ledgerScroll: {
    maxHeight: 240,
    marginBottom: 12,
  },
  ledgerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  ledgerItemIcon: {
    width: 24,
    alignItems: 'center',
  },
  ledgerItemDetails: {
    flex: 1,
  },
  ledgerItemType: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.charcoal,
  },
  ledgerItemDate: {
    fontSize: 10,
    color: THEME.colors.mutedText,
  },
  ledgerItemAmounts: {
    alignItems: 'flex-end',
  },
  ledgerAmount: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  ledgerBalAfter: {
    fontSize: 10,
    color: THEME.colors.mutedText,
  },
  modalBottomActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  receivePayModalBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primaryMaroon,
    height: 40,
    borderRadius: 8,
    gap: 6,
  },
  receivePayModalBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  closeModalBtn: {
    backgroundColor: '#F1F3F7',
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeModalBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  payTargetCard: {
    backgroundColor: '#FEF2F2',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  payTargetCust: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  payTargetDebt: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.dangerRed,
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
    marginBottom: 4,
  },
  textInputDisabled: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    color: THEME.colors.mutedText,
    marginBottom: 8,
  },
  textInputHighlight: {
    backgroundColor: '#FFFDFD',
    borderWidth: 1.5,
    borderColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 42,
    fontSize: 16,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    marginBottom: 10,
  },
  quickAmtRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  quickAmtBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  quickAmtText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  methodRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  methodBtn: {
    flex: 1,
    backgroundColor: '#F1F3F7',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  methodBtnActive: {
    backgroundColor: THEME.colors.primaryMaroon,
  },
  methodText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  methodTextActive: {
    color: THEME.colors.white,
  },
  savePaymentBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  savePaymentBtnDisabled: {
    opacity: 0.5,
  },
  savePaymentBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
});
