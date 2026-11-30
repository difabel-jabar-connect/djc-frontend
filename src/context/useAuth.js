import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

/** Sesi pengguna: `{ user, status, signedOut, signIn, signOut }` (lihat <AuthProvider>). `status`: 'checking' | 'ready'. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus dipakai di dalam <AuthProvider>.');
  return context;
}
