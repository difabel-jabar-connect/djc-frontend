import { useId, useRef, useState } from 'react';
import { CROP_VIEW_SIZE, MAX_ZOOM, MIN_ZOOM, clampCrop } from './avatarCropUtils';
import './AvatarCropper.css';

const KEYBOARD_STEP = 10;

/**
 * Editor posisi & zoom foto profil (geser dengan drag/sentuh atau tombol panah keyboard + slider zoom).
 */
export default function AvatarCropper({ src, alt, value, onChange, disabled = false }) {
  const id = useId();
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const dragRef = useRef(null);

  const crop = clampCrop(value, natural);
  const baseScale =
    natural.width && natural.height ? CROP_VIEW_SIZE / Math.min(natural.width, natural.height) : 1;
  const imgStyle =
    natural.width && natural.height
      ? {
          width: `${natural.width * baseScale * crop.zoom}px`,
          height: `${natural.height * baseScale * crop.zoom}px`,
          transform: `translate(calc(-50% + ${crop.x}px), calc(-50% + ${crop.y}px))`,
        }
      : {
          width: `${CROP_VIEW_SIZE * crop.zoom}px`,
          height: `${CROP_VIEW_SIZE * crop.zoom}px`,
          transform: `translate(calc(-50% + ${crop.x}px), calc(-50% + ${crop.y}px))`,
        };

  const apply = (next) => {
    onChange?.(clampCrop(next, natural));
  };

  const nudge = (dx, dy) => {
    if (disabled) return;
    apply({ x: crop.x + dx, y: crop.y + dy, zoom: crop.zoom });
  };

  const handlePointerDown = (event) => {
    if (disabled) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: crop.x,
      originY: crop.y,
    };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    apply({
      x: drag.originX + (event.clientX - drag.startX),
      y: drag.originY + (event.clientY - drag.startY),
      zoom: crop.zoom,
    });
  };

  const handlePointerUp = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    const moves = {
      ArrowLeft: [-KEYBOARD_STEP, 0],
      ArrowRight: [KEYBOARD_STEP, 0],
      ArrowUp: [0, -KEYBOARD_STEP],
      ArrowDown: [0, KEYBOARD_STEP],
    };
    const delta = moves[event.key];
    if (!delta) return;
    event.preventDefault();
    nudge(delta[0], delta[1]);
  };

  return (
    <div className="avatar-cropper">
      <div className="avatar-cropper__stage-wrap">
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
        <div
          className="avatar-cropper__stage"
          role="application"
          tabIndex={disabled ? -1 : 0}
          aria-label="Atur posisi foto profil. Geser dengan mouse, sentuhan, atau tombol panah keyboard."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
        >
          <img
            src={src}
            alt={alt || 'Pratinjau posisi foto profil'}
            className="avatar-cropper__img"
            style={imgStyle}
            draggable={false}
            onLoad={(event) => {
              const { naturalWidth, naturalHeight } = event.currentTarget;
              if (naturalWidth && naturalHeight) {
                const nextNat = { width: naturalWidth, height: naturalHeight };
                setNatural(nextNat);
                onChange?.(clampCrop(value, nextNat));
              }
            }}
          />
          <span className="avatar-cropper__ring" aria-hidden="true" />
        </div>
        <p className="field-hint avatar-cropper__hint">
          Geser foto agar wajah berada di tengah lingkaran, lalu atur perbesaran bila perlu.
        </p>
      </div>

      <div className="avatar-cropper__controls">
        <div className="avatar-cropper__zoom">
          <label htmlFor={`${id}-zoom`} className="form-label">
            Perbesaran ({Math.round(crop.zoom * 100)}%)
          </label>
          <input
            id={`${id}-zoom`}
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.05}
            value={crop.zoom}
            disabled={disabled}
            onChange={(event) => apply({ x: crop.x, y: crop.y, zoom: Number(event.target.value) })}
          />
        </div>

        <div className="avatar-cropper__nudge" role="group" aria-label="Geser posisi foto">
          <button
            type="button"
            className="dash-btn dash-btn--outline"
            disabled={disabled}
            onClick={() => nudge(0, -KEYBOARD_STEP)}
          >
            Atas
          </button>
          <button
            type="button"
            className="dash-btn dash-btn--outline"
            disabled={disabled}
            onClick={() => nudge(0, KEYBOARD_STEP)}
          >
            Bawah
          </button>
          <button
            type="button"
            className="dash-btn dash-btn--outline"
            disabled={disabled}
            onClick={() => nudge(-KEYBOARD_STEP, 0)}
          >
            Kiri
          </button>
          <button
            type="button"
            className="dash-btn dash-btn--outline"
            disabled={disabled}
            onClick={() => nudge(KEYBOARD_STEP, 0)}
          >
            Kanan
          </button>
          <button
            type="button"
            className="dash-btn dash-btn--outline"
            disabled={disabled}
            onClick={() => apply({ x: 0, y: 0, zoom: 1 })}
          >
            Reset posisi
          </button>
        </div>
      </div>
    </div>
  );
}
