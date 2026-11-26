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
} from 'react-native';
import { THEME, EXPENSE_CATEGORIES } from '../constants';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import {
  StaffMember,
  AttendanceRecord,
  AttendanceStatus,
  ExpenseRecord,
  ExpenseCategory,
} from '../types';
import {
  getAllStaff,
  createStaffMember,
  recordAttendance,
  getAttendanceForDate,
  getMonthlyAttendanceSummary,
} from '../db/repositories/staffRepo';
import {
  getAllExpenses,
  addExpense,
  deleteExpense,
  getExpensesSummary,
} from '../db/repositories/expenseRepo';
import { formatCurrency, formatDisplayDate } from '../utils/formatters';
import {
  Users,
  CalendarCheck,
  Receipt,
  PlusCircle,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  UserPlus,
} from 'lucide-react-native';

export const StaffScreen: React.FC = () => {
  const { role } = useAuthStore();
  const { selectedDate, refreshKey, triggerRefresh } = useAppStore();

  const [activeTab, setActiveTab] = useState<'attendance' | 'expenses'>('attendance');
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<Record<number, AttendanceStatus>>({});
  const [monthlySummary, setMonthlySummary] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [expensesSummary, setExpensesSummary] = useState<{ total: number; byCategory: any[] }>({
    total: 0,
    byCategory: [],
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Add Staff Modal
  const [isStaffModalOpen, setIsStaffModalOpen] = useState<boolean>(false);
  const [newStaffName, setNewStaffName] = useState<string>('');
  const [newStaffPhone, setNewStaffPhone] = useState<string>('');
  const [newStaffRole, setNewStaffRole] = useState<string>('Butcher');
  const [newStaffSalary, setNewStaffSalary] = useState<string>('30000');

  // Add Expense Form
  const [expenseCategory, setExpenseCategory] = useState<ExpenseCategory>('Miscellaneous');
  const [expenseDesc, setExpenseDesc] = useState<string>('');
  const [expenseAmount, setExpenseAmount] = useState<string>('');
  const [expenseNotes, setExpenseNotes] = useState<string>('');
  const [isSubmittingExpense, setIsSubmittingExpense] = useState<boolean>(false);

  const isAdmin = role === 'admin';

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [staff, attList, sumList, expList, expSum] = await Promise.all([
        getAllStaff(),
        getAttendanceForDate(selectedDate),
        getMonthlyAttendanceSummary(selectedDate.substring(0, 7)),
        getAllExpenses(30),
        getExpensesSummary(selectedDate.substring(0, 7) + '-01', selectedDate),
      ]);

      setStaffList(staff);

      const attMap: Record<number, AttendanceStatus> = {};
      attList.forEach((a) => {
        attMap[a.staff_id] = a.status;
      });
      setAttendanceRecords(attMap);

      setMonthlySummary(sumList);
      setExpenses(expList);
      setExpensesSummary(expSum);
    } catch (err: any) {
      Alert.alert('Load Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDate, refreshKey]);

  // Handle Mark Attendance
  const handleMarkAttendance = async (staffId: number, status: AttendanceStatus) => {
    try {
      await recordAttendance({
        staff_id: staffId,
        date: selectedDate,
        status,
        notes: `Duty status ${status}`,
      });
      setAttendanceRecords((prev) => ({
        ...prev,
        [staffId]: status,
      }));
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Attendance Error', err.message);
    }
  };

  // Add new employee
  const handleAddStaff = async () => {
    if (!newStaffName.trim()) {
      Alert.alert('Validation Error', 'Staff name is required.');
      return;
    }
    try {
      await createStaffMember({
        name: newStaffName.trim(),
        phone: newStaffPhone.trim() || '0300-0000000',
        role_title: newStaffRole.trim(),
        monthly_salary: parseFloat(newStaffSalary) || 0,
      });

      setIsStaffModalOpen(false);
      setNewStaffName('');
      setNewStaffPhone('');
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  // Add Shop Expense
  const handleAddExpense = async () => {
    if (!isAdmin) {
      Alert.alert('Permission Denied', 'Only Administrator can record shop expenses.');
      return;
    }
    const amt = parseFloat(expenseAmount) || 0;
    if (amt <= 0) {
      Alert.alert('Validation Error', 'Expense amount must be greater than Rs. 0.');
      return;
    }
    if (!expenseDesc.trim()) {
      Alert.alert('Validation Error', 'Expense description is required.');
      return;
    }

    try {
      setIsSubmittingExpense(true);
      await addExpense({
        date: selectedDate,
        category: expenseCategory,
        description: expenseDesc,
        amount: amt,
        notes: expenseNotes,
      });

      setExpenseDesc('');
      setExpenseAmount('');
      setExpenseNotes('');
      Alert.alert('Success', 'Shop expense saved successfully!');
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Expense Error', err.message);
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  // Delete Expense
  const handleDeleteExpense = (expense: ExpenseRecord) => {
    if (!isAdmin) {
      Alert.alert('Permission Denied', 'Only Administrator can delete expenses.');
      return;
    }
    Alert.alert(
      'Delete Expense',
      `Are you sure you want to delete ${expense.description} (${formatCurrency(expense.amount)})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteExpense(expense.id);
              triggerRefresh();
            } catch (err: any) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Module Navigation Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'attendance' && styles.tabBtnActive]}
          onPress={() => setActiveTab('attendance')}
        >
          <CalendarCheck
            size={16}
            color={activeTab === 'attendance' ? THEME.colors.white : THEME.colors.charcoal}
          />
          <Text
            style={[styles.tabBtnText, activeTab === 'attendance' && styles.tabBtnTextActive]}
          >
            Attendance Register (حاضری رجسٹر)
          </Text>
        </TouchableOpacity>

        {isAdmin && (
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'expenses' && styles.tabBtnActive]}
            onPress={() => setActiveTab('expenses')}
          >
            <Receipt
              size={16}
              color={activeTab === 'expenses' ? THEME.colors.white : THEME.colors.charcoal}
            />
            <Text
              style={[styles.tabBtnText, activeTab === 'expenses' && styles.tabBtnTextActive]}
            >
              Shop Expenses (اخراجات)
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <ActivityIndicator color={THEME.colors.primaryMaroon} style={{ marginVertical: 30 }} />
      ) : activeTab === 'attendance' ? (
        /* Attendance View */
        <>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Daily Attendance Register</Text>
                <Text style={styles.cardSubtitle}>حاضری برائے {formatDisplayDate(selectedDate)}</Text>
              </View>
              {isAdmin && (
                <TouchableOpacity
                  style={styles.addStaffHeaderBtn}
                  onPress={() => setIsStaffModalOpen(true)}
                >
                  <UserPlus size={14} color={THEME.colors.white} />
                  <Text style={styles.addStaffHeaderText}>Add Staff</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Attendance Staff List */}
            {staffList.map((staff) => {
              const currentStatus = attendanceRecords[staff.id];
              return (
                <View key={staff.id} style={styles.staffRow}>
                  <View style={styles.staffInfo}>
                    <Text style={styles.staffName}>{staff.name}</Text>
                    <Text style={styles.staffRole}>{staff.role_title} • {staff.phone}</Text>
                  </View>

                  {/* One-tap P / A / H buttons */}
                  <View style={styles.statusButtons}>
                    <TouchableOpacity
                      style={[
                        styles.statusBtn,
                        styles.presentBtn,
                        currentStatus === 'P' && styles.presentBtnActive,
                      ]}
                      onPress={() => handleMarkAttendance(staff.id, 'P')}
                    >
                      <Text
                        style={[
                          styles.statusBtnText,
                          currentStatus === 'P' && styles.statusBtnTextActive,
                        ]}
                      >
                        P
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.statusBtn,
                        styles.absentBtn,
                        currentStatus === 'A' && styles.absentBtnActive,
                      ]}
                      onPress={() => handleMarkAttendance(staff.id, 'A')}
                    >
                      <Text
                        style={[
                          styles.statusBtnText,
                          currentStatus === 'A' && styles.statusBtnTextActive,
                        ]}
                      >
                        A
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.statusBtn,
                        styles.halfBtn,
                        currentStatus === 'H' && styles.halfBtnActive,
                      ]}
                      onPress={() => handleMarkAttendance(staff.id, 'H')}
                    >
                      <Text
                        style={[
                          styles.statusBtnText,
                          currentStatus === 'H' && styles.statusBtnTextActive,
                        ]}
                      >
                        H
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Monthly Working Day Summary */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Monthly Working Summary ({selectedDate.substring(0, 7)})</Text>
            <View style={styles.summaryTable}>
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.tableHead, { flex: 2 }]}>Employee</Text>
                <Text style={styles.tableHead}>P (حاضر)</Text>
                <Text style={styles.tableHead}>A (غیر حاضر)</Text>
                <Text style={styles.tableHead}>H (آدھا)</Text>
              </View>

              {monthlySummary.map((s) => (
                <View key={s.staff_id} style={styles.tableDataRow}>
                  <Text style={[styles.tableCellName, { flex: 2 }]}>{s.staff_name}</Text>
                  <Text style={[styles.tableCell, { color: THEME.colors.successGreen }]}>
                    {s.present_count || 0}
                  </Text>
                  <Text style={[styles.tableCell, { color: THEME.colors.dangerRed }]}>
                    {s.absent_count || 0}
                  </Text>
                  <Text style={[styles.tableCell, { color: THEME.colors.warningAmber }]}>
                    {s.half_day_count || 0}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </>
      ) : (
        /* Expenses View (Admin Only) */
        <>
          {/* Add Expense Form */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Record Shop Expense</Text>
                <Text style={styles.cardSubtitle}>دکان کا خرچہ درج کریں</Text>
              </View>
              <Receipt size={20} color={THEME.colors.primaryMaroon} />
            </View>

            <Text style={styles.inputLabel}>Category (کیٹیگری):</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
              {EXPENSE_CATEGORIES.map((cat) => {
                const isSelected = expenseCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catPill, isSelected && styles.catPillActive]}
                    onPress={() => setExpenseCategory(cat)}
                  >
                    <Text style={[styles.catPillText, isSelected && styles.catPillTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.inputLabel}>Description / Item (تفصیل):</Text>
            <TextInput
              style={styles.textInput}
              value={expenseDesc}
              onChangeText={setExpenseDesc}
              placeholder="e.g. Ice purchase for cold room"
            />

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Amount (رقم Rs.):</Text>
                <TextInput
                  style={styles.textInput}
                  value={expenseAmount}
                  onChangeText={setExpenseAmount}
                  keyboardType="numeric"
                  placeholder="0"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Date:</Text>
                <TextInput style={styles.textInputDisabled} value={selectedDate} editable={false} />
              </View>
            </View>

            <Text style={styles.inputLabel}>Notes (اختیاری):</Text>
            <TextInput
              style={styles.textInput}
              value={expenseNotes}
              onChangeText={setExpenseNotes}
              placeholder="Paid via cash drawer"
            />

            <TouchableOpacity
              style={[styles.saveExpenseBtn, isSubmittingExpense && styles.saveBtnDisabled]}
              onPress={handleAddExpense}
              disabled={isSubmittingExpense}
            >
              {isSubmittingExpense ? (
                <ActivityIndicator color={THEME.colors.white} />
              ) : (
                <Text style={styles.saveExpenseBtnText}>SAVE EXPENSE</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Expense Breakdown & History */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Month-to-Date Expense Breakdown</Text>
            <View style={styles.catBreakdownBox}>
              <Text style={styles.totalExpText}>
                Total Expenses: {formatCurrency(expensesSummary.total)}
              </Text>
              {expensesSummary.byCategory.map((c) => (
                <View key={c.category} style={styles.catSumRow}>
                  <Text style={styles.catSumName}>{c.category}:</Text>
                  <Text style={styles.catSumVal}>{formatCurrency(c.total)}</Text>
                </View>
              ))}
            </View>

            <Text style={[styles.cardTitle, { marginTop: 14 }]}>Expense History</Text>
            {expenses.length === 0 ? (
              <Text style={styles.emptyText}>No expenses recorded yet.</Text>
            ) : (
              expenses.map((e) => (
                <View key={e.id} style={styles.expenseItem}>
                  <View style={styles.expenseLeft}>
                    <Text style={styles.expCategory}>{e.category}</Text>
                    <Text style={styles.expDesc}>{e.description}</Text>
                    <Text style={styles.expDate}>{formatDisplayDate(e.date)}</Text>
                  </View>
                  <View style={styles.expenseRight}>
                    <Text style={styles.expAmount}>{formatCurrency(e.amount)}</Text>
                    <TouchableOpacity
                      style={styles.expDeleteBtn}
                      onPress={() => handleDeleteExpense(e)}
                    >
                      <Trash2 size={14} color={THEME.colors.dangerRed} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      )}

      {/* Add Staff Modal */}
      <Modal visible={isStaffModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New Staff Member</Text>
              <TouchableOpacity onPress={() => setIsStaffModalOpen(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Staff Name (نام):</Text>
            <TextInput
              style={styles.textInput}
              value={newStaffName}
              onChangeText={setNewStaffName}
              placeholder="e.g. Asif Ali"
            />

            <Text style={styles.inputLabel}>Phone (فون نمبر):</Text>
            <TextInput
              style={styles.textInput}
              value={newStaffPhone}
              onChangeText={setNewStaffPhone}
              keyboardType="phone-pad"
              placeholder="03001234567"
            />

            <Text style={styles.inputLabel}>Role Title (عہدہ):</Text>
            <TextInput
              style={styles.textInput}
              value={newStaffRole}
              onChangeText={setNewStaffRole}
              placeholder="e.g. Butcher / Cutter / Helper"
            />

            <Text style={styles.inputLabel}>Monthly Salary (ماہانہ تنخواہ Rs.):</Text>
            <TextInput
              style={styles.textInput}
              value={newStaffSalary}
              onChangeText={setNewStaffSalary}
              keyboardType="numeric"
            />

            <TouchableOpacity style={styles.saveStaffBtn} onPress={handleAddStaff}>
              <Text style={styles.saveStaffBtnText}>ADD TO STAFF REGISTER</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  tabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.white,
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: THEME.colors.primaryMaroon,
  },
  tabBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  tabBtnTextActive: {
    color: THEME.colors.white,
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
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  cardSubtitle: {
    fontSize: 11,
    color: THEME.colors.primaryMaroon,
    fontWeight: 'bold',
  },
  addStaffHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.primaryMaroon,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  addStaffHeaderText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  staffRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  staffInfo: {
    flex: 1,
  },
  staffName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  staffRole: {
    fontSize: 11,
    color: THEME.colors.mutedText,
    marginTop: 2,
  },
  statusButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  statusBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  presentBtn: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  presentBtnActive: {
    backgroundColor: THEME.colors.successGreen,
    borderColor: THEME.colors.successGreen,
  },
  absentBtn: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  absentBtnActive: {
    backgroundColor: THEME.colors.dangerRed,
    borderColor: THEME.colors.dangerRed,
  },
  halfBtn: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  halfBtnActive: {
    backgroundColor: THEME.colors.warningAmber,
    borderColor: THEME.colors.warningAmber,
  },
  statusBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  statusBtnTextActive: {
    color: THEME.colors.white,
  },
  summaryTable: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    borderRadius: 8,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F7',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableHead: {
    flex: 1,
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    textAlign: 'center',
  },
  tableDataRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: '#EDF2F7',
  },
  tableCellName: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  tableCell: {
    flex: 1,
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
    marginBottom: 4,
  },
  catScroll: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  catPill: {
    backgroundColor: '#F1F3F7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginRight: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  catPillActive: {
    backgroundColor: THEME.colors.primaryMaroon,
  },
  catPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  catPillTextActive: {
    color: THEME.colors.white,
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
  textInputDisabled: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    color: THEME.colors.mutedText,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  halfCol: {
    flex: 1,
  },
  saveExpenseBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveExpenseBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  catBreakdownBox: {
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    marginVertical: 8,
    gap: 4,
  },
  totalExpText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
    marginBottom: 4,
  },
  catSumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  catSumName: {
    fontSize: 11,
    color: THEME.colors.charcoal,
  },
  catSumVal: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  expenseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  expenseLeft: {
    flex: 1,
  },
  expCategory: {
    fontSize: 10,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
    textTransform: 'uppercase',
  },
  expDesc: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  expDate: {
    fontSize: 10,
    color: THEME.colors.mutedText,
  },
  expenseRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  expAmount: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  expDeleteBtn: {
    padding: 4,
  },
  emptyText: {
    fontSize: 12,
    color: THEME.colors.mutedText,
    textAlign: 'center',
    marginVertical: 14,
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
    maxWidth: 400,
    backgroundColor: THEME.colors.white,
    borderRadius: 14,
    padding: 16,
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
  saveStaffBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  saveStaffBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
});
