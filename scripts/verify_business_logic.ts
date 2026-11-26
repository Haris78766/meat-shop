(global as any).__DEV__ = true;

import {
  calculateNetLandedCost,
  calculateCostPerLiveKg,
  calculateDressingPercentage,
  normalizePakistaniPhone,
  formatCurrency,
  formatUnit,
} from '../src/utils/formatters';
import { parsePurchaseVoiceInput, parseSaleVoiceInput } from '../src/services/voiceParser';
import {
  buildWhatsAppLink,
  createDailyRatesMessage,
  createCreditReminderMessage,
  createBillReceiptMessage,
  createDailyBusinessSummaryMessage,
} from '../src/services/whatsappService';
import { generateReceiptHtml } from '../src/services/receiptTemplate';
import { DEFAULT_SETTINGS, PRODUCT_CATALOG } from '../src/constants';
import { Customer, SaleRecord } from '../src/types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${message}`);
  }
}

async function runTests() {
  console.log('\n--- 1. TESTING LANDED COST & YIELD CALCULATIONS ---');
  // Purchase: cost 412000, transport 6000, labor 3000, admin 4500 -> 425500
  const landed = calculateNetLandedCost(412000, 6000, 3000, 4500);
  assert(landed === 425500, `Landed cost calculation: expected 425500, got ${landed}`);

  // Cost per live KG: 425500 / 318 kg = 1338.05
  const costPerKg = calculateCostPerLiveKg(landed, 318);
  assert(costPerKg === 1338.05, `Cost per live kg: expected 1338.05, got ${costPerKg}`);

  // Dressing percentage: 168 kg dressed / 280 kg live = 60.0%
  const dressingPct = calculateDressingPercentage(168, 280);
  assert(dressingPct === 60.0, `Dressing percentage: expected 60.0%, got ${dressingPct}%`);

  console.log('\n--- 2. TESTING PAKISTANI PHONE NORMALIZATION ---');
  assert(normalizePakistaniPhone('03001234567') === '923001234567', 'Normalize 0300...');
  assert(normalizePakistaniPhone('+923001234567') === '923001234567', 'Normalize +92300...');
  assert(normalizePakistaniPhone('0301-2223344') === '923012223344', 'Normalize with dashes');

  console.log('\n--- 3. TESTING VOICE / SPEECH-TO-TEXT PARSER FOR PURCHASES ---');
  const samplePurchaseVoice = 'goat 12 weight 318 cost 412000 transport 6000 labor 3000 admin 4500';
  const parsedPurchase = parsePurchaseVoiceInput(samplePurchaseVoice);
  assert(parsedPurchase.animalType === 'Goat', `Parsed animal: expected Goat, got ${parsedPurchase.animalType}`);
  assert(parsedPurchase.animalCount === 12, `Parsed count: expected 12, got ${parsedPurchase.animalCount}`);
  assert(parsedPurchase.liveWeightKg === 318, `Parsed weight: expected 318, got ${parsedPurchase.liveWeightKg}`);
  assert(parsedPurchase.purchaseCost === 412000, `Parsed cost: expected 412000, got ${parsedPurchase.purchaseCost}`);
  assert(parsedPurchase.transportCost === 6000, `Parsed transport: expected 6000, got ${parsedPurchase.transportCost}`);
  assert(parsedPurchase.laborCost === 3000, `Parsed labor: expected 3000, got ${parsedPurchase.laborCost}`);
  assert(parsedPurchase.adminCost === 4500, `Parsed admin: expected 4500, got ${parsedPurchase.adminCost}`);

  console.log('\n--- 4. TESTING VOICE / SPEECH-TO-TEXT PARSER FOR SALES (POS) ---');
  const sampleSale1 = 'Meat 2.5 kg leg cash';
  const parsedSale1 = parseSaleVoiceInput(sampleSale1);
  assert(parsedSale1.productQuery === 'dressed_meat', `Parsed sale product: expected dressed_meat, got ${parsedSale1.productQuery}`);
  assert(parsedSale1.quantity === 2.5, `Parsed quantity: expected 2.5, got ${parsedSale1.quantity}`);
  assert(parsedSale1.paymentMethod === 'cash', `Parsed pay method: expected cash, got ${parsedSale1.paymentMethod}`);

  const sampleSale2 = 'Liver half kg credit Ahmed Khan';
  const parsedSale2 = parseSaleVoiceInput(sampleSale2);
  assert(parsedSale2.productQuery === 'liver', `Parsed sale product: expected liver, got ${parsedSale2.productQuery}`);
  assert(parsedSale2.quantity === 0.5, `Parsed quantity: expected 0.5, got ${parsedSale2.quantity}`);
  assert(parsedSale2.paymentMethod === 'credit', `Parsed pay method: expected credit, got ${parsedSale2.paymentMethod}`);
  assert(parsedSale2.customerName?.includes('Ahmed'), `Parsed customer: expected Ahmed, got ${parsedSale2.customerName}`);

  console.log('\n--- 5. TESTING WHATSAPP DEEP LINK GENERATION & TEMPLATES ---');
  const sampleCust: Customer = {
    id: 1,
    name: 'Ahmed Khan',
    mobile: '03001234567',
    membership_status: true,
    discount_percent: 5,
    opening_balance: 0,
    current_balance: 6000,
    created_at: '2026-11-24',
  };
  const reminderMsg = createCreditReminderMessage(sampleCust, DEFAULT_SETTINGS);
  assert(reminderMsg.includes('Rs. 6,000'), 'Credit reminder includes formatted outstanding balance');
  assert(reminderMsg.includes('Ahmed Khan'), 'Credit reminder includes customer name');

  const waLink = buildWhatsAppLink(sampleCust.mobile, reminderMsg);
  assert(waLink.startsWith('https://wa.me/923001234567?text='), `WhatsApp link valid: ${waLink.substring(0, 45)}...`);

  console.log('\n--- 6. TESTING RECEIPT HTML & FINANCIAL AUDIT ---');
  const sampleSale: SaleRecord = {
    id: 10,
    bill_no: 'BILL-20261124-001',
    date: '2026-11-24',
    customer_id: 2,
    customer_name: 'Malik Bashir',
    customer_mobile: '03012223344',
    subtotal: 5000,
    discount_percent: 5,
    discount_amount: 250,
    net_total: 4750,
    cash_received: 3000,
    credit_amount: 1750,
    payment_method: 'split',
    token_no: 105,
    items: [
      { product_id: 'dressed_meat', product_name: 'Dressed Meat', quantity: 2, unit: 'kg', unit_price: 2200, subtotal: 4400 },
      { product_id: 'tripe', product_name: 'Tripe / Ojhri', quantity: 1, unit: 'nos', unit_price: 600, subtotal: 600 },
    ],
  };

  const receiptHtml = generateReceiptHtml(sampleSale, DEFAULT_SETTINGS, 10000);
  assert(receiptHtml.includes('GULZAR MUTTON SHOP'), 'Receipt includes Brand title');
  assert(receiptHtml.includes('BILL-20261124-001'), 'Receipt includes Bill number');
  assert(receiptHtml.includes('Rs. 4,750'), 'Receipt includes correct Net Total');
  assert(receiptHtml.includes('Rs. 1,750'), 'Receipt includes correct Credit added');
  assert(receiptHtml.includes('Rs. 11,750'), 'Receipt includes correct cumulative outstanding balance');

  console.log('\n--- 7. TESTING PRODUCT CATALOG INTEGRITY ---');
  assert(PRODUCT_CATALOG.length === 14, `Product catalog has exactly 14 products (found ${PRODUCT_CATALOG.length})`);
  const weightProds = PRODUCT_CATALOG.filter(p => p.pricing_type === 'weight');
  const countProds = PRODUCT_CATALOG.filter(p => p.pricing_type === 'count');
  assert(weightProds.length === 5, `5 weight products (Dressed meat, mince, charge, liver, fat): found ${weightProds.length}`);
  assert(countProds.length === 9, `9 count products (lungs, kidneys, heart, tripe, testicles, brain, head, trotters, skin): found ${countProds.length}`);

  console.log('\n🎉 ALL BUSINESS LOGIC AND FINANCIAL TESTS PASSED PERFECTLY!\n');
}

runTests();
