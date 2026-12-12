import Header from '@/components/Header/Header'
import { PlayerBar } from '@/features/music-archive/components/PlayerBar'
import { MusicMediaOverlay } from '@/features/music-archive/components/media/MusicMediaOverlay'
import { ApplicationLayout } from './application-layout'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ApplicationLayout header={<Header hasBorderBottom={false} />}>
        {children}
      </ApplicationLayout>
      {/* Keep playback outside the route-dependent page wrappers. */}
      <PlayerBar />
      <MusicMediaOverlay />
    </>
  )
}
