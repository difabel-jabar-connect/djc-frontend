/**
 * Pembayaran langsung ke penyedia (kontrak backend 7a): tanpa payment gateway. Aplikasi hanya
 * mencatat metode yang dipilih dan status lunas yang dikonfirmasi penyedia.
 */
export const PAYMENT_METHODS = [
  {
    id: 'cod',
    label: 'Tunai (COD)',
    hint: 'Bayar tunai ke penyedia saat atau setelah layanan.',
  },
  {
    id: 'transfer',
    label: 'Transfer',
    hint: 'Transfer ke rekening bank atau e-wallet penyedia.',
  },
  { id: 'qris', label: 'QRIS', hint: 'Scan kode QRIS milik penyedia.' },
];

export const PAYMENT_STATUS = { unpaid: 'Belum dibayar', paid: 'Lunas' };

export const findPaymentMethod = (id) => PAYMENT_METHODS.find((method) => method.id === id) ?? null;

export const paymentMethodLabel = (id) => findPaymentMethod(id)?.label ?? 'Langsung ke penyedia';

/** Objek `payment` respons booking (B2/B3) → model UI; null bila tidak dikirim. */
export function fromApiPayment(payment) {
  if (!payment?.method) return null;
  return {
    method: payment.method,
    status: payment.status === 'paid' ? 'paid' : 'unpaid',
    paidAt: payment.paid_at ?? null,
    // Hanya terisi untuk pelanggan pemilik saat pesanan diterima/berjalan dan belum lunas.
    accounts: Array.isArray(payment.accounts) ? payment.accounts.map(fromApiAccount) : null,
  };
}

/** Tujuan pembayaran (P11) → model UI. Gambar QRIS hanya dari https. */
export function fromApiAccount(row) {
  const qris = row.qris_image_url;
  return {
    id: row.id,
    type: row.type,
    name: row.provider_name ?? '',
    number: row.account_number ?? '',
    holder: row.account_holder ?? '',
    qrisUrl: typeof qris === 'string' && /^(https:\/\/|data:image\/)/.test(qris) ? qris : null,
  };
}
