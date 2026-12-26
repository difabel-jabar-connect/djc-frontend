import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PATHS, buildProviderPath } from '@/routes/paths';
import { formatRating } from '@/lib/format';
import { usePublicProviders } from '@/features/search/useProviderSearch';
import SectionHeader from '@/pages/home/SectionHeader';
import { StatusBadge } from '@/pages/customer/BookingParts';
import { SAMPLE_PLATFORM_INFO } from '@/features/admin/settingsData';
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  ClockIcon,
  CompassIcon,
  ContrastIcon,
  DevicesIcon,
  FilterIcon,
  GraduationIcon,
  HeartIcon,
  HelpCircleIcon,
  ImageIcon,
  InfoIcon,
  KeyboardIcon,
  LayersIcon,
  LightbulbIcon,
  MailIcon,
  MapFoldIcon,
  MapPinIcon,
  PersonIcon,
  PhoneIcon,
  PointerClickIcon,
  QuoteOutlineIcon,
  RotateCwIcon,
  SearchIcon,
  ShieldIcon,
  StarFilledIcon,
  StarOutlineIcon,
  TagIcon,
  TypeIcon,
  WalletIcon,
} from '@/components/ui/icons';
import { AboutServiceMap } from './AboutArt';
import TopoCanvas from '@/components/motif/TopoCanvas';
import { projectToShape } from '@/features/map/jabarShape';
import './about.css';

/** Titik lokasi di peta 3D hero — kota yang sama & posisi yang sama dengan pin di Beranda. */
const HERO_PINS = [
  { id: 'purwakarta', label: 'Purwakarta', lat: -6.5569, lng: 107.4431 },
  { id: 'bandung', label: 'Bandung', lat: -6.887, lng: 107.596 },
  { id: 'indramayu', label: 'Indramayu', lat: -6.3373, lng: 108.3258 },
  { id: 'cirebon', label: 'Cirebon', lat: -6.7063, lng: 108.557 },
  { id: 'tasikmalaya', label: 'Tasikmalaya', lat: -7.3274, lng: 108.2207 },
].map(({ lat, lng, ...pin }) => ({ ...pin, ...projectToShape(lat, lng) }));

const BEFORE = [
  { label: 'Jenis layanan', icon: LayersIcon },
  { label: 'Profil penyedia', icon: PersonIcon },
  { label: 'Harga layanan', icon: TagIcon },
  { label: 'Lokasi penyedia', icon: MapPinIcon },
  { label: 'Jadwal & ketersediaan', icon: CalendarIcon },
  { label: 'Cara memesan', icon: ClipboardCheckIcon },
  { label: 'Ulasan layanan', icon: StarOutlineIcon },
];

const VALUES = [
  {
    title: 'Mudah Digunakan',
    text: 'Alur sederhana dari mencari hingga memesan.',
    icon: PointerClickIcon,
  },
  {
    title: 'Inklusif',
    text: 'Bisa dipakai semua orang, termasuk penyandang disabilitas.',
    icon: HeartIcon,
  },
  {
    title: 'Berbasis Lokasi',
    text: 'Penyedia terdekat tampil langsung di peta.',
    icon: MapPinIcon,
  },
];

const FLOW = [
  {
    title: 'Cari',
    text: 'Temukan layanan berdasarkan nama, kategori, lokasi, atau penyedia.',
    icon: SearchIcon,
  },
  {
    title: 'Pilih Penyedia',
    text: 'Lihat profil, keterampilan, harga, dan rating.',
    icon: PersonIcon,
  },
  { title: 'Lihat Lokasi', text: 'Cek posisi penyedia di peta interaktif.', icon: MapFoldIcon },
  {
    title: 'Pesan',
    text: 'Pilih layanan, tanggal, waktu, dan alamat, lalu bayar.',
    icon: CalendarIcon,
  },
  {
    title: 'Layanan Berjalan',
    text: 'Penyedia mengerjakan pesanan sesuai jadwal hingga selesai.',
    icon: RotateCwIcon,
  },
  {
    title: 'Beri Ulasan',
    text: 'Nilai layanan dengan rating 1–5 dan komentar.',
    icon: StarOutlineIcon,
  },
];

const STATUS_FLOW = ['menunggu_bayar', 'dibayar', 'berjalan', 'selesai'];

const MAP_FEATURES = [
  {
    title: 'Marker lokasi penyedia',
    text: 'Setiap penyedia tampil sebagai pin di titik lokasinya.',
    icon: MapPinIcon,
  },
  {
    title: 'Info singkat saat pin diklik',
    text: 'Nama, layanan, dan rating muncul dalam popup.',
    icon: PointerClickIcon,
  },
  {
    title: 'Filter berdasarkan kategori',
    text: 'Tampilkan hanya layanan yang Anda butuhkan.',
    icon: FilterIcon,
  },
  {
    title: 'Langsung ke profil penyedia',
    text: 'Satu klik dari peta ke halaman profil.',
    icon: PersonIcon,
  },
];

const A11Y = [
  {
    title: 'Font mudah dibaca',
    text: 'Atkinson Hyperlegible (dirancang untuk low vision), minimal 16px.',
    icon: TypeIcon,
  },
  { title: 'Kontras warna cukup', text: 'Memenuhi rasio kontras WCAG AA.', icon: ContrastIcon },
  { title: 'Navigasi sederhana', text: 'Menu singkat dan konsisten.', icon: CompassIcon },
  { title: 'Label di setiap form', text: 'Setiap isian punya label terlihat.', icon: TagIcon },
  {
    title: 'Teks alternatif pada gambar',
    text: 'Gambar penting diberi deskripsi.',
    icon: ImageIcon,
  },
  {
    title: 'Navigasi dengan keyboard',
    text: 'Semua fitur bisa dipakai tanpa mouse.',
    icon: KeyboardIcon,
  },
  { title: 'Tampilan responsif', text: 'Nyaman di laptop, tablet, dan ponsel.', icon: DevicesIcon },
];

const PARTNERS = [
  {
    name: 'Alumni PPSGHD',
    text: 'Penyedia layanan: alumni yang menawarkan keterampilan mereka kepada masyarakat.',
    icon: GraduationIcon,
  },
  {
    name: 'UPTD PPSGHD Jawa Barat',
    text: 'Pembina dan pengelola: memverifikasi penyedia dan menjaga kualitas layanan.',
    icon: ShieldIcon,
  },
];

/** Gulir ke #anchor saat datang dari halaman lain (mis. tautan "Kontak" di footer). */
function useHashScroll() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    target.scrollIntoView?.({ block: 'start' });
    target.focus?.({ preventScroll: true });
  }, [hash]);
}

/** Halaman Tentang (desain difabel-jabar-connect-tentang). */
export default function AboutPage() {
  useDocumentTitle('Tentang');
  useHashScroll();
  const { status: providerStatus, providers } = usePublicProviders();
  const sampleProvider = providerStatus === 'success' ? (providers[0] ?? null) : null;

  return (
    <>
      {/* Hero */}
      <section className="about-hero" aria-labelledby="about-title">
        <div className="container about-hero__inner">
          <div className="about-hero__content">
            <h1 id="about-title" className="about-hero__title">
              Tentang Difabel Jabar Connect
            </h1>
            <p className="about-hero__lead">
              Kami menghubungkan keterampilan alumni penyandang disabilitas UPTD PPSGHD Jawa Barat
              dengan warga yang membutuhkan jasa mereka, lewat peta layanan berbasis lokasi.
            </p>
            <div>
              <Link to={PATHS.services} className="btn btn--primary btn--md">
                <SearchIcon />
                Cari Layanan
              </Link>
            </div>
          </div>
          <div className="about-hero__visual">
            <TopoCanvas pins={HERO_PINS} />
          </div>
        </div>
      </section>

      {/* Latar belakang */}
      <section className="home-section home-section--tinted" aria-labelledby="latar-title">
        <div className="container about-split">
          <div className="about-split__text">
            <SectionHeader id="latar-title" title="Keterampilan ada, akses belum" />
            <p className="about-lead">
              Alumni UPTD PPSGHD telah memiliki keterampilan dan siap melayani masyarakat. Namun,
              akses pasar mereka masih terbatas karena belum ada media yang menghubungkan penyedia
              jasa dengan calon pengguna.
            </p>
          </div>
          <div className="about-split__cards">
            <div className="about-card">
              <h3 id="sulit-title" className="about-card__title">
                Sebelumnya, masyarakat sulit menemukan:
              </h3>
              <ul className="about-checklist" aria-labelledby="sulit-title">
                {BEFORE.map(({ label, icon: Icon }) => (
                  <li key={label}>
                    <span className="about-icon" aria-hidden="true">
                      <Icon />
                    </span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="about-solution">
              <span className="about-solution__icon" aria-hidden="true">
                <LightbulbIcon size={24} />
              </span>
              <p>
                <strong>Solusinya:</strong> satu tempat untuk mencari, memesan, dan menilai layanan
                — lengkap dengan peta lokasi penyedia.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Tujuan */}
      <section className="home-section" aria-labelledby="tujuan-title">
        <div className="container about-goal">
          <h2 id="tujuan-title" className="section-title about-goal__title">
            Tujuan kami
          </h2>
          <figure className="about-goal__quote">
            <span className="about-goal__mark" aria-hidden="true">
              <QuoteOutlineIcon size={26} />
            </span>
            <blockquote>
              “Menghubungkan keterampilan alumni difabel dengan kebutuhan masyarakat melalui
              platform layanan digital yang mudah digunakan, inklusif, dan berbasis lokasi.”
            </blockquote>
          </figure>
          <ul className="about-values" aria-label="Nilai platform">
            {VALUES.map(({ title, text, icon: Icon }) => (
              <li key={title} className="about-card about-card--center">
                <span className="about-icon about-icon--lg" aria-hidden="true">
                  <Icon size={24} />
                </span>
                <div>
                  <h3 className="about-card__heading">{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Cara kerja */}
      <section className="home-section home-section--tinted" aria-labelledby="cara-title">
        <div className="container">
          <SectionHeader
            id="cara-title"
            align="center"
            title="Satu Alur dari Cari hingga Ulasan"
            description="Dari menemukan penyedia sampai memberi ulasan, semua langkah ada di satu platform."
          />
          <ol className="about-flow" aria-label="Alur penggunaan">
            {FLOW.map(({ title, text }, index) => (
              <li key={title} className="about-flow__step">
                <span className="about-flow__node" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="about-flow__body">
                  <h3 className="about-card__heading">
                    <span className="visually-hidden">Langkah {index + 1}: </span>
                    {title}
                  </h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="about-flow-notes">
            <div className="about-card">
              <h3 id="status-title" className="about-card__title">
                Status pesanan
              </h3>
              <ol className="about-status" aria-labelledby="status-title">
                {STATUS_FLOW.map((status, index) => (
                  <li key={status}>
                    <StatusBadge status={status} />
                    {index < STATUS_FLOW.length - 1 && (
                      <ChevronRightIcon
                        size={20}
                        strokeWidth={2.5}
                        className="about-status__arrow"
                      />
                    )}
                  </li>
                ))}
              </ol>
              <p className="about-note">
                <InfoIcon size={18} />
                Pesanan bisa dibatalkan sebelum dikerjakan. Bila sudah dibayar, dana dikembalikan
                penuh.
              </p>
            </div>
            <div className="about-card about-card--row">
              <span className="about-icon about-icon--lg" aria-hidden="true">
                <WalletIcon size={24} />
              </span>
              <p className="about-card__strong">
                Pembayaran lewat platform yang aman. Dana diteruskan ke penyedia setelah layanan
                selesai.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Peta layanan */}
      <section className="home-section" aria-labelledby="peta-title">
        <div className="container about-map">
          <figure className="about-map__figure">
            <div className="about-map__canvas">
              <AboutServiceMap />
              {sampleProvider && (
                <div className="about-map__popup">
                  <div className="about-map__popup-head">
                    <span
                      className="booking-avatar"
                      style={{
                        backgroundColor: sampleProvider.avatarColor,
                        '--avatar-size': '40px',
                      }}
                      aria-hidden="true"
                    >
                      {sampleProvider.initials}
                    </span>
                    <span>
                      <strong>{sampleProvider.name}</strong>
                      <span className="about-map__popup-meta">
                        {sampleProvider.category} ·{' '}
                        <StarFilledIcon size={14} className="text-star" />
                        <span className="visually-hidden">rating</span>
                        <strong>{formatRating(sampleProvider.rating)}</strong>
                      </span>
                    </span>
                  </div>
                  <Link
                    to={buildProviderPath(sampleProvider.id)}
                    aria-label={`Lihat detail ${sampleProvider.name}`}
                  >
                    Lihat detail →
                  </Link>
                </div>
              )}
            </div>
            <figcaption className="visually-hidden">
              Contoh peta layanan: titik penyedia di Bekasi, Bogor, Cimahi, Bandung, Cirebon, dan
              Tasikmalaya, dengan popup info penyedia.
            </figcaption>
          </figure>
          <div className="about-map__info">
            <SectionHeader
              id="peta-title"
              title="Lokasi adalah Inti Platform"
              description="Setiap penyedia ditampilkan sesuai titik lokasinya, sehingga Anda bisa menemukan layanan terdekat dengan mudah."
            />
            <ul className="about-features">
              {MAP_FEATURES.map(({ title, text, icon: Icon }) => (
                <li key={title}>
                  <span className="about-icon about-icon--md" aria-hidden="true">
                    <Icon size={22} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <span>{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="about-note about-note--sm">
              <MapFoldIcon size={16} />
              Peta menggunakan OpenStreetMap.
            </p>
          </div>
        </div>
      </section>

      {/* Aksesibilitas */}
      <section className="home-section home-section--tinted" aria-labelledby="akses-title">
        <div className="container">
          <SectionHeader
            id="akses-title"
            title="Dibuat bersama difabel"
            description="Aksesibilitas bukan fitur tambahan, melainkan bagian inti dari platform ini. Desain kami mengacu pada prinsip dasar WCAG."
          />
          <ul className="about-a11y">
            {A11Y.map(({ title, text, icon: Icon }) => (
              <li key={title} className="about-card">
                <span className="about-icon about-icon--lg" aria-hidden="true">
                  <Icon size={24} />
                </span>
                <div>
                  <h3 className="about-card__heading">{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
            <li className="about-card about-card--accent">
              <span className="about-icon about-icon--lg about-icon--navy" aria-hidden="true">
                <HelpCircleIcon size={24} />
              </span>
              <div>
                <h3 className="about-card__heading">Ada kendala akses?</h3>
                <a href="#kontak" className="link-arrow">
                  Hubungi kami
                  <ArrowRightIcon size={18} />
                </a>
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* Kolaborasi — juga tujuan tautan "Kontak" di footer */}
      <section
        id="kontak"
        tabIndex={-1}
        className="home-section about-partners-section"
        aria-labelledby="kolab-title"
      >
        <div className="container">
          <SectionHeader
            id="kolab-title"
            align="center"
            title="Bekerja Sama dengan"
            description="Platform ini lahir dari kolaborasi untuk membuka akses pasar bagi alumni difabel."
          />
          <ul className="about-partners">
            {PARTNERS.map(({ name, text, icon: Icon }) => (
              <li key={name} className="about-card about-card--row">
                <span className="about-partners__icon" aria-hidden="true">
                  <Icon size={30} />
                </span>
                <div>
                  <h3 className="about-partners__name">{name}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="about-card about-contact-card">
            <h3 className="about-partners__name">Kontak Pengelola &amp; Bantuan</h3>
            <p>
              Ada pertanyaan, kendala aksesibilitas, atau butuh bantuan terkait layanan? Hubungi tim
              pengelola UPTD PPSGHD Jawa Barat melalui saluran berikut:
            </p>
            <dl className="about-contact-grid">
              <div className="about-contact-item">
                <span className="about-icon about-icon--md" aria-hidden="true">
                  <MailIcon size={20} />
                </span>
                <div>
                  <dt>Email Bantuan</dt>
                  <dd>
                    <a href={`mailto:${SAMPLE_PLATFORM_INFO.email}`}>
                      {SAMPLE_PLATFORM_INFO.email}
                    </a>
                  </dd>
                </div>
              </div>
              <div className="about-contact-item">
                <span className="about-icon about-icon--md" aria-hidden="true">
                  <PhoneIcon size={20} />
                </span>
                <div>
                  <dt>WhatsApp / Telepon</dt>
                  <dd>
                    <a href={`tel:+62${SAMPLE_PLATFORM_INFO.phone}`}>
                      +62 {SAMPLE_PLATFORM_INFO.phone.replace(/^(\d{3})(\d{4})(\d+)$/, '$1-$2-$3')}
                    </a>
                  </dd>
                </div>
              </div>
              <div className="about-contact-item">
                <span className="about-icon about-icon--md" aria-hidden="true">
                  <ClockIcon size={20} />
                </span>
                <div>
                  <dt>Jam Layanan</dt>
                  <dd>{SAMPLE_PLATFORM_INFO.hours}</dd>
                </div>
              </div>
              <div className="about-contact-item">
                <span className="about-icon about-icon--md" aria-hidden="true">
                  <MapPinIcon size={20} />
                </span>
                <div>
                  <dt>Alamat Kantor</dt>
                  <dd>{SAMPLE_PLATFORM_INFO.address}</dd>
                </div>
              </div>
            </dl>
          </div>
          <div className="about-card about-card--row about-partners-note">
            <span className="about-icon about-icon--lg about-icon--navy" aria-hidden="true">
              <InfoIcon size={24} />
            </span>
            <div>
              <h3 className="about-partners__name">Cara Menjadi Mitra Penyedia Layanan</h3>
              <p>
                Akun mitra khusus bagi alumni UPTD PPSGHD Jawa Barat dan dibuat langsung oleh
                pengelola. Hubungi pengelola UPTD PPSGHD Jawa Barat dengan membawa data diri dan
                informasi keahlian Anda untuk verifikasi serta pembuatan akun mitra.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container about-cta-wrap" aria-labelledby="cta-title">
        <div className="about-cta">
          <h2 id="cta-title">Jawa Barat yang lebih inklusif</h2>
          <p>Temukan layanan dari alumni difabel di sekitar Anda, mudah, dekat, dan terpercaya.</p>
          <Link to={PATHS.services} className="btn btn--md about-cta__btn">
            <SearchIcon strokeWidth={2.25} />
            Cari Layanan
          </Link>
        </div>
      </section>
    </>
  );
}
