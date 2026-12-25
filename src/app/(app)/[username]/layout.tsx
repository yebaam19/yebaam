'use client'

import SocialHeader from '@/components/Header/SocialHeader'
import { useSidebar } from '@/components/sidebar/hooks/useSidebar'
import Sidebar from '@/components/sidebar/Sidebar'
import { useAuth } from '@/features/auth/context/auth-context'
import { useOptionalCurrentUser } from '@/features/auth/context/current-user.context'
import { cn } from '@/lib/utils'
import { useState } from 'react'

export default function UserProfileLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const hasSession = Boolean(useOptionalCurrentUser() ?? user)
  const { isCollapsed } = useSidebar()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen overflow-x-clip bg-gray-50 dark:bg-neutral-950">
      <SocialHeader onMobileMenuClick={() => setIsMobileSidebarOpen(true)} />

      <div className="flex min-w-0 max-w-full">
        {user && (
          <Sidebar
            user={user}
            isMobileOpen={isMobileSidebarOpen}
            onMobileClose={() => setIsMobileSidebarOpen(false)}
          />
        )}

        <main
          className={cn(
            'min-h-screen min-w-0 flex-1 pt-[calc(3.5rem+env(safe-area-inset-top,0px))] motion-safe:transition-[margin] motion-safe:duration-300',
            hasSession && (isCollapsed ? 'lg:ml-20' : 'lg:ml-64')
          )}
        >
          {children}
        </main>
      </div>
    </div>
  )
}
