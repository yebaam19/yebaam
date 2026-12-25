import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ProfilesContent } from './components/ProfilesContent'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('profiles')
  return { title: t('title'), description: t('description') }
}

export default function ProfilesPage() {
  return <ProfilesContent />
}
