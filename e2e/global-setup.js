import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { request } from '@playwright/test';
import { API_URL } from './helpers.js';

const ACCOUNT_FILE = 'e2e/.auth/account.json';
const PASSWORD = 'Demo12345';

async function savedAccount() {
  if (process.env.E2E_CUSTOMER_EMAIL) {
    return {
      email: process.env.E2E_CUSTOMER_EMAIL,
      password: process.env.E2E_CUSTOMER_PASSWORD ?? PASSWORD,
    };
  }
  try {
    return JSON.parse(await readFile(ACCOUNT_FILE, 'utf8'));
  } catch {
    return null;
  }
}

// Akun pelanggan baru per run, supaya tes tidak bergantung pada riwayat akun seed. Backend
// membatasi pendaftaran 10 akun per 15 menit per IP; bila batas itu tercapai, akun dari run
// sebelumnya (atau E2E_CUSTOMER_EMAIL) dipakai ulang.
export default async function globalSetup() {
  const api = await request.newContext({ baseURL: `${API_URL}/` });

  const health = await api.get('health').catch(() => null);
  if (!health?.ok()) {
    throw new Error(
      `Backend tidak bisa dihubungi di ${API_URL}. Jalankan stack dulu (e2e/README.md).`,
    );
  }

  await mkdir('e2e/.auth', { recursive: true });
  let account = process.env.E2E_CUSTOMER_EMAIL ? await savedAccount() : null;
  if (!account) {
    const stamp = Date.now().toString().slice(-8);
    const fresh = { email: `e2e.${stamp}@djc.test`, password: PASSWORD };
    const registered = await api.post('auth/register', {
      data: { name: `Pelanggan E2E ${stamp}`, phone: `+62812${stamp}`, ...fresh },
    });
    if (registered.ok()) {
      account = fresh;
      await writeFile(ACCOUNT_FILE, JSON.stringify(account));
    } else if (registered.status() === 429 && (account = await savedAccount())) {
      console.warn(`Batas daftar tercapai; memakai ulang akun uji ${account.email}.`);
    } else {
      throw new Error(`Gagal membuat akun uji: ${registered.status()} ${await registered.text()}`);
    }
  }

  const loggedIn = await api.post('auth/login', { data: account });
  if (!loggedIn.ok()) {
    throw new Error(
      `Gagal masuk sebagai ${account.email}: ${loggedIn.status()} ${await loggedIn.text()}`,
    );
  }
  await api.storageState({ path: 'e2e/.auth/customer.json' });
  await api.dispose();
}
