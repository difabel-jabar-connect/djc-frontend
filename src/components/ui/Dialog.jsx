import { useEffect, useRef } from 'react';
import { captureFocus, restoreFocus } from '@/lib/focus';
import './Dialog.css';

/**
 * Dialog modal berbasis `<dialog>` bawaan browser: fokus terkurung di dalam dialog,
 * latar belakang inert, dan Escape menutup dialog. Saat ditutup (atau dilepas dalam keadaan
 * terbuka), fokus kembali ke elemen yang membukanya.
 * `closeOnBackdrop={false}` untuk formulir: klik di luar kotak tidak menutup dialog.
 */
export default function Dialog({
  open,
  onClose,
  labelledBy,
  describedBy,
  role,
  className = '',
  closeOnBackdrop = true,
  children,
}) {
  const ref = useRef(null);
  const pressedBackdropRef = useRef(false);
  const returnFocusRef = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocusRef.current = captureFocus();
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      restoreFocus(returnFocusRef.current);
      returnFocusRef.current = null;
    }
  }, [open]);

  // Dialog dilepas selagi terbuka (mis. dirender bersyarat): fokus tetap dikembalikan.
  // Cek `dialog.isConnected` agar cleanup simulasi React StrictMode tidak menarik fokus keluar.
  useEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.isConnected) return;
      restoreFocus(returnFocusRef.current);
      returnFocusRef.current = null;
    };
  }, []);

  return (
    // Klik pada area latar (di luar kotak dialog) menutup dialog; tombol tutup & Escape
    // tetap jadi cara utama sehingga tidak perlu handler keyboard tambahan.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      className={`dialog ${className}`.trim()}
      role={role}
      aria-modal={role ? 'true' : undefined}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        // Seret pilihan teks dari dalam kotak lalu dilepas di latar bukan klik latar.
        pressedBackdropRef.current = event.target === ref.current;
      }}
      onClick={(event) => {
        if (closeOnBackdrop && pressedBackdropRef.current && event.target === ref.current) {
          onClose();
        }
      }}
    >
      {open && <div className="dialog__box">{children}</div>}
    </dialog>
  );
}
