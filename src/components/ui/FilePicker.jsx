import './FilePicker.css';

/** Input berkas berbahasa Indonesia dengan label luar untuk aksesibilitas dan cincin fokus. */
export default function FilePicker({
  id,
  accept,
  disabled = false,
  file = null,
  onChange,
  buttonLabel = 'Pilih berkas',
  inputRef,
}) {
  return (
    <div className="file-picker">
      <input
        ref={inputRef}
        type="file"
        id={id}
        className="file-picker__input"
        accept={accept}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.files?.[0] ?? null)}
      />
      <label htmlFor={id} className="file-picker__button" aria-hidden="true">
        {buttonLabel}
      </label>
      <span className="file-picker__name">{file ? file.name : 'Belum ada berkas dipilih'}</span>
    </div>
  );
}
