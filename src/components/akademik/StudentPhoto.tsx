import React, { useState } from 'react';
import { getGoogleDriveDirectImageUrl } from '../../lib/utils';

export function resolveStudentPhoto(studentOrUrl: any): string {
  if (!studentOrUrl) return '';
  let raw = '';
  if (typeof studentOrUrl === 'string') {
    raw = studentOrUrl.trim();
  } else if (typeof studentOrUrl === 'object') {
    raw = String(
      studentOrUrl.fotoUrl ||
        studentOrUrl.pasFoto ||
        studentOrUrl.PasFoto ||
        studentOrUrl.Foto ||
        studentOrUrl.foto ||
        studentOrUrl.photoUrl ||
        studentOrUrl.photo ||
        studentOrUrl.avatar ||
        ''
    ).trim();
  }
  if (!raw || raw === '-' || raw === 'null' || raw === 'undefined') return '';
  if (raw.startsWith('data:image/') || raw.startsWith('/')) return raw;
  return getGoogleDriveDirectImageUrl(raw) || raw;
}

export interface StudentPhotoProps {
  student?: any;
  photoUrl?: string;
  fotoUrl?: string;
  name?: string;
  gender?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full' | 'custom';
  shape?: 'circle' | 'rounded' | 'square';
  className?: string;
  showBadge?: boolean;
  badgeText?: string;
  badgeColor?: string;
}

const SIZE_MAP: Record<NonNullable<StudentPhotoProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
  full: 'w-full h-full text-sm',
  custom: 'w-full h-full text-sm',
};

const SHAPE_MAP: Record<NonNullable<StudentPhotoProps['shape']>, string> = {
  circle: 'rounded-full',
  rounded: 'rounded-xl',
  square: 'rounded-md',
};

export default function StudentPhoto({
  student,
  photoUrl,
  fotoUrl,
  name,
  gender,
  size = 'md',
  shape = 'rounded',
  className = '',
  showBadge = false,
  badgeText = '★',
  badgeColor = 'bg-amber-500',
}: StudentPhotoProps) {
  const [failed, setFailed] = useState(false);

  const displayName = String(
    name || student?.name || student?.nama || student?.NamaLengkap || 'Siswa'
  ).trim();
  const displayGender = String(
    gender || student?.gender || student?.jenisKelamin || 'L'
  )
    .trim()
    .toUpperCase();

  const resolvedUrl =
    resolveStudentPhoto(photoUrl) ||
    resolveStudentPhoto(fotoUrl) ||
    resolveStudentPhoto(student);

  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'S';

  const bgGradient = displayGender.startsWith('P')
    ? 'from-pink-100 to-rose-200 text-rose-800'
    : 'from-blue-100 to-indigo-200 text-indigo-900';

  const showImg = Boolean(resolvedUrl && !failed);

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-slate-100 font-bold select-none ${
        SIZE_MAP[size]
      } ${SHAPE_MAP[shape]} ${className}`}
      title={displayName}
    >
      {showImg ? (
        <img
          src={resolvedUrl}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span
          className={`w-full h-full flex items-center justify-center bg-gradient-to-br ${bgGradient} tracking-tight`}
        >
          {initials}
        </span>
      )}

      {showBadge && (
        <span
          className={`absolute -top-1 -right-1 w-4 h-4 rounded-full text-[9px] font-black text-white flex items-center justify-center shadow-xs border border-white ${badgeColor}`}
        >
          {badgeText}
        </span>
      )}
    </div>
  );
}
