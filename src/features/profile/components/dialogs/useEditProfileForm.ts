import { useRef, useState } from 'react'
import type { UserProfile, UpdateProfileDTO } from '../../interfaces/profile.interfaces'
import { useProfileStore } from '../../store/profile.store'

export function useEditProfileForm(user: UserProfile, onOpenChange: (open: boolean) => void, coverOnly = false) {
  const [firstName, setFirstName] = useState(user.firstName || '')
  const [secondName, setSecondName] = useState(user.secondName || '')
  const [lastName, setLastName] = useState(user.lastName || '')
  const [secondLastName, setSecondLastName] = useState(user.secondLastName || '')
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverOffsetX, setCoverOffsetX] = useState<number>(user.coverOffsetX ?? 50)
  const [coverOffsetY, setCoverOffsetY] = useState<number>(user.coverOffsetY ?? 50)
  const [coverZoom, setCoverZoom] = useState<number>(user.coverZoom ?? 100)
  const [isRepositioning, setIsRepositioning] = useState(false)
  const [initialCover] = useState({
    x: user.coverOffsetX ?? 50,
    y: user.coverOffsetY ?? 50,
    z: user.coverZoom ?? 100,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateProfile = useProfileStore((state) => state.updateProfile)
  const uploadImage = useProfileStore((state) => state.uploadImage)

  const fullName = [user.firstName, user.secondName, user.lastName, user.secondLastName].filter(Boolean).join(' ')

  const avatarInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setAvatarFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setCoverFile(file)
      // Reset positioning + zoom for the freshly-uploaded image.
      setCoverOffsetX(50)
      setCoverOffsetY(50)
      setCoverZoom(100)
      setIsRepositioning(false)
      const reader = new FileReader()
      reader.onloadend = () => {
        setCoverPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const framingChanged = coverOffsetX !== initialCover.x ||
    coverOffsetY !== initialCover.y || coverZoom !== initialCover.z
  const canSubmit = !isSubmitting && (!coverOnly || Boolean(coverFile) || framingChanged)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setIsSubmitting(true)

    try {
      const updateData: UpdateProfileDTO = coverOnly ? {} : { firstName, secondName, lastName, secondLastName }
      if (framingChanged) {
        updateData.coverOffsetX = coverOffsetX
        updateData.coverOffsetY = coverOffsetY
        updateData.coverZoom = coverZoom
      }
      if (!coverOnly && avatarFile) updateData.avatarUrl = await uploadImage(avatarFile, 'avatar')
      if (coverFile) updateData.coverPhotoUrl = await uploadImage(coverFile, 'cover')

      await updateProfile(updateData)
      onOpenChange(false)
    } catch {
      // The store reports upload and save errors. Keep the form available for retry.
    } finally {
      setIsSubmitting(false)
    }
  }

  return {
    firstName,
    setFirstName,
    secondName,
    setSecondName,
    lastName,
    setLastName,
    secondLastName,
    setSecondLastName,
    avatarPreview,
    coverPreview,
    coverOffsetX,
    setCoverOffsetX,
    coverOffsetY,
    setCoverOffsetY,
    coverZoom,
    setCoverZoom,
    isRepositioning,
    setIsRepositioning,
    isSubmitting,
    canSubmit,
    fullName,
    avatarInputRef,
    coverInputRef,
    handleAvatarChange,
    handleCoverChange,
    handleSubmit
  }
}
