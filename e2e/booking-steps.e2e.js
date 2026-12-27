import { expect, test } from '@playwright/test';
import { pickFreeSlot } from './helpers.js';

// Penyedia terverifikasi di seeder demo: Deni, Siti, Rina, Asep.
const DEMO_PROVIDERS = [
  '0251713c-8b33-5251-9ab7-c2567077db66',
  '395a8e01-018e-5f61-9911-0829b373f99f',
  '98404ef5-805a-5984-98fb-3ee5ced05ad8',
  'b2f35f69-7e73-5323-a504-940b1d8d2dc5',
];

/** Nama semua layanan aktif di profil penyedia, dari tautan "Pilih layanan …". */
async function serviceNames(page, providerId) {
  await page.goto(`/provider/${providerId}`);
  const links = page.getByRole('link', { name: /^Pilih layanan / });
  await expect(links.first()).toBeVisible();
  const labels = await links.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  return labels.map((label) => label.replace(/^Pilih layanan /, ''));
}

/** Buka langkah 1 untuk satu layanan, lanjut ke Jadwal, pilih jam kosong, lalu tekan Lanjut. */
async function continueFromSchedule(page, providerId, service) {
  await page.goto(`/provider/${providerId}`);
  await page.getByRole('link', { name: `Pilih layanan ${service}`, exact: true }).click();
  await expect(page.getByRole('heading', { name: /Langkah 1 dari 4/ })).toBeVisible();
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await expect(page.getByRole('heading', { name: /Langkah 2 dari 4/ })).toBeVisible();
  await pickFreeSlot(page);
  await page.getByRole('button', { name: 'Lanjut' }).click();
}

// Laporan demo 17 Des 2026: error setelah memilih jam lalu menekan Lanjut (QA-01 F8).
test.describe('Dari langkah Jadwal ke Detail Pesanan', () => {
  test('pelanggan yang sudah masuk bisa lanjut untuk setiap layanan demo', async ({ page }) => {
    const apiErrors = [];
    page.on('response', (response) => {
      if (response.status() >= 400 && response.url().includes('/api/')) {
        apiErrors.push(`${response.status()} ${response.request().method()} ${response.url()}`);
      }
    });
    const checked = [];
    for (const providerId of DEMO_PROVIDERS) {
      for (const service of await serviceNames(page, providerId)) {
        checked.push(service);
        await test.step(service, async () => {
          await continueFromSchedule(page, providerId, service);
          await expect(page.getByRole('heading', { name: /Langkah 3 dari 4/ })).toBeVisible();
          await expect(page.getByRole('alert')).toHaveCount(0);
        });
      }
    }
    test.info().annotations.push({ type: 'layanan', description: checked.join(', ') });
    expect(checked.length).toBeGreaterThan(0);
    expect(apiErrors).toEqual([]);
  });

  test.describe('sebagai tamu', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('diminta masuk, lalu kembali ke Detail Pesanan', async ({ page }) => {
      await continueFromSchedule(page, DEMO_PROVIDERS[3], 'Bersih-bersih rumah');
      await page.waitForURL(/\/login/);
      await page.getByLabel('Email').fill('budi@djc.test');
      await page
        .getByRole('textbox', { name: 'Kata Sandi' })
        .fill(process.env.E2E_DEMO_PASSWORD ?? 'Demo12345');
      await page.getByRole('button', { name: 'Masuk', exact: true }).click();
      await expect(page.getByRole('heading', { name: /Langkah 3 dari 4/ })).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  });
});
