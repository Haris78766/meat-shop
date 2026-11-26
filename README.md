# GULZAR MUTTON SHOP (گلزار مٹن شاپ)
### Smart Meat Shop Management System — Professional Android Mobile Application

![Gulzar Mutton Shop](assets/icon.png)

A production-grade, offline-first mobile business management application designed for traditional meat retail, animal purchasing, slaughter yield management, and customer khata operations.

---

## 1. System Overview & Technology Stack

The application digitizes daily meat shop workflows into an integrated, offline-reliable ERP.

- **Framework**: React Native 0.88 with Expo SDK 58 (TypeScript)
- **Database**: SQLite via `expo-sqlite` (WAL journal mode with strict foreign key constraints)
- **State Management**: Zustand (Session, active rates, shopping cart, reactive updates)
- **Design System**: Official Gulzar Mutton Shop branding:
  - Deep Maroon: `#6E1B24` (Headers, brand accents, primary buttons)
  - Charcoal: `#1A202C` (Typography, high-contrast cards)
  - Pure White: `#FFFFFF` (Containers & lists)
  - Light Slate: `#F7F8FA` (Background canvas)
  - Alert Colors: `#15803D` (Success), `#B45309` (Warning), `#B91C1C` (Debt/Overdue)
- **Icons**: Lucide React Native (`lucide-react-native`)
- **Receipts & Documents**: Expo Print & Expo Sharing (Thermal receipt generation & PDF analytics export)
- **Customer Outreach**: Official WhatsApp Deep Linking (`https://wa.me/92XXXXXXXXXX`) with Pakistani E.164 phone number normalization
- **Voice/Audio Entry**: Natural Language Voice Parser with manual text fallback

---

## 2. Authentication & Role-Based Access Control (RBAC)

The application implements salted cryptographic PIN verification using SHA-256.

### Demo Credentials

| Role | Default PIN | Permissions & Scope |
| :--- | :--- | :--- |
| **Administrator / Owner** | `1234` | Full access to all 8 modules, animal landed costs, P&L reports, rates editing, expenses, staff salary configuration, settings, demo data reset, and database backup/restore. |
| **Shop Staff** | `5678` | Counter sales POS, staff attendance, customer debt lookup, slaughter production, and daily rates lookup. Sensitive purchase costs, landed margins, and P&L are strictly restricted both in navigation and query layers. |

*To change PINs: Log in as Administrator → Tap the Settings gear icon in the top header → Enter current and new PIN.*

---

## 3. The Eight Operational Modules

The navigation strictly follows the business operational sequence:

```
[ GULZAR MUTTON SHOP (گلزار مٹن شاپ) ]
  1. Home (ہوم)
  2. Staff (عملہ)
  3. Rates (ریٹ)
  4. Buy (خریداری)  [Admin Only]
  5. Slaughter (ذبح)
  6. Sell (فروخت)   [POS]
  7. Credits (ادھار کھاتہ)
  8. Reports (رپورٹس)
```

### Module 1: Home Dashboard (ہوم)
- 2-Column KPI Cards:
  - **Purchased Animals** (Admin only shows landed costs; Staff view masks sensitive purchase figures)
  - **Meat Sales** (KG sold & sales revenue)
  - **Other Product Sales** (Mince revenue & by-product sales)
  - **Customer Credit** (Cumulative debt, today's credit, today's recovery)
- Daily sales performance bar (Cash vs. Credit breakdown)
- Low-stock inventory warnings
- Recent transactions list
- Quick action shortcuts (including Mince Conversion workflow)
- Protected Admin-only demo data reset

### Module 2: Staff Management (عملہ)
- **Attendance Register**:
  - Preloaded staff: Imran (Head Butcher), Kamran (Butcher Assistant), Naveed (Sales), Sajid (Helper)
  - One-tap status recording: Present (P), Absent (A), Half Day (H)
  - Monthly working day calculation table
  - Add new employee option
  - Duplicate attendance prevention for the same staff member and date
- **Expense Management (Admin Only)**:
  - 7 standard categories: Staff Salaries, Shop Rent, Electricity Bills, Tool Maintenance, Transport, Feed, Miscellaneous
  - Daily & monthly expense breakdown
  - Audited deletion with confirmation

### Module 3: Daily Product Rates (ریٹ)
- Full rate catalog for:
  - **Weight-based (Rs./kg)**: Dressed Meat, Mince, Mincing Charge, Liver, Fat
  - **Count-based**: Lungs (Nos), Kidneys (Nos), Heart (Nos), Tripe (Nos), Testicles (Set), Brain (Each), Head (Each), Trotters (Set), Skin (Each)
- Copy yesterday's rates with one tap
- Immutable historical billing (modifying today's rates never alters previous bills)
- One-tap WhatsApp rate broadcast template

### Module 4: Animal Purchasing (خریداری) — Admin Only
- Voice-based input parser: e.g. `"goat 12 weight 318 cost 412000 transport 6000 labor 3000 admin 4500"`
- Batch ID generation: `G-0001`, `G-0002`...
- Animal types: Goat (بکرا), Sheep (بھیڑ), Lamb (میمنہ)
- Real-time calculations:
  $$\text{Net Landed Cost} = \text{Purchase Cost} + \text{Transport} + \text{Labor} + \text{Admin Overhead}$$
  $$\text{Cost Per Live KG} = \frac{\text{Net Landed Cost}}{\text{Total Live Weight}}$$
- Searchable purchase batches history with live animal availability counter

### Module 5: Slaughter & Meat Yield (ذبح)
- Linked to active purchase batches (validates that slaughtered heads do not exceed available animals)
- Independent measurement units:
  - Weight-based in KG (Live weight, Dressed meat, Liver, Fat)
  - Count-based in Nos / Sets / Each (Skin, Lungs, Kidneys, Heart, Tripe, Testicles, Brain, Head, Trotters)
- Real-time Dressing Percentage:
  $$\text{Dressing \%} = \left(\frac{\text{Dressed Meat (KG)}}{\text{Live Weight (KG)}}\right) \times 100$$
- Transactional inventory engine: automatically increases stock and logs movements

### Module 6: Point of Sale & Billing (فروخت)
- Voice POS input: e.g. `"Meat 2.5 kg leg cash"` or `"Liver half kg credit Ahmed Khan"`
- Quick product buttons with live inventory stock indicator
- Customer search by name or mobile number
- **Defaulter Warning**: Displays high-contrast warning when a customer with unpaid dues exceeds threshold (e.g. Malik Bashir owes Rs. 12,500). Cash sales are seamlessly allowed.
- Membership discount % applied automatically to Net Bill
- Payment allocation: Cash, Credit, or Split Cash + Credit
- Immediate Thermal / A4 receipt generation, PDF export, and WhatsApp receipt messaging

### Module 7: Customer Credit & Khata (ادھار کھاتہ)
- Summary KPIs: Total outstanding shop debt, credit extended today, recovered collections
- Individual customer ledger statements (running balance, credit sales, payment history)
- Receive Payment action (supports partial payments with balance validation)
- WhatsApp debt reminder generator:
  `"Dear Ahmed Khan, your outstanding balance at Gulzar Mutton Shop is Rs. 6,000. Kindly clear your dues at your earliest convenience. Thank you."`

### Module 8: Reports & Financial Analytics (رپورٹس)
- Period filters: Daily, Weekly, Fortnightly (15 Days), Monthly, Custom Date Range
- Sales & revenue breakdown (Meat, Mince, By-products, Discounts, Cash vs. Credit)
- Inventory reconciliation (Produced, Sold, Leftover stock)
- Customer khata flow (Opening debt, New credit, Recovered payments, Closing balance)
- Animal purchases analysis (Admin only)
- Profit & Loss statement (Admin only) with Cost of Goods Sold (COGS) based on actual landed costs and inventory retention

---

## 4. Installation & Development Setup

### Prerequisites
- Node.js (v18 or higher recommended)
- npm or yarn
- Expo CLI (`npx expo`)
- Android Studio / Android SDK (for local Android emulation/builds)

### Setup Instructions

1. Clone or navigate to the project directory:
   ```bash
   cd "C:\Users\Hairy Butt\Desktop\Meat Shop"
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the Expo development server:
   ```bash
   npm start
   ```

4. Run on an Android emulator or connected device:
   ```bash
   npm run android
   ```

5. Run automated business logic verification tests:
   ```bash
   npm test
   # or
   npx tsx scripts/verify_business_logic.ts
   ```

---

## 5. Android APK & Production AAB Build Instructions

The project is preconfigured with `eas.json` for both development preview and Google Play Store production builds.

### A. Building a Standalone Android APK (for Direct Device Installation)

Using Expo Application Services (EAS):

1. Install EAS CLI globally:
   ```bash
   npm install -g eas-cli
   ```

2. Log in to your Expo account:
   ```bash
   eas login
   ```

3. Build the standalone APK:
   ```bash
   eas build -p android --profile preview
   ```
   *EAS will compile the native Android APK and provide a direct download link and QR code to install on any Android phone without Android Studio.*

### B. Building a Production Android AAB (for Google Play Store)

1. Run the production build command:
   ```bash
   eas build -p android --profile production
   ```
   *This compiles an optimized `.aab` (Android App Bundle) with ProGuard optimization, ready for upload to the Google Play Developer Console.*

### C. Local Native Android Build (via Android Studio)

If you prefer building locally with Android Studio:

1. Prebuild the native Android project:
   ```bash
   npx expo prebuild --platform android
   ```

2. Open the generated `android` folder in Android Studio:
   - File → Open → Select `android` folder.
   - Wait for Gradle sync to complete.

3. Generate Signed APK / Bundle:
   - In Android Studio menu: **Build → Generate Signed Bundle / APK...**
   - Select **Android App Bundle** or **APK**.
   - Create or select your keystore file.
   - Choose `release` build variant and click **Finish**.
   - Output files will be generated in `android/app/build/outputs/apk/release/` or `android/app/build/outputs/bundle/release/`.

---

## 6. Backup and Restore Procedures

- **Export Backup**:
  1. Log in as Administrator (`1234`).
  2. Tap the Settings icon in the top header.
  3. Under **Database Backup & Restore**, tap **EXPORT & SHARE BACKUP**.
  4. Share or save the generated `.json` backup file via WhatsApp, Email, or Google Drive.
- **Restore Backup**:
  1. Open the backup `.json` file and copy its content.
  2. In the Settings modal, paste the JSON into the **Restore From Backup JSON** field.
  3. Tap **RESTORE DATABASE** and confirm.
  4. All tables, inventory, sales, customer ledgers, and rates are safely restored within an atomic database transaction.

---

## 7. License & Business Ownership

Designed and developed specifically for **GULZAR MUTTON SHOP (گلزار مٹن شاپ)**.
All rights reserved.
