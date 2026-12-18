import { expect, test } from '@playwright/test';
import {
  PROVIDERS,
  bookUntilGateway,
  bookingByCode,
  bookingCount,
  chooseAddress,
  finishOnGateway,
  gatewayAmount,
  pickFreeSlot,
} from './helpers.js';

// Alur bayar di muka (djc-backend#47, djc-frontend#64) dari sisi pelanggan, dengan mock gateway.
test.describe('Pembayaran pelanggan', () => {
  test('memesan layanan di lokasi pelanggan lalu membayar sampai status Dibayar', async ({
    page,
  }) => {
    const { slot, total } = await bookUntilGateway(page, PROVIDERS.atCustomer);
    expect(await gatewayAmount(page)).toBe(total);

    const code = await finishOnGateway(page, 'Bayar sukses');
    await expect(page.getByRole('heading', { name: 'Pembayaran berhasil' })).toBeVisible();
    await expect(
      page.getByText(slot.time.replace(' WIB', ''), { exact: false }).first(),
    ).toBeVisible();

    const booking = await bookingByCode(page, code);
    expect(booking.status).toBe('paid');
    expect(String(booking.price.total)).toBe(total);
    expect(booking.payment.paid_at).toBeTruthy();

    await page.getByRole('link', { name: 'Lihat Detail Pesanan' }).click();
    await expect(page).toHaveURL(new RegExp(`/bookings/${code}$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('kembali dari halaman bayar tanpa membayar, lalu membayar dari Pesanan Saya', async ({
    page,
  }) => {
    await bookUntilGateway(page, PROVIDERS.atProvider);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Menunggu pembayaran' })).toBeVisible();
    const code = decodeURIComponent(new URL(page.url()).pathname.split('/')[2]);
    expect((await bookingByCode(page, code)).status).toBe('pending_payment');

    await page.goto('/bookings');
    await page.getByRole('link', { name: `Bayar Sekarang untuk pesanan ${code}` }).click();
    await page.getByRole('button', { name: 'Buka Halaman Bayar' }).click();
    await page.waitForURL(/\/mock-gateway\/pay\//);

    expect(await finishOnGateway(page, 'Bayar sukses')).toBe(code);
    await expect(page.getByRole('heading', { name: 'Pembayaran berhasil' })).toBeVisible();
    expect((await bookingByCode(page, code)).status).toBe('paid');
  });

  test('pembayaran gagal melepas jadwal sehingga jam yang sama bisa dipesan lagi', async ({
    page,
  }) => {
    const { slot } = await bookUntilGateway(page, PROVIDERS.atCustomer);
    const code = await finishOnGateway(page, 'Gagal');
    await expect(page.getByRole('heading', { name: 'Pembayaran gagal' })).toBeVisible();
    expect((await bookingByCode(page, code)).status).toBe('expired');

    await page.getByRole('link', { name: 'Pesan Ulang' }).click();
    await expect(page.getByRole('heading', { name: /Langkah 1 dari 4/ })).toBeVisible();
    await page.getByRole('button', { name: 'Lanjut' }).click();
    await page
      .getByRole('group', { name: 'Pilih Tanggal' })
      .getByRole('button', { name: slot.day })
      .click();
    await page.waitForLoadState('networkidle');
    await expect(
      page
        .getByRole('group', { name: 'Pilih Waktu Mulai' })
        .getByRole('button', { name: slot.time, exact: true }),
    ).toBeEnabled();
  });

  test('tagihan kedaluwarsa menampilkan status kedaluwarsa', async ({ page }) => {
    await bookUntilGateway(page, PROVIDERS.atProvider);
    const code = await finishOnGateway(page, 'Kedaluwarsa');
    await expect(page.getByRole('heading', { name: 'Pembayaran kedaluwarsa' })).toBeVisible();
    expect((await bookingByCode(page, code)).status).toBe('expired');
  });

  test('notifikasi bayar yang terkirim dua kali hanya diproses sekali', async ({ page }) => {
    await bookUntilGateway(page, PROVIDERS.atProvider);
    const code = await finishOnGateway(page, 'Bayar sukses', { duplicate: true });
    await expect(page.getByRole('heading', { name: 'Pembayaran berhasil' })).toBeVisible();
    const booking = await bookingByCode(page, code);
    expect(booking.status).toBe('paid');
  });

  test('membatalkan pesanan yang sudah dibayar mengembalikan dana penuh', async ({ page }) => {
    await bookUntilGateway(page, PROVIDERS.atProvider);
    const code = await finishOnGateway(page, 'Bayar sukses');
    await page.goto(`/bookings/${code}`);
    await page.getByRole('button', { name: `Batalkan pesanan ${code}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Batalkan pesanan?' });
    await expect(dialog).toContainText('dikembalikan penuh');
    await dialog.getByRole('textbox').fill('Jadwal saya berubah mendadak.');
    await dialog.getByRole('button', { name: 'Ya, Batalkan' }).click();
    await expect(dialog).toBeHidden();

    const booking = await bookingByCode(page, code);
    expect(booking.status).toBe('refunded');
    expect(booking.payment.refunded_at).toBeTruthy();
    await expect(page.getByText(/dikembalikan penuh pada/)).toBeVisible();
  });

  test('menekan Bayar dua kali dengan cepat tidak membuat pesanan ganda', async ({ page }) => {
    const before = await bookingCount(page);
    await page.goto(`/provider/${PROVIDERS.atProvider.id}`);
    await page.getByRole('link', { name: `Pilih layanan ${PROVIDERS.atProvider.service}` }).click();
    await page.getByRole('button', { name: 'Lanjut' }).click();
    await pickFreeSlot(page);
    await page.getByRole('button', { name: 'Lanjut' }).click();
    await expect(page.getByRole('heading', { name: /Langkah 3 dari 4/ })).toBeVisible();
    await chooseAddress(page);
    await page.getByRole('button', { name: 'Lanjut' }).click();
    await page.getByRole('checkbox', { name: /Saya menyetujui/ }).check();
    await page.getByRole('button', { name: /^Bayar Rp/ }).dblclick();
    await page.waitForURL(/\/mock-gateway\/pay\//);
    expect(await bookingCount(page)).toBe(before + 1);
  });
});
