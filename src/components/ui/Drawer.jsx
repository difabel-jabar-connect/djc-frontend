import { useEffect, useRef } from 'react';
import { captureFocus, restoreFocus } from '@/lib/focus';
import './Drawer.css';

/**
 * Panel samping (drawer) berbasis `<dialog>` modal: fokus terkurung, latar inert,
 * Escape/klik latar menutup, fokus kembali ke pemicu. Isi tersusun dari
 * `.drawer__head`, `.drawer__body` (bergulir), dan `.drawer__foot` opsional.
 * `closeOnBackdrop={false}` untuk formulir panjang: klik di luar panel tidak menutupnya.
 */
export default function Drawer({
  open,
  onClose,
  labelledBy,
  describedBy,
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
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      className="drawer"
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
      {open && <div className="drawer__panel">{children}</div>}
    </dialog>
  );
}
