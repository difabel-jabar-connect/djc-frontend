import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { renderAt } from '@/test/renderWithRouter';
import { fakeApi } from '@/test/fakeApi';

const customer = { user: DEMO_ACCOUNTS.customer };
const backendCustomer = {
  user: {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'Ani Wijaya',
    email: 'ani@djc.test',
    role: 'customer',
  },
};

const FUTURE_DUE = '2028-12-10T07:30:00.000Z';
const PAST_DUE = '2020-01-01T07:30:00.000Z';

const apiBooking = (overrides = {}) => ({
  id: '22222222-2222-4222-8222-222222222202',
  code: 'DJC-0002',
  status: 'paid',
  service: { id: '33333333-3333-4333-8333-333333333301', title: 'Permak celana' },
  provider: {
    id: '44444444-4444-4444-8444-444444444401',
    display_name: 'Siti Rahmawati',
    city: 'Kota Bandung',
    district: 'Coblong',
    phone: '+6281234567891',
    address_detail: 'Jl. Dago No. 10, Coblong, Kota Bandung',
  },
  scheduled_date: '2026-11-28',
  start_time: '10:00',
  service_mode: 'at_provider',
  customer_note: 'Potong 3 cm.',
  pricing_type_snapshot: 'fixed',
  unit_price_snapshot: 35000,
  quantity: 1,
  estimated_total: 35000,
  final_total: null,
  price: { total: 35000, commission: null, net: null },
  payment: {
    due_at: '2026-11-25T03:30:00.000Z',
    paid_at: '2026-11-25T03:10:00.000Z',
    refunded_at: null,
    pay_url: null,
  },
  provider_done_at: null,
  confirm_due_at: null,
  completed_at: null,
  allowed_actions: ['cancel'],
  cancelled_by: null,
  status_reason: null,
  can_review: false,
  created_at: '2026-11-25T03:00:00.000Z',
  history: [
    {
      from_status: null,
      to_status: 'pending_payment',
      changed_by_role: 'customer',
      reason: null,
      created_at: '2026-11-25T03:00:00.000Z',
    },
    {
      from_status: 'pending_payment',
      to_status: 'paid',
      changed_by_role: 'system',
      reason: null,
      created_at: '2026-11-25T03:10:00.000Z',
    },
  ],
  ...overrides,
});

describe('Halaman Detail Pesanan', () => {
  it('pesanan dibayar: banner status, rincian, pembayaran, riwayat, dan kontak terbuka', () => {
    renderAt('/bookings/BK-0011', customer);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Detail pesanan BK-0011');
    expect(screen.getByLabelText('Status pesanan')).toHaveTextContent('Pembayaran diterima');
    expect(screen.getByText('Sabtu, 24 Oktober 2026 · 10.00 WIB')).toBeInTheDocument();
    expect(screen.getByText('Rp60.000 / jam')).toBeInTheDocument();
    expect(screen.getByText('Rp120.000')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Dibayar lewat platform. Dana diteruskan ke penyedia setelah layanan selesai.',
      ),
    ).toBeInTheDocument();

    const payment = within(screen.getByRole('region', { name: 'Pembayaran' }));
    expect(payment.getByText(/dibayar .* wib/i)).toBeInTheDocument();

    const history = within(screen.getByRole('region', { name: 'Riwayat Status' }));
    const items = history.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent(/dibayar, menunggu jadwal.*oleh sistem.*terbaru/i);
    expect(items[1]).toHaveTextContent(/menunggu pembayaran.*oleh anda/i);

    const contact = within(screen.getByRole('region', { name: 'Kontak & Lokasi' }));
    expect(contact.queryByText(/whatsapp/i)).not.toBeInTheDocument();
    expect(contact.getByRole('link', { name: /^chat penyedia deni setiawan/i })).toHaveAttribute(
      'href',
      '/bookings/BK-0011/chat',
    );
  });

  it('membatalkan pesanan dibayar: info pengembalian dana, alasan wajib, lalu status dikembalikan', async () => {
    const user = userEvent.setup();
    renderAt('/bookings/BK-0011', customer);

    const aside = within(screen.getByRole('complementary', { name: 'Penyedia dan tindakan' }));
    expect(aside.getByText('Dana Rp120.000 akan dikembalikan penuh.')).toBeInTheDocument();
    await user.click(aside.getByRole('button', { name: 'Batalkan pesanan BK-0011' }));
    const dialog = screen.getByRole('dialog', { name: 'Batalkan pesanan?' });
    expect(dialog).toHaveAccessibleDescription(/BK-0011 · Servis Elektronik/);
    expect(dialog).toHaveAccessibleDescription(/Dana Rp120\.000 akan dikembalikan penuh\./);

    await user.click(within(dialog).getByRole('button', { name: 'Ya, Batalkan' }));
    const reason = within(dialog).getByLabelText(/alasan pembatalan/i);
    expect(reason).toHaveFocus();
    expect(reason).toHaveAttribute('aria-invalid', 'true');
    expect(within(dialog).getByText(/tuliskan alasan pembatalan/i)).toBeInTheDocument();

    await user.type(reason, 'Jadwal saya berubah.');
    expect(within(dialog).getByText('20/200 karakter')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Ya, Batalkan' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Pesanan BK-0011 berhasil dibatalkan');
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.getByLabelText('Status pesanan')).toHaveTextContent('Dana dikembalikan');
    expect(screen.getByLabelText('Status pesanan')).toHaveTextContent('Jadwal saya berubah.');
    expect(screen.queryByRole('button', { name: /batalkan pesanan/i })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Kontak & Lokasi' })).toHaveTextContent(/terkunci/i);
  });

  it('tombol Kembali menutup dialog tanpa membatalkan dan menampilkan info tanpa biaya', async () => {
    const user = userEvent.setup();
    renderAt('/bookings/BK-0012', customer);
    const aside = within(screen.getByRole('complementary', { name: 'Penyedia dan tindakan' }));
    expect(aside.getByText('Pesanan dibatalkan tanpa biaya.')).toBeInTheDocument();
    const trigger = aside.getByRole('button', { name: 'Batalkan pesanan BK-0012' });

    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Batalkan pesanan?' });
    expect(dialog).toHaveAccessibleDescription(/Pesanan dibatalkan tanpa biaya\./);
    expect(dialog).toHaveAccessibleDescription(
      /Penyedia belum menerima pesanan ini karena belum dibayar\./,
    );
    expect(dialog).not.toHaveAccessibleDescription(/penyedia diberi tahu/i);
    await user.click(within(dialog).getByRole('button', { name: 'Kembali' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(screen.getByLabelText('Status pesanan')).toHaveTextContent('Menunggu pembayaran');
  });

  it('memberi ulasan: bintang wajib, bisa dengan panah, lalu terkirim', async () => {
    const user = userEvent.setup();
    renderAt('/bookings/BK-0009', customer);
    expect(screen.getByRole('region', { name: 'Kontak & Lokasi' })).toHaveTextContent(
      /ditutup kembali setelah layanan selesai/i,
    );
    const aside = within(screen.getByRole('complementary', { name: 'Penyedia dan tindakan' }));
    expect(
      aside.getByText('Bagikan pengalamanmu agar pelanggan lain terbantu.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/7 hari/i)).not.toBeInTheDocument();

    await user.click(aside.getByRole('button', { name: 'Beri ulasan untuk Siti Nurjanah' }));
    const dialog = screen.getByRole('dialog', { name: 'Beri Ulasan' });
    const submit = within(dialog).getByRole('button', { name: 'Kirim Ulasan' });
    expect(submit).toBeDisabled();
    expect(within(dialog).getByText('Pilih jumlah bintang')).toBeInTheDocument();

    const stars = within(dialog).getByRole('radiogroup', { name: /penilaian anda/i });
    await user.click(within(stars).getByRole('radio', { name: '3 bintang, Cukup' }));
    await user.keyboard('{ArrowRight}');
    const four = within(stars).getByRole('radio', { name: '4 bintang, Baik' });
    expect(four).toHaveAttribute('aria-checked', 'true');
    expect(four).toHaveFocus();
    expect(within(dialog).getByText('4 · Baik')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/ceritakan pengalaman/i), 'Rapi sekali');
    expect(within(dialog).getByText('11/500')).toBeInTheDocument();
    expect(submit).toBeEnabled();
    await user.click(submit);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/ulasan anda untuk siti nurjanah/i);
    expect(aside.getByText('Ulasan Anda: 4 dari 5 bintang.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /beri ulasan/i })).not.toBeInTheDocument();
  });

  it('?ulasan=5 langsung membuka dialog ulasan dengan bintang terpilih', () => {
    renderAt('/bookings/BK-0009?ulasan=5', customer);
    const dialog = screen.getByRole('dialog', { name: 'Beri Ulasan' });
    expect(within(dialog).getByRole('radio', { name: '5 bintang, Sangat Baik' })).toBeChecked();
  });

  it('kode tidak dikenal menampilkan pesan tidak ditemukan', () => {
    renderAt('/bookings/BK-9999', customer);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Pesanan tidak ditemukan' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kembali ke Pesanan Saya' })).toHaveAttribute(
      'href',
      '/bookings',
    );
  });

  it('banner dan kartu pembayaran sesuai untuk tiap status (menunggu_bayar, dibayar, berjalan+done, kedaluwarsa, dikembalikan)', async () => {
    // 1. menunggu_bayar (masih bisa dibayar)
    fakeApi.bookings = [
      apiBooking({
        status: 'pending_payment',
        provider: { ...apiBooking().provider, phone: null, address_detail: null },
        payment: { due_at: FUTURE_DUE, paid_at: null, refunded_at: null, pay_url: null },
        allowed_actions: ['pay', 'cancel'],
      }),
    ];
    let view = renderAt('/bookings/DJC-0002', backendCustomer);
    expect(await screen.findByLabelText('Status pesanan')).toHaveTextContent(
      /menunggu pembayaran.*selesaikan pembayaran sebelum .* wib\. jadwal ditahan untukmu sampai saat itu\./i,
    );
    expect(screen.getByRole('region', { name: 'Kontak & Lokasi' })).toHaveTextContent(
      'Alamat penyedia terbuka setelah pembayaran diterima.',
    );
    const payCard = within(screen.getByRole('region', { name: 'Pembayaran' }));
    expect(payCard.getByText(/belum dibayar · bayar sebelum .* wib/i)).toBeInTheDocument();
    expect(payCard.getByRole('link', { name: /lanjutkan pembayaran/i })).toHaveAttribute(
      'href',
      '/bookings/DJC-0002/pembayaran',
    );
    view.unmount();

    // 1b. menunggu_bayar (lewat batas)
    fakeApi.bookings = [
      apiBooking({
        status: 'pending_payment',
        provider: { ...apiBooking().provider, phone: null, address_detail: null },
        payment: { due_at: PAST_DUE, paid_at: null, refunded_at: null, pay_url: null },
        allowed_actions: ['pay'],
      }),
    ];
    view = renderAt('/bookings/DJC-0002', backendCustomer);
    expect(await screen.findByLabelText('Status pesanan')).toHaveTextContent(
      /batas pembayaran lewat.*pesanan akan dibatalkan otomatis\./i,
    );
    expect(screen.queryByRole('link', { name: /lanjutkan pembayaran/i })).not.toBeInTheDocument();
    view.unmount();

    // 2. dibayar
    fakeApi.bookings = [apiBooking()];
    view = renderAt('/bookings/DJC-0002', backendCustomer);
    expect(await screen.findByLabelText('Status pesanan')).toHaveTextContent(
      /pembayaran diterima.*siti rahmawati siap melayani sesuai jadwal/i,
    );
    view.unmount();

    // 3. berjalan + provider_done_at
    fakeApi.bookings = [
      apiBooking({
        status: 'in_progress',
        provider_done_at: '2026-11-28T05:00:00.000Z',
        confirm_due_at: '2026-11-29T05:00:00.000Z',
        allowed_actions: ['confirm'],
      }),
    ];
    view = renderAt('/bookings/DJC-0002', backendCustomer);
    expect(await screen.findByLabelText('Status pesanan')).toHaveTextContent(
      /menunggu konfirmasimu.*siti rahmawati menandai layanan selesai\. konfirmasi bila sudah sesuai; otomatis selesai pada .* wib\./i,
    );
    view.unmount();

    // 4. kedaluwarsa
    fakeApi.bookings = [
      apiBooking({
        status: 'expired',
        provider: { ...apiBooking().provider, phone: null, address_detail: null },
        payment: { due_at: PAST_DUE, paid_at: null, refunded_at: null, pay_url: null },
        status_reason: 'Batas waktu 30 menit habis.',
        allowed_actions: [],
      }),
    ];
    view = renderAt('/bookings/DJC-0002', backendCustomer);
    expect(await screen.findByLabelText('Status pesanan')).toHaveTextContent(
      /pembayaran kedaluwarsa.*batas waktu 30 menit habis\. kamu bisa memesan ulang jadwal lain\./i,
    );
    expect(
      within(screen.getByRole('region', { name: 'Pembayaran' })).getByText('Tidak dibayar'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('complementary', { name: 'Penyedia dan tindakan' })).getByRole(
        'link',
        { name: /pesan lagi/i },
      ),
    ).toBeInTheDocument();
    view.unmount();

    // 5. dikembalikan
    fakeApi.bookings = [
      apiBooking({
        status: 'refunded',
        provider: { ...apiBooking().provider, phone: null, address_detail: null },
        payment: {
          due_at: '2026-11-25T03:30:00.000Z',
          paid_at: '2026-11-25T03:10:00.000Z',
          refunded_at: '2026-11-26T02:00:00.000Z',
          pay_url: null,
        },
        status_reason: 'Berubah jadwal',
        allowed_actions: [],
      }),
    ];
    view = renderAt('/bookings/DJC-0002', backendCustomer);
    expect(await screen.findByLabelText('Status pesanan')).toHaveTextContent(
      /dana dikembalikan.*dana rp35\.000 dikembalikan penuh pada .* wib\..*berubah jadwal/i,
    );
    expect(
      within(screen.getByRole('region', { name: 'Pembayaran' })).getByText(/dikembalikan .* wib/i),
    ).toBeInTheDocument();
    view.unmount();
  });

  it('tombol aksi mengikuti allowed_actions dari backend (kosong → tidak ada tombol aksi)', async () => {
    fakeApi.bookings = [
      apiBooking({
        status: 'in_progress',
        provider_done_at: '2026-11-28T05:00:00.000Z',
        confirm_due_at: '2026-11-29T05:00:00.000Z',
        allowed_actions: [],
      }),
    ];

    renderAt('/bookings/DJC-0002', backendCustomer);
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'Detail pesanan DJC-0002',
    );
    expect(screen.queryByRole('link', { name: /lanjutkan pembayaran/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /konfirmasi selesai/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /batalkan pesanan/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /beri ulasan/i })).not.toBeInTheDocument();
    expect(document.querySelector('.detail-actions--mobile')).toBeNull();
  });

  it('blok aksi utama untuk HP dirender tepat di bawah banner status sebelum Rincian Layanan', () => {
    renderAt('/bookings/BK-0011', customer);
    expect(document.querySelector('.detail-actions--mobile')).toBeNull();
    const quickContact = document.querySelector('.detail-quick-contact');
    expect(quickContact).not.toBeNull();
    expect(
      within(quickContact).getByRole('link', { name: /^chat penyedia deni setiawan/i }),
    ).toHaveAttribute('href', '/bookings/BK-0011/chat');
    expect(quickContact.previousElementSibling).toHaveAttribute('aria-label', 'Status pesanan');
    expect(quickContact.nextElementSibling).toHaveAttribute('aria-labelledby', 'detail-service');
  });

  it('konfirmasi selesai lewat dialog: gagal menampilkan alert, sukses memanggil POST /confirm dan muncul Beri Ulasan', async () => {
    const user = userEvent.setup();
    fakeApi.bookings = [
      apiBooking({
        status: 'in_progress',
        provider_done_at: '2026-11-28T05:00:00.000Z',
        confirm_due_at: '2026-11-29T05:00:00.000Z',
        allowed_actions: ['confirm'],
      }),
    ];

    renderAt('/bookings/DJC-0002', backendCustomer);
    const aside = await screen.findByRole('complementary', { name: 'Penyedia dan tindakan' });
    const confirmBtn = within(aside).getByRole('button', { name: /konfirmasi selesai/i });
    expect(within(aside).getByText(/^otomatis selesai pada .* wib\.$/i)).toBeInTheDocument();

    // Gagal terlebih dahulu → alert tampil di dialog dan dialog tetap terbuka.
    fakeApi.confirmError = [
      { error: { code: 'CONFLICT', message: 'Pesanan belum ditandai selesai oleh penyedia.' } },
      409,
    ];
    await user.click(confirmBtn);
    const dialog = screen.getByRole('dialog', { name: 'Konfirmasi layanan selesai?' });
    expect(dialog).toHaveAccessibleDescription(/Siti Rahmawati/);
    await user.click(within(dialog).getByRole('button', { name: 'Ya, Sudah Selesai' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Pesanan belum ditandai selesai oleh penyedia.',
    );
    expect(screen.getByRole('dialog', { name: 'Konfirmasi layanan selesai?' })).toBeInTheDocument();

    // Sukses konfirmasi → POST /confirm, dialog tutup, flash tampil, tombol Beri Ulasan muncul.
    fakeApi.confirmError = null;
    await user.click(within(dialog).getByRole('button', { name: 'Ya, Sudah Selesai' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Pesanan dikonfirmasi selesai. Terima kasih!',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      fakeApi.calls.some(
        (c) =>
          c.method === 'POST' &&
          c.path === '/bookings/22222222-2222-4222-8222-222222222202/confirm',
      ),
    ).toBe(true);
    expect(
      within(aside).getByRole('button', { name: 'Beri ulasan untuk Siti Rahmawati' }),
    ).toBeInTheDocument();
  });

  it('backend: buka kontak saat paid dan batal via POST /cancel menjadi Dana dikembalikan', async () => {
    const user = userEvent.setup();
    fakeApi.bookings = [apiBooking()];

    renderAt('/bookings/DJC-0002', backendCustomer);
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'Detail pesanan DJC-0002',
    );

    const contact = within(screen.getByRole('region', { name: 'Kontak & Lokasi' }));
    expect(await contact.findByRole('link', { name: '+6281234567891' })).toHaveAttribute(
      'href',
      'tel:+6281234567891',
    );
    expect(contact.getByText('Jl. Dago No. 10, Coblong, Kota Bandung')).toBeInTheDocument();

    // Batalkan via POST /bookings/:id/cancel.
    const aside = within(screen.getByRole('complementary', { name: 'Penyedia dan tindakan' }));
    expect(aside.getByText('Dana Rp35.000 akan dikembalikan penuh.')).toBeInTheDocument();
    await user.click(aside.getByRole('button', { name: 'Batalkan pesanan DJC-0002' }));
    const dialog = screen.getByRole('dialog', { name: 'Batalkan pesanan?' });
    expect(dialog).toHaveAccessibleDescription(/Dana Rp35\.000 akan dikembalikan penuh\./);
    await user.type(within(dialog).getByLabelText(/alasan pembatalan/i), 'Ada keperluan mendadak');
    await user.click(within(dialog).getByRole('button', { name: 'Ya, Batalkan' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Pesanan DJC-0002 berhasil dibatalkan',
    );
    expect(
      fakeApi.calls.some(
        (c) =>
          c.method === 'POST' &&
          c.path === '/bookings/22222222-2222-4222-8222-222222222202/cancel' &&
          c.body?.reason === 'Ada keperluan mendadak',
      ),
    ).toBe(true);
    expect(screen.getByLabelText('Status pesanan')).toHaveTextContent('Dana dikembalikan');
    expect(screen.getByRole('region', { name: 'Kontak & Lokasi' })).toHaveTextContent(/terkunci/i);
  });

  it('FE-05a backend: mengirim ulasan via POST /bookings/:id/reviews dan menampilkan error jika 409', async () => {
    const user = userEvent.setup();
    fakeApi.bookings = [
      apiBooking({
        id: '22222222-2222-4222-8222-222222222205',
        code: 'DJC-0005',
        status: 'completed',
        can_review: true,
        allowed_actions: ['review'],
        provider: {
          ...apiBooking().provider,
          display_name: 'Deni Setiawan',
          photo_url: 'https://res.cloudinary.test/deni.webp',
          photo_alt: 'Foto Deni Setiawan',
          phone: null,
          address_detail: null,
        },
      }),
    ];

    renderAt('/bookings/DJC-0005', backendCustomer);
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'Detail pesanan DJC-0005',
    );
    expect(screen.getByRole('img', { name: 'Foto Deni Setiawan' })).toHaveAttribute(
      'src',
      'https://res.cloudinary.test/deni.webp',
    );

    // Simulasi error 409 terlebih dahulu — dialog tetap terbuka dan tampilkan pesan error.
    fakeApi.reviewError = [
      { error: { code: 'CONFLICT', message: 'Pesanan ini sudah diberi ulasan.' } },
      409,
    ];
    const aside = within(screen.getByRole('complementary', { name: 'Penyedia dan tindakan' }));
    await user.click(aside.getByRole('button', { name: 'Beri ulasan untuk Deni Setiawan' }));
    const dialog = screen.getByRole('dialog', { name: 'Beri Ulasan' });
    expect(within(dialog).getByRole('img', { name: 'Foto Deni Setiawan' })).toHaveAttribute(
      'src',
      'https://res.cloudinary.test/deni.webp',
    );
    await user.click(within(dialog).getByRole('radio', { name: '5 bintang, Sangat Baik' }));
    await user.type(within(dialog).getByLabelText(/ceritakan pengalaman/i), 'Sangat memuaskan!');
    await user.click(within(dialog).getByRole('button', { name: 'Kirim Ulasan' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Pesanan ini sudah diberi ulasan.',
    );

    // Sukses kirim ulasan.
    fakeApi.reviewError = null;
    await user.click(within(dialog).getByRole('button', { name: 'Kirim Ulasan' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/ulasan anda untuk deni setiawan/i);
    expect(
      fakeApi.calls.some(
        (c) =>
          c.method === 'POST' &&
          c.path === '/bookings/22222222-2222-4222-8222-222222222205/reviews' &&
          c.body?.rating === 5 &&
          c.body?.comment === 'Sangat memuaskan!',
      ),
    ).toBe(true);
    expect(screen.queryByRole('button', { name: /beri ulasan/i })).not.toBeInTheDocument();
  });

  it('rating penyedia di kartu samping langsung segar setelah ulasan terkirim', async () => {
    const user = userEvent.setup();
    fakeApi.bookings = [
      apiBooking({
        id: '22222222-2222-4222-8222-222222222207',
        code: 'DJC-0007',
        status: 'completed',
        can_review: true,
        allowed_actions: ['review'],
        provider: {
          ...apiBooking().provider,
          display_name: 'Deni Setiawan',
          rating_avg: 5,
          rating_count: 1,
          phone: null,
          address_detail: null,
        },
      }),
    ];

    renderAt('/bookings/DJC-0007', backendCustomer);
    const aside = within(
      await screen.findByRole('complementary', { name: 'Penyedia dan tindakan' }),
    );
    expect(aside.getByText('(1 ulasan)')).toBeInTheDocument();

    await user.click(aside.getByRole('button', { name: 'Beri ulasan untuk Deni Setiawan' }));
    const dialog = screen.getByRole('dialog', { name: 'Beri Ulasan' });
    await user.click(within(dialog).getByRole('radio', { name: '4 bintang, Baik' }));
    await user.click(within(dialog).getByRole('button', { name: 'Kirim Ulasan' }));

    expect(await aside.findByText('(2 ulasan)')).toBeInTheDocument();
    expect(aside.getByText('4,5')).toBeInTheDocument();
  });

  it('selesai otomatis oleh sistem menampilkan keterangan otomatis di banner dan alasan di riwayat', async () => {
    fakeApi.bookings = [
      apiBooking({
        id: '22222222-2222-4222-8222-222222222206',
        code: 'DJC-0006',
        status: 'completed',
        can_review: true,
        allowed_actions: ['review'],
        completed_at: '2026-11-29T05:00:00.000Z',
        history: [
          {
            from_status: null,
            to_status: 'pending_payment',
            changed_by_role: 'customer',
            reason: null,
            created_at: '2026-11-25T03:00:00.000Z',
          },
          {
            from_status: 'pending_payment',
            to_status: 'paid',
            changed_by_role: 'system',
            reason: null,
            created_at: '2026-11-25T03:10:00.000Z',
          },
          {
            from_status: 'paid',
            to_status: 'in_progress',
            changed_by_role: 'provider',
            reason: null,
            created_at: '2026-11-28T03:00:00.000Z',
          },
          {
            from_status: 'in_progress',
            to_status: 'completed',
            changed_by_role: null,
            reason: 'Dikonfirmasi otomatis setelah batas konfirmasi.',
            created_at: '2026-11-29T05:00:00.000Z',
          },
        ],
      }),
    ];

    renderAt('/bookings/DJC-0006', backendCustomer);
    expect(await screen.findByLabelText('Status pesanan')).toHaveTextContent(
      /dikonfirmasi otomatis oleh sistem pada .* wib karena batas konfirmasi 24 jam terlewat\./i,
    );
    const history = within(screen.getByRole('region', { name: 'Riwayat Status' }));
    expect(
      history.getByText('Dikonfirmasi otomatis setelah batas konfirmasi.'),
    ).toBeInTheDocument();
  });

  it('kedaluwarsa karena pembayaran gagal berlabel dan berjudul Pembayaran gagal', async () => {
    fakeApi.bookings = [
      apiBooking({
        id: '22222222-2222-4222-8222-222222222207',
        code: 'DJC-0007',
        status: 'expired',
        provider: { ...apiBooking().provider, phone: null, address_detail: null },
        payment: { due_at: PAST_DUE, paid_at: null, refunded_at: null, pay_url: null },
        status_reason: 'Pembayaran gagal.',
        allowed_actions: [],
        history: [
          {
            from_status: null,
            to_status: 'pending_payment',
            changed_by_role: 'customer',
            reason: null,
            created_at: '2026-11-25T03:00:00.000Z',
          },
          {
            from_status: 'pending_payment',
            to_status: 'expired',
            changed_by_role: 'system',
            reason: 'Pembayaran gagal.',
            created_at: '2026-11-25T03:05:00.000Z',
          },
        ],
      }),
    ];

    renderAt('/bookings/DJC-0007', backendCustomer);
    const banner = await screen.findByLabelText('Status pesanan');
    expect(banner).toHaveTextContent('Pembayaran gagal');
    expect(banner).toHaveTextContent(
      'Pembayaran tidak berhasil. Jadwal sudah dilepas; kamu bisa memesan ulang.',
    );
    expect(screen.queryByText('Pembayaran kedaluwarsa')).not.toBeInTheDocument();
  });

  it('menampilkan alamat layanan dari lokasi pesanan', async () => {
    fakeApi.bookings = [
      apiBooking({
        service_mode: 'at_customer',
        location: {
          area: 'Cimahi Tengah',
          address: 'Jl. Kebon Kopi No. 12',
          lat: -6.872,
          lng: 107.542,
          navigation_url: null,
        },
      }),
    ];

    renderAt('/bookings/DJC-0002', backendCustomer);
    const serviceSection = within(await screen.findByRole('region', { name: 'Rincian Layanan' }));
    expect(serviceSection.getByText('Alamat layanan')).toBeInTheDocument();
    expect(serviceSection.getByText('Jl. Kebon Kopi No. 12')).toBeInTheDocument();
  });

  it('banner dibayar tidak menyebut alamat penyedia bila tidak ada', async () => {
    fakeApi.bookings = [
      apiBooking({
        status: 'paid',
        provider: {
          ...apiBooking().provider,
          phone: '+6281234567891',
          address_detail: null,
        },
      }),
    ];

    renderAt('/bookings/DJC-0002', backendCustomer);
    const banner = await screen.findByLabelText('Status pesanan');
    expect(banner).toHaveTextContent('Kontak penyedia sudah bisa dilihat.');
    expect(banner).not.toHaveTextContent(/alamat penyedia/i);
  });
});
