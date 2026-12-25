'use client';

import { BriefcaseIcon } from '@/components/icons/heroicons-shim';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

interface ProfessionalProfileButtonProps {
  username: string;
  isOwnProfile: boolean;
  hasProfessionalProfile: boolean;
}

export default function ProfessionalProfileButton({
  username,
  isOwnProfile,
  hasProfessionalProfile,
}: ProfessionalProfileButtonProps) {
  const t = useTranslations('profile.actions');
  if (!isOwnProfile && !hasProfessionalProfile) return null;

  const href = (
    hasProfessionalProfile
      ? `/professional-profile/${username}`
      : '/professional-profile'
  ) as Route;

  const label = hasProfessionalProfile
    ? t('professionalProfile')
    : t('createProfessionalProfile');

  return (
    <Link
      href={href}
      prefetch={false}
      className="inline-flex min-h-8 items-center gap-2 text-sm font-medium text-green-800 underline-offset-4 hover:underline dark:text-green-400"
    >
      <BriefcaseIcon className="size-4 shrink-0" aria-hidden />
      {label}
    </Link>
  );
}
