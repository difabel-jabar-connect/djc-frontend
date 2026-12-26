import { expect } from '@playwright/test';

export const API_URL = (process.env.E2E_API_URL ?? 'http://localhost:5000/api/v1').replace(
  /\/+$/,
  '',
);

// Penyedia dari seeder demo (`SEED_SET=demo`). ID-nya UUID tetap, jadi sama setelah seed ulang.
export const PROVIDERS = {
  // Layanan per jam di lokasi pelanggan: wajib alamat bertitik peta.
  atCustomer: {
    id: 'b2f35f69-7e73-5323-a504-940b1d8d2dc5',
    name: 'Asep Kurniawan',
    service: 'Bersih-bersih rumah',
  },
  // Layanan di lokasi penyedia: alamat pelanggan tidak diminta (djc-frontend#68).
  atProvider: {
    id: '395a8e01-018e-5f61-9911-0829b373f99f',
    name: 'Siti Rahmawati',
    service: 'Permak celana',
    atProvider: true,
  },
};

const digits = (text) => String(text ?? '').replace(/\D/g, '');

/**
 * Pilih tanggal dan jam pertama yang masih kosong, mulai besok, sampai tiga bulan ke depan.
 * Mengembalikan label aksesibel tanggal dan jam yang dipilih.
 */
export async function pickFreeSlot(page) {
  const calendar = page.getByRole('group', { name: 'Pilih Tanggal' });
  const times = page.getByRole('group', { name: 'Pilih Waktu Mulai' });
  for (let month = 0; month < 3; month += 1) {
    const days = calendar.getByRole('button', { disabled: false });
    const count = await days.count();
    for (let i = 0; i < count; i += 1) {
      const day = days.nth(i);
      const dayLabel = (await day.getAttribute('aria-label')) ?? '';
      // Hari ini dilewati supaya tes tidak bergantung pada jam saat dijalankan.
      if (dayLabel.includes('hari ini')) continue;
      await day.click();
      await page.waitForLoadState('networkidle');
      await expect(page.getByText('Memeriksa jam yang tersedia…')).toHaveCount(0);
      const free = times.getByRole('button', { disabled: false });
      if ((await free.count()) > 0) {
        const time = (await free.first().getAttribute('aria-label')) ?? '';
        await free.first().click();
        return { day: dayLabel.split(',').slice(0, 2).join(',').trim(), time };
      }
    }
    await page.getByRole('button', { name: 'Bulan berikutnya' }).click();
  }
  throw new Error('Tidak ada jadwal kosong dalam tiga bulan ke depan.');
}

/** Pakai alamat tersimpan, atau tambahkan satu lewat pop-up peta bila akun belum punya. */
export async function chooseAddress(page) {
  const region = page.getByRole('region', { name: 'Alamat Layanan' });
  await expect(
    region
      .getByText('Belum ada alamat tersimpan', { exact: false })
      .or(region.getByRole('radiogroup')),
  ).toBeVisible();
  if ((await region.getByRole('radio').count()) === 0) {
    await region.getByRole('button', { name: 'Tambah alamat' }).click();
    const dialog = page.getByRole('dialog', { name: 'Tambah Alamat' });
    const address = dialog.getByRole('textbox', { name: 'Alamat lengkap (wajib)' });
    // Terisi otomatis dari titik peta lewat layanan peta luar; isi manual bila lambat atau offline.
    try {
      await expect(address).not.toHaveValue('', { timeout: 8_000 });
    } catch {
      await address.fill('Jl. Uji E2E No. 1, Kota Bandung');
    }
    await dialog.getByRole('button', { name: 'Simpan Alamat' }).click();
    await expect(dialog).toBeHidden();
  }
  await expect(region.getByRole('radio', { checked: true })).toHaveCount(1);
}

/** Langkah 3: isi alamat bila layanan di lokasi pelanggan, atau pastikan alamat tidak diminta. */
export async function completeDetails(page, provider) {
  await expect(page.getByRole('heading', { name: /Langkah 3 dari 4/ })).toBeVisible();
  if (provider.atProvider) {
    await expect(page.getByRole('region', { name: 'Lokasi Layanan' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Alamat Layanan' })).toHaveCount(0);
  } else {
    await chooseAddress(page);
  }
  await page.getByRole('button', { name: 'Lanjut' }).click();
}

/**
 * Jalankan 4 langkah pemesanan sampai halaman bayar gateway terbuka.
 * Mengembalikan jadwal yang dipilih dan total yang tertera di tombol Bayar.
 */
export async function bookUntilGateway(page, provider) {
  await page.goto(`/provider/${provider.id}`);
  await page.getByRole('link', { name: `Pilih layanan ${provider.service}` }).click();
  await expect(page.getByRole('heading', { name: /Langkah 1 dari 4/ })).toBeVisible();
  await page.getByRole('button', { name: 'Lanjut' }).click();

  await expect(page.getByRole('heading', { name: /Langkah 2 dari 4/ })).toBeVisible();
  const slot = await pickFreeSlot(page);
  await page.getByRole('button', { name: 'Lanjut' }).click();

  await completeDetails(page, provider);

  await expect(page.getByRole('heading', { name: /Langkah 4 dari 4/ })).toBeVisible();
  await page.getByRole('checkbox', { name: /Saya menyetujui/ }).check();
  const payButton = page.getByRole('button', { name: /^Bayar Rp/ });
  const total = digits(await payButton.textContent());
  await payButton.click();

  await page.waitForURL(/\/mock-gateway\/pay\//);
  await expect(page.getByRole('heading', { name: 'Halaman Bayar Simulasi' })).toBeVisible();
  return { slot, total };
}

/** Pilih hasil di halaman bayar simulasi, tunggu kembali ke halaman status, dan ambil kode pesanan. */
export async function finishOnGateway(page, outcome, { duplicate = false } = {}) {
  if (duplicate) await page.getByRole('checkbox', { name: 'Kirim notifikasi dua kali' }).check();
  await page.getByRole('button', { name: outcome, exact: true }).click();
  await page.waitForURL(/\/bookings\/[^/]+\/pembayaran/);
  return decodeURIComponent(new URL(page.url()).pathname.split('/')[2]);
}

/** Nominal di halaman bayar simulasi, hanya angka. */
export async function gatewayAmount(page) {
  return digits(
    await page
      .getByText(/^Rp\s?[\d.]+$/)
      .first()
      .textContent(),
  );
}

/** Baca pesanan milik akun yang sedang masuk langsung dari API, berdasarkan kode. */
export async function bookingByCode(page, code) {
  const response = await page.request.get(`${API_URL}/bookings?limit=50`);
  expect(response.ok(), `GET /bookings: ${response.status()}`).toBeTruthy();
  const { data } = await response.json();
  const booking = data.find((row) => row.code === code);
  expect(booking, `pesanan ${code} ada di GET /bookings`).toBeTruthy();
  return booking;
}

/** Jumlah semua pesanan milik akun yang sedang masuk. */
export async function bookingCount(page) {
  const response = await page.request.get(`${API_URL}/bookings?limit=1`);
  expect(response.ok(), `GET /bookings: ${response.status()}`).toBeTruthy();
  return (await response.json()).meta.total_items;
}
