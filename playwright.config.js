import { defineConfig, devices } from '@playwright/test';

// Uji end-to-end terhadap stack yang sedang berjalan (frontend + backend + MySQL), bukan mock.
// Jalankan stack dulu (lihat e2e/README.md), lalu: npm run test:e2e
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.js',
  // Semua tes memakai satu akun pelanggan dan jadwal penyedia yang sama, jadi dijalankan berurutan.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './e2e/global-setup.js',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    storageState: 'e2e/.auth/customer.json',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
