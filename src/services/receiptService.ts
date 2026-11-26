import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { SaleRecord, ShopSettings } from '../types';
import { generateReceiptHtml } from './receiptTemplate';

export { generateReceiptHtml };

export async function printReceipt(
  sale: SaleRecord,
  settings: ShopSettings,
  customerPreviousBalance: number = 0
): Promise<void> {
  const html = generateReceiptHtml(sale, settings, customerPreviousBalance);
  await Print.printAsync({ html });
}

export async function shareReceiptPdf(
  sale: SaleRecord,
  settings: ShopSettings,
  customerPreviousBalance: number = 0
): Promise<void> {
  const html = generateReceiptHtml(sale, settings, customerPreviousBalance);
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Receipt ${sale.bill_no}`,
      UTI: 'com.adobe.pdf',
    });
  }
}
