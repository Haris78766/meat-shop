import { AnimalType, PaymentMethod } from '../types';

export interface ParsedPurchaseVoice {
  animalType?: AnimalType;
  animalCount?: number;
  liveWeightKg?: number;
  purchaseCost?: number;
  transportCost?: number;
  laborCost?: number;
  adminCost?: number;
  rawText: string;
}

export interface ParsedSaleVoice {
  productQuery?: string;
  quantity?: number;
  unit?: string;
  paymentMethod?: PaymentMethod;
  customerName?: string;
  notes?: string;
  rawText: string;
}

/**
 * Parses animal purchase natural speech / text input
 * e.g. "goat 12 weight 318 cost 412000 transport 6000 labor 3000 admin 4500"
 * or "bakra 10 wazan 250 khareed 300000 karaya 5000 mazdoori 2000"
 */
export function parsePurchaseVoiceInput(text: string): ParsedPurchaseVoice {
  const result: ParsedPurchaseVoice = { rawText: text };
  if (!text) return result;

  const lower = text.toLowerCase().trim();

  // Animal type detection
  if (/goat|bakra|bakray|بکرا/i.test(lower)) {
    result.animalType = 'Goat';
  } else if (/sheep|bher|bhed|بھیڑ/i.test(lower)) {
    result.animalType = 'Sheep';
  } else if (/lamb|memna|lella|میمنہ/i.test(lower)) {
    result.animalType = 'Lamb';
  }

  // Animal count: e.g. "goat 12", "12 animals", "12 bakray"
  const countMatch = lower.match(/(?:goat|sheep|lamb|bakra|bher|memna)\s+(\d+)/i) ||
                     lower.match(/(\d+)\s*(?:animals|heads|janwar|adan|nos)/i) ||
                     lower.match(/(?:count|tadaad|qty|quantity)\s*[:=]?\s*(\d+)/i);
  if (countMatch) {
    result.animalCount = parseInt(countMatch[1], 10);
  }

  // Weight detection: "weight 318", "wazan 318", "318 kg"
  const weightMatch = lower.match(/(?:weight|wazan|wt)\s*[:=]?\s*(\d+(?:\.\d+)?)/i) ||
                      lower.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilogram)/i);
  if (weightMatch) {
    result.liveWeightKg = parseFloat(weightMatch[1]);
  }

  // Purchase cost: "cost 412000", "price 412000", "khareed 412000", "rs 412000"
  const costMatch = lower.match(/(?:cost|khareed|purchase|price|keemat|qemat)\s*[:=]?\s*(\d+)/i) ||
                    lower.match(/rs\.?\s*(\d+)/i);
  if (costMatch) {
    result.purchaseCost = parseInt(costMatch[1], 10);
  }

  // Transport: "transport 6000", "karaya 6000", "kiraya 6000", "freight 6000"
  const transportMatch = lower.match(/(?:transport|karaya|kiraya|freight|gari)\s*[:=]?\s*(\d+)/i);
  if (transportMatch) {
    result.transportCost = parseInt(transportMatch[1], 10);
  }

  // Labor: "labor 3000", "labour 3000", "mazdoori 3000", "lebor 3000"
  const laborMatch = lower.match(/(?:labor|labour|mazdoori|lebor)\s*[:=]?\s*(\d+)/i);
  if (laborMatch) {
    result.laborCost = parseInt(laborMatch[1], 10);
  }

  // Admin / Overhead: "admin 4500", "overhead 4500", "kharcha 4500", "mandi 4500"
  const adminMatch = lower.match(/(?:admin|overhead|kharcha|mandi|tax)\s*[:=]?\s*(\d+)/i);
  if (adminMatch) {
    result.adminCost = parseInt(adminMatch[1], 10);
  }

  // Fallback: If animal count was not caught after animal name, check first standalone number
  if (!result.animalCount) {
    const tokens = lower.split(/\s+/);
    for (let i = 0; i < tokens.length; i++) {
      if (['goat', 'bakra', 'sheep', 'bher', 'lamb', 'memna'].includes(tokens[i]) && tokens[i + 1]) {
        const num = parseInt(tokens[i + 1], 10);
        if (!isNaN(num) && num > 0) {
          result.animalCount = num;
          break;
        }
      }
    }
  }

  return result;
}

/**
 * Parses sales POS speech / text input
 * e.g. "Meat 2.5 kg leg cash"
 * or "Liver half kg credit Ahmed Khan"
 * or "Qeema 1 kg naqd"
 * or "Gosht 2 kilo udhar Sajid"
 */
export function parseSaleVoiceInput(text: string): ParsedSaleVoice {
  const result: ParsedSaleVoice = { rawText: text, quantity: 1 };
  if (!text) return result;

  const lower = text.toLowerCase().trim();

  // Product detection
  if (/meat|gosht|dressed|بکرا گوشت|گوشت/i.test(lower)) {
    result.productQuery = 'dressed_meat';
  } else if (/mince|qeema|keema|قیمہ/i.test(lower)) {
    result.productQuery = 'mince';
  } else if (/liver|kaleji|کلیجی/i.test(lower)) {
    result.productQuery = 'liver';
  } else if (/fat|charbi|چربی/i.test(lower)) {
    result.productQuery = 'fat';
  } else if (/lung|phephra|پھیپھڑے/i.test(lower)) {
    result.productQuery = 'lungs';
  } else if (/kidney|gurda|گردے/i.test(lower)) {
    result.productQuery = 'kidneys';
  } else if (/heart|dil|دل/i.test(lower)) {
    result.productQuery = 'heart';
  } else if (/tripe|ojhri|اوجھڑی/i.test(lower)) {
    result.productQuery = 'tripe';
  } else if (/testicle|kapoora|kapooray|کپورے/i.test(lower)) {
    result.productQuery = 'testicles';
  } else if (/brain|bheja|maghaz|مغز/i.test(lower)) {
    result.productQuery = 'brain';
  } else if (/head|siri|سری/i.test(lower)) {
    result.productQuery = 'head';
  } else if (/trotter|paya|paye|پائے/i.test(lower)) {
    result.productQuery = 'trotters';
  } else if (/skin|khal|chamra|کھال/i.test(lower)) {
    result.productQuery = 'skin';
  }

  // Quantity detection: fractions & numbers
  if (/half\s*(?:kg|kilo)?|adha\s*(?:kg|kilo)?|aadha|آدھا/i.test(lower)) {
    result.quantity = 0.5;
  } else if (/one\s*and\s*half|dedh|derh|1\.5/i.test(lower)) {
    result.quantity = 1.5;
  } else if (/quarter|paao|pao|pow|0\.25/i.test(lower)) {
    result.quantity = 0.25;
  } else if (/three\s*quarters|pona|paunay|0\.75/i.test(lower)) {
    result.quantity = 0.75;
  } else {
    const qtyMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilogram|nos|set|each)?/i);
    if (qtyMatch) {
      const q = parseFloat(qtyMatch[1]);
      if (!isNaN(q) && q > 0) {
        result.quantity = q;
      }
    }
  }

  // Payment method
  if (/credit|udhar|udhaar|ادھار/i.test(lower)) {
    result.paymentMethod = 'credit';
  } else if (/split|hissa|adha naqd/i.test(lower)) {
    result.paymentMethod = 'split';
  } else if (/cash|naqd|nagad|نقد/i.test(lower)) {
    result.paymentMethod = 'cash';
  }

  // Customer name extraction
  // Patterns like "credit Ahmed Khan", "udhar Sajid", "customer Imran"
  const custMatch = lower.match(/(?:credit|udhar|udhaar|customer|name|sahib|bhai)\s+([a-z\s]+?)(?:\s+(?:cash|credit|naqd|rs|\d+)|$)/i);
  if (custMatch && custMatch[1]) {
    const candidate = custMatch[1].trim();
    if (candidate && !['cash', 'credit', 'kg', 'kilo', 'meat'].includes(candidate)) {
      result.customerName = candidate.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
  }

  return result;
}
