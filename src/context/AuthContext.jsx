import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALLOW_OFFLINE_AUTH_FALLBACK } from '@/config/devFlags';
import { getMe, logout as logoutRequest } from '@/features/auth/authApi';
import { clearAuthRedirect } from '@/features/auth/redirect';
import { SESSION_STORAGE_KEY as STORAGE_KEY, toSessionUser } from '@/features/auth/session';
import { resetAddressBook } from '@/features/booking/addressBook';
import { isBackendId, resetChatSync } from '@/features/chat/chatSync';
import { AuthContext } from './useAuth';

function readStoredUser() {
  try {
    return toSessionUser(JSON.parse(sessionStorage.getItem(STORAGE_KEY)));
  } catch {
    return null;
  }
}

/**
 * Sesi pengguna di sisi klien. Token tetap di cookie HttpOnly (dikelola backend);
 * yang disimpan di sessionStorage hanya cache tampilan (nama, peran) dan diverifikasi
 * ulang terhadap `GET /auth/me` saat aplikasi dimuat (OWASP A01/A07).
 * `status` bernilai 'checking' selama tab baru menunggu GET /auth/me, lalu 'ready'.
 */
export function AuthProvider({ children, initialUser }) {
  const [user, setUser] = useState(() =>
    initialUser !== undefined ? toSessionUser(initialUser) : readStoredUser(),
  );
  // 'checking' = tab baru tanpa cache sesi & GET /auth/me belum selesai; 'ready' = UI boleh memutuskan navigasi.
  const [status, setStatus] = useState(initialUser !== undefined || user ? 'ready' : 'checking');
  const [signedOut, setSignedOut] = useState(false);
  const userIdRef = useRef(user?.id ?? null);
  const authVersionRef = useRef(0);
  const verifyControllerRef = useRef(null);

  // Verifikasi sesi cookie HttpOnly ke backend saat mount (tidak jalan saat unit test menyuntik initialUser).
  useEffect(() => {
    if (initialUser !== undefined) return undefined;
    const version = ++authVersionRef.current;
    const controller = new AbortController();
    verifyControllerRef.current = controller;
    let ignore = false;
    getMe({ signal: controller.signal })
      .then((data) => {
        if (ignore || authVersionRef.current !== version) return;
        const verified = toSessionUser(data?.user ?? data);
        if (verified) {
          userIdRef.current = verified.id ?? null;
          setUser(verified);
          setSignedOut(false);
          try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(verified));
          } catch {
            // abaikan
          }
        }
        setStatus('ready');
      })
      .catch((error) => {
        if (ignore || error?.name === 'AbortError' || authVersionRef.current !== version) return;
        // 401/403 dari server = cookie sudah habis atau sessionStorage dipalsukan → bersihkan sesi.
        if (error?.status === 401 || error?.status === 403) {
          userIdRef.current = null;
          setUser(null);
          setSignedOut(false);
          try {
            sessionStorage.removeItem(STORAGE_KEY);
          } catch {
            // abaikan
          }
          setStatus('ready');
          return;
        }
        // Saat backend tidak terjangkau di produksi, hapus cache sesi non-UUID agar akun demo palsu tidak bertahan.
        if (!ALLOW_OFFLINE_AUTH_FALLBACK && userIdRef.current && !isBackendId(userIdRef.current)) {
          userIdRef.current = null;
          setUser(null);
          try {
            sessionStorage.removeItem(STORAGE_KEY);
          } catch {
            // abaikan
          }
        }
        setStatus('ready');
      });
    return () => {
      ignore = true;
      controller.abort();
      if (verifyControllerRef.current === controller) verifyControllerRef.current = null;
    };
  }, [initialUser]);

  const signIn = useCallback((raw) => {
    authVersionRef.current += 1;
    verifyControllerRef.current?.abort();
    const next = toSessionUser(raw);
    // Masuk (bukan sekadar memperbarui profil): alamat dimuat ulang dengan sesi yang baru.
    if (next?.id !== userIdRef.current) {
      resetAddressBook();
      resetChatSync();
    }
    userIdRef.current = next?.id ?? null;
    setUser(next);
    setSignedOut(false);
    setStatus('ready');
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Penyimpanan diblokir (mis. mode privat) — sesi tetap berlaku sampai halaman dimuat ulang.
    }
    return next;
  }, []);

  const signOut = useCallback(async () => {
    authVersionRef.current += 1;
    verifyControllerRef.current?.abort();
    try {
      await logoutRequest();
    } catch {
      // Sesi tetap diakhiri di sisi klien walau server tidak merespons.
    }
    clearAuthRedirect();
    resetAddressBook();
    resetChatSync();
    userIdRef.current = null;
    setSignedOut(true);
    setUser(null);
    setStatus('ready');
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // abaikan
    }
  }, []);

  const value = useMemo(
    () => ({ user, status, signedOut, signIn, signOut }),
    [user, status, signedOut, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
