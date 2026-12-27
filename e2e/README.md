# Uji end-to-end (Playwright)

Uji E2E menjalankan aplikasi sungguhan di browser: frontend, backend, MySQL, dan mock payment
gateway. Berbeda dengan `npm test` (Vitest), tidak ada API yang dipalsukan.

## Menjalankan

1. Jalankan full stack dan isi data demo (dari folder induk yang berisi `djc-backend/` dan
   `djc-frontend/`):

   ```bash
   docker compose -f compose.dev.yaml --profile full up -d --build
   SEED_SET=demo docker compose -f compose.dev.yaml --profile seed run --rm --build seed
   ```

   Backend harus memakai `PAYMENT_GATEWAY=mock` (default di development).

2. Pasang browser Playwright sekali saja:

   ```bash
   npx playwright install chromium
   ```

3. Jalankan uji:

   ```bash
   npm run test:e2e                         # desktop dan HP (Pixel 7)
   npm run test:e2e -- --project=mobile     # satu project saja
   npm run test:e2e -- --headed             # lihat browsernya
   npx playwright show-report               # laporan HTML hasil run terakhir
   ```

## Variabel

| Variabel                | Default                        | Arti                                                                                        |
| ----------------------- | ------------------------------ | ------------------------------------------------------------------------------------------- |
| `E2E_BASE_URL`          | `http://localhost:5173`        | Alamat frontend                                                                             |
| `E2E_API_URL`           | `http://localhost:5000/api/v1` | Alamat API, untuk membuat akun dan cek status                                               |
| `E2E_CUSTOMER_EMAIL`    | kosong                         | Pakai akun pelanggan ini, bukan membuat akun baru                                           |
| `E2E_CUSTOMER_PASSWORD` | `Demo12345`                    | Kata sandi akun di atas                                                                     |
| `E2E_DEMO_PASSWORD`     | `Demo12345`                    | Kata sandi akun seed (`SEED_PASSWORD`), dipakai uji tamu yang masuk sebagai `budi@djc.test` |

## Catatan

- Setiap run membuat satu akun pelanggan baru (`e2e.<angka>@djc.test`). Backend membatasi
  pendaftaran 10 akun per 15 menit per IP. Bila batas tercapai, akun dari run sebelumnya dipakai
  ulang.
- `payment.e2e.js` memesan jadwal kosong pertama mulai besok di penyedia demo Asep Kurniawan dan
  Siti Rahmawati. Pesanan uji tetap tersimpan; seed ulang database untuk membersihkannya.
- `booking-steps.e2e.js` membuka langkah Jadwal → Detail Pesanan untuk setiap layanan aktif empat
  penyedia demo terverifikasi, tanpa membuat pesanan.
- Tes berjalan berurutan (`workers: 1`) karena memakai akun dan jadwal penyedia yang sama.
- Belum masuk CI karena butuh backend dan database yang berjalan.
