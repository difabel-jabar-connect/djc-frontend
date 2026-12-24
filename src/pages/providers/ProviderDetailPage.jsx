import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/context/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useScrollOverflow } from '@/hooks/useScrollOverflow';
import { useProviderProfile } from '@/features/providers/useProviderProfile';
import { startOfDay, upcomingDays } from '@/features/booking/schedule';
import { buildServicesPath, PATHS } from '@/routes/paths';
import { ChevronRightIcon } from '@/components/ui/icons';
import ProfileHeader from './ProfileHeader';
import {
  AboutSection,
  PackagesSection,
  PortfolioSection,
  ReviewsSection,
  ScheduleSection,
  StatsSection,
} from './ProfileSections';
import ProfileSidebar from './ProfileSidebar';
import ProviderStatus from './ProviderStatus';
import './providerProfile.css';

const SECTION_LINKS = [
  { id: 'tentang', label: 'Tentang' },
  { id: 'layanan', label: 'Layanan' },
  { id: 'portofolio', label: 'Portofolio' },
  { id: 'jadwal', label: 'Jadwal' },
  { id: 'ulasan', label: 'Ulasan' },
  { id: 'lokasi', label: 'Lokasi' },
];

/** Halaman Profil Penyedia (FR-CUST-05). Data dari GET /providers/:id (backend). */
export default function ProviderDetailPage() {
  const { id } = useParams();
  const { status, profile, retry } = useProviderProfile(id);
  useDocumentTitle(
    profile
      ? `${profile.name} · Profil Penyedia`
      : status === 'notfound'
        ? 'Penyedia tidak ditemukan'
        : 'Profil Penyedia',
  );

  if (!profile) {
    return (
      <ProviderStatus
        status={status}
        onRetry={retry}
        notFoundLead="Profil yang Anda cari tidak tersedia atau sudah tidak aktif."
      />
    );
  }
  return <ProviderProfileView key={profile.id} profile={profile} />;
}

function ProviderProfileView({ profile }) {
  const { user } = useAuth();
  // Akun penyedia hanya melihat pratinjau: tidak ada tombol pesan (antar-penyedia tidak saling
  // membeli jasa).
  const canBook = user?.role !== 'provider';
  const [selectedDate, setSelectedDate] = useState('');
  const [activeSection, setActiveSection] = useState('tentang');
  const sectionTabsRef = useRef(null);
  useScrollOverflow(sectionTabsRef, activeSection);
  const days = upcomingDays(startOfDay(new Date()), profile.workDays);

  return (
    <>
      {canBook ? (
        <nav aria-label="Breadcrumb" className="container profile-breadcrumb">
          <ol className="breadcrumb breadcrumb--chevron">
            <li>
              <Link to={PATHS.home}>Beranda</Link>
            </li>
            <li aria-hidden="true">
              <ChevronRightIcon size={18} />
            </li>
            <li>
              <Link to={PATHS.services}>Cari Layanan</Link>
            </li>
            <li aria-hidden="true">
              <ChevronRightIcon size={18} />
            </li>
            <li>
              <Link to={buildServicesPath({ kategori: profile.categorySlug })}>
                {profile.categoryLabel}
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRightIcon size={18} />
            </li>
            <li aria-current="page">{profile.name}</li>
          </ol>
        </nav>
      ) : (
        <div className="container profile-breadcrumb">
          <p className="provider-preview-note" role="status">
            Pratinjau profil publik. Akun penyedia tidak dapat memesan jasa.{' '}
            <Link to={PATHS.providerDashboard}>Kembali ke Dasbor</Link>
          </p>
        </div>
      )}

      <ProfileHeader profile={profile} selectedDate={selectedDate} canBook={canBook} />

      <div className="container">
        <nav ref={sectionTabsRef} aria-label="Bagian profil" className="section-tabs">
          {SECTION_LINKS.filter(
            (link) => link.id !== 'portofolio' || (profile.portfolio?.length ?? 0) > 0,
          ).map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className="section-tabs__link"
              aria-current={activeSection === link.id ? 'true' : undefined}
              onClick={() => setActiveSection(link.id)}
            >
              {link.label}
              {link.id === 'ulasan' && (
                <span className="section-tabs__count">{profile.reviewCount}</span>
              )}
            </a>
          ))}
        </nav>
      </div>

      <div className="container profile-layout">
        <div className="profile-main">
          <AboutSection profile={profile} />
          <StatsSection profile={profile} />
          <ScheduleSection
            profile={profile}
            days={days}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            canBook={canBook}
          />
          <PackagesSection profile={profile} selectedDate={selectedDate} canBook={canBook} />
          <PortfolioSection profile={profile} />
          <ReviewsSection profile={profile} />
        </div>
        <ProfileSidebar profile={profile} />
      </div>
    </>
  );
}
