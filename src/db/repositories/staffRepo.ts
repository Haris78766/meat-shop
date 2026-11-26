import { getDb } from '../database';
import { StaffMember, AttendanceRecord, AttendanceStatus } from '../../types';

export async function getAllStaff(): Promise<StaffMember[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    name: string;
    phone: string;
    role_title: string;
    monthly_salary: number;
    active_status: number;
    created_at: string;
  }>('SELECT * FROM staff ORDER BY id ASC');

  return rows.map((r) => ({
    ...r,
    active_status: Boolean(r.active_status),
  }));
}

export async function createStaffMember(params: {
  name: string;
  phone: string;
  role_title: string;
  monthly_salary: number;
}): Promise<StaffMember> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const res = await db.runAsync(
    `INSERT INTO staff (name, phone, role_title, monthly_salary, active_status, created_at) 
     VALUES (?, ?, ?, ?, 1, ?)`,
    [params.name, params.phone, params.role_title, params.monthly_salary, nowIso]
  );

  return {
    id: res.lastInsertRowId,
    name: params.name,
    phone: params.phone,
    role_title: params.role_title,
    monthly_salary: params.monthly_salary,
    active_status: true,
    created_at: nowIso,
  };
}

export async function recordAttendance(params: {
  staff_id: number;
  date: string;
  status: AttendanceStatus;
  notes?: string;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO attendance (staff_id, date, status, notes) 
     VALUES (?, ?, ?, ?)`,
    [params.staff_id, params.date, params.status, params.notes || '']
  );
}

export async function getAttendanceForDate(dateStr: string): Promise<AttendanceRecord[]> {
  const db = await getDb();
  return await db.getAllAsync<AttendanceRecord>(
    `SELECT a.*, s.name as staff_name 
     FROM attendance a 
     JOIN staff s ON a.staff_id = s.id 
     WHERE a.date = ? 
     ORDER BY s.id ASC`,
    [dateStr]
  );
}

export async function getMonthlyAttendanceSummary(yearMonth: string): Promise<{
  staff_id: number;
  staff_name: string;
  present_count: number;
  absent_count: number;
  half_day_count: number;
}[]> {
  const db = await getDb();
  const likePattern = `${yearMonth}%`;
  return await db.getAllAsync(
    `SELECT 
       s.id as staff_id, 
       s.name as staff_name,
       SUM(CASE WHEN a.status = 'P' THEN 1 ELSE 0 END) as present_count,
       SUM(CASE WHEN a.status = 'A' THEN 1 ELSE 0 END) as absent_count,
       SUM(CASE WHEN a.status = 'H' THEN 1 ELSE 0 END) as half_day_count
     FROM staff s
     LEFT JOIN attendance a ON s.id = a.staff_id AND a.date LIKE ?
     WHERE s.active_status = 1
     GROUP BY s.id, s.name
     ORDER BY s.id ASC`,
    [likePattern]
  );
}
