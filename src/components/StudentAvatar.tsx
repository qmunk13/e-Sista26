import React, { useState } from 'react';
import { X } from 'lucide-react';

interface StudentAvatarProps {
  name: string;
  photoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  clickable?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<StudentAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl'
};

export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  name,
  photoUrl,
  size = 'sm',
  clickable = true
}) => {
  const [imgError, setImgError] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const initials = (name || 'S')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('') || 'S';

  const hasPhoto = Boolean(photoUrl && !imgError);

  return (
    <>
      <div
        onClick={() => {
          if (clickable && hasPhoto) setPreviewOpen(true);
        }}
        title={hasPhoto && clickable ? `Lihat foto ${name}` : name}
        className={`relative shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center font-bold text-slate-700 select-none ${
          SIZE_CLASSES[size]
        } ${hasPhoto && clickable ? 'cursor-pointer hover:ring-2 hover:ring-blue-500 transition-all' : ''}`}
      >
        {hasPhoto ? (
          <img
            src={photoUrl}
            alt={`Foto ${name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="tracking-tight bg-gradient-to-br from-blue-50 to-slate-200 w-full h-full flex items-center justify-center text-blue-900">
            {initials}
          </span>
        )}
      </div>

      {previewOpen && hasPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 p-4 max-w-sm w-full shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-bold text-slate-900">{name}</p>
                <p className="text-xs text-slate-500">Foto Profil Peserta Didik</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 aspect-square">
              <img
                src={photoUrl}
                alt={`Foto ${name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
