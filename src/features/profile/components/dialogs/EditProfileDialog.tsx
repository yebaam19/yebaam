'use client'

import coverPlaceholder from '@/images/brand/Background-1.png'
import Avatar from '@/ui/Avatar'
import ButtonPrimary from '@/ui/ButtonPrimary'
import ButtonSecondary from '@/ui/ButtonSecondary'
import Input from '@/ui/Input'
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from '@headlessui/react'
import { ArrowsPointingOutIcon, CameraIcon, XMarkIcon } from '@/components/icons/heroicons-shim'
import Image from 'next/image'
import { Fragment } from 'react'
import { useTranslations } from 'next-intl'
import type { UserProfile } from '../../interfaces/profile.interfaces'
import { useEditProfileForm } from './useEditProfileForm'
import CoverRepositionEditor from './CoverRepositionEditor'
import { coverTransformStyle } from '../../utils/coverTransform'

interface EditProfileDialogProps {
  user: UserProfile
  open: boolean
  coverOnly?: boolean
  onOpenChange: (open: boolean) => void
}

export default function EditProfileDialog({ user, open, coverOnly = false, onOpenChange }: EditProfileDialogProps) {
  const t = useTranslations('profile.dialogs.editProfile')
  const common = useTranslations('common')
  const {
    firstName, setFirstName, secondName, setSecondName, lastName, setLastName, secondLastName, setSecondLastName,
    avatarPreview, coverPreview, coverOffsetX, setCoverOffsetX, coverOffsetY, setCoverOffsetY, coverZoom, setCoverZoom,
    isRepositioning, setIsRepositioning, isSubmitting, canSubmit, fullName, avatarInputRef, coverInputRef, handleAvatarChange, handleCoverChange, handleSubmit
  } = useEditProfileForm(user, onOpenChange, coverOnly)

  return (
    <Transition show={open} as={Fragment}>
      <Dialog onClose={onOpenChange} className="relative z-50">
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50" />
        </TransitionChild>

        <div className="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0 scale-95"
            enterTo="opacity-100 scale-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100 scale-100"
            leaveTo="opacity-0 scale-95"
          >
            <DialogPanel className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6 dark:bg-neutral-900">
              <div className="mb-6 flex items-center justify-between">
                <DialogTitle className="text-xl font-semibold">{coverOnly ? common('editCover') : t('title')}</DialogTitle>
                <button
                  type="button"
                  aria-label={common('close')}
                  onClick={() => onOpenChange(false)}
                  className="grid size-10 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="flex flex-col gap-6 lg:flex-row">
                  {!coverOnly && (
                    <div className="w-full space-y-3 lg:w-1/3">
                      <span className="text-sm font-medium">{t('avatarLabel')}</span>
                      <div className="relative">
                        <div className="relative mx-auto h-40 w-40">
                          <Avatar
                            src={avatarPreview || user.avatarUrl}
                            alt={fullName}
                            initials={fullName
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                            className="h-40 w-40"
                          />
                        </div>
                        <button
                          type="button"
                          aria-label={t('avatarLabel')}
                          onClick={() => avatarInputRef.current?.click()}
                          className="bg-primary hover:bg-primary/90 absolute right-1/2 bottom-2 translate-x-1/2 rounded-full p-2 text-white shadow-lg"
                        >
                          <CameraIcon className="h-5 w-5" />
                        </button>
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleAvatarChange}
                        />
                      </div>
                    </div>
                  )}

                  <div className={coverOnly ? 'w-full space-y-3' : 'w-full space-y-3 lg:w-2/3'}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{t('coverLabel')}</span>
                      {(coverPreview || user.coverPhotoUrl || user.coverUrl) && (
                        <button
                          type="button"
                          onClick={() => setIsRepositioning((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                        >
                          <ArrowsPointingOutIcon className="h-3.5 w-3.5" />
                          {isRepositioning ? t('coverDone') : t('coverReposition')}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      {isRepositioning ? (
                        <CoverRepositionEditor
                          src={coverPreview || user.coverPhotoUrl || user.coverUrl || coverPlaceholder.src}
                          alt={t('coverLabel')}
                          className="aspect-[16/5] h-auto!"
                          offsetX={coverOffsetX}
                          offsetY={coverOffsetY}
                          zoom={coverZoom}
                          onChange={({ offsetX, offsetY, zoom }) => {
                            setCoverOffsetX(offsetX)
                            setCoverOffsetY(offsetY)
                            setCoverZoom(zoom)
                          }}
                          onReset={() => {
                            setCoverOffsetX(50)
                            setCoverOffsetY(50)
                            setCoverZoom(100)
                          }}
                        />
                      ) : (
                        <div className="relative aspect-[16/5] w-full overflow-hidden rounded-xl">
                          <Image
                            src={coverPreview || user.coverPhotoUrl || user.coverUrl || coverPlaceholder}
                            alt={t('coverLabel')}
                            fill
                            sizes="(max-width: 1024px) 100vw, 600px"
                            className="object-cover"
                            style={coverTransformStyle({
                              offsetX: coverOffsetX,
                              offsetY: coverOffsetY,
                              zoom: coverZoom,
                            })}
                            unoptimized
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        aria-label={t('coverUploadTitle')}
                        onClick={() => coverInputRef.current?.click()}
                        className="bg-primary hover:bg-primary/90 absolute right-3 bottom-3 rounded-full p-2 text-white shadow-lg"
                        title={t('coverUploadTitle')}
                      >
                        <CameraIcon className="h-5 w-5" />
                      </button>
                      <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleCoverChange}
                      />
                    </div>
                  </div>
                </div>

                {!coverOnly && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label htmlFor="profile-firstName" className="mb-2 block text-sm font-medium">{t('firstNameLabel')}</label>
                      <Input
                        id="profile-firstName"
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder={t('firstNamePlaceholder')}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="profile-secondName" className="mb-2 block text-sm font-medium">{t('secondNameLabel')}</label>
                      <Input
                        id="profile-secondName"
                        type="text"
                        value={secondName}
                        onChange={(e) => setSecondName(e.target.value)}
                        placeholder={t('secondNamePlaceholder')}
                      />
                    </div>
                    <div>
                      <label htmlFor="profile-lastName" className="mb-2 block text-sm font-medium">{t('lastNameLabel')}</label>
                      <Input
                        id="profile-lastName"
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder={t('lastNamePlaceholder')}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="profile-secondLastName" className="mb-2 block text-sm font-medium">{t('secondLastNameLabel')}</label>
                      <Input
                        id="profile-secondLastName"
                        type="text"
                        value={secondLastName}
                        onChange={(e) => setSecondLastName(e.target.value)}
                        placeholder={t('secondLastNamePlaceholder')}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-3 pt-4">
                  <ButtonSecondary type="button" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                    {t('cancel')}
                  </ButtonSecondary>
                  <ButtonPrimary type="submit" disabled={!canSubmit}>
                    {isSubmitting ? t('saving') : t('save')}
                  </ButtonPrimary>
                </div>
              </form>
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </Transition>
  )
}
