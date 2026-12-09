export interface PaymentQrConfig {
  qrImageUrl: string;
  bankLabel: string;
  accountName: string;
  accountNumber: string;
}

export const PAYMENT_QR_CONFIG: PaymentQrConfig = {
  qrImageUrl: '/qr/promptpay-qr.jpg',
  bankLabel: 'Thai QR Payment (PromptPay)',
  accountName: 'นาย พศวัตร์ อัศวพลโยธินกุล',
  accountNumber: 'บัญชี: xxx-x-x6694-x',
};
