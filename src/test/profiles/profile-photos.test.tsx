import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { UserPhotos } from '@/features/profile/components/profile/UserPhotos';
import ProfilePhotosPreview from '@/features/profile/components/profile/ProfilePhotosPreview';
import { ProfilePhotoGallery, ProfilePicture } from '@/features/profile/components/profile/ProfilePhotoGallery';
import common from '../../../messages/es/common.json';
import profile from '../../../messages/es/profile.json';
import english from '../../../messages/en/common.json';

const { media, visible } = vi.hoisted(() => {
  const photos = ['one', 'two', 'three'].map((id, index) => ({
    id, url: `https://imagedelivery.net/test/${id}/public`,
    caption: index === 1 ? 'La montaña' : null,
    albumId: index === 1 ? undefined : 'album',
  }));
  return {
    media: {
      photos: [...photos, { id: 'missing', url: '' }],
      albums: [{ id: 'album', name: 'Viajes', photosCount: 2, videosCount: 0 }],
      fetchMyPhotos: vi.fn().mockResolvedValue(undefined),
      isLoadingPhotos: false,
    },
    visible: [photos[2]],
  };
});

vi.mock('@/features/auth/context/auth-context', () => ({ useAuth: () => ({ user: { id: 'owner' } }) }));
vi.mock('@/features/profile/hooks/useProfile', () => ({
  useUserPhotos: () => ({ photos: visible, isLoading: false }),
}));
vi.mock('@/features/profile/store/profile-media.store', () => ({
  useProfileMediaStore: Object.assign(
    (select?: (state: typeof media) => unknown) => select ? select(media) : media,
    { getState: () => media },
  ),
}));
vi.mock('@/features/profile/components/dialogs/CreateAlbumDialog', () => ({ default: () => null }));
vi.mock('@/features/profile/components/dialogs/UploadPhotoDialog', () => ({ default: () => null }));

function view(children: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={{ profile, common }}>
      {children}
    </NextIntlClientProvider>,
  );
}

function button(name: string | RegExp) {
  return screen.getByRole('button', { name });
}

describe('Profile photos', () => {
  it('opens the chosen full image, navigates in both directions and closes with Escape', async () => {
    view(<UserPhotos userId="owner" />);
    const thumbnail = button('Ver foto 2 de 3');
    expect(within(thumbnail).getByRole('img')).toHaveAttribute('src', 'https://imagedelivery.net/test/two/thumbnail');
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(thumbnail);
    const dialog = await screen.findByRole('dialog', { name: 'Foto 2 de 3' });
    const image = () => within(dialog).getByRole('img');
    expect(image()).toHaveAttribute('src', media.photos[1].url);
    expect(image()).toHaveAccessibleName('La montaña');
    fireEvent.click(button('Foto siguiente'));
    expect(image()).toHaveAttribute('src', media.photos[2].url);
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(image()).toHaveAttribute('src', media.photos[0].url);
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    expect(image()).toHaveAttribute('src', media.photos[2].url);
    fireEvent.click(button('Foto anterior'));
    expect(image()).toHaveAttribute('src', media.photos[1].url);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('stays inside the selected album on swipes and ignores vertical and multi-touch gestures', async () => {
    view(<UserPhotos userId="owner" />);
    fireEvent.click(button(/Viajes/));
    fireEvent.click(button('Ver foto 1 de 2'));
    const dialog = await screen.findByRole('dialog');
    const start = { clientX: 180, clientY: 100 };
    function swipe(touches: typeof start[], clientX: number, clientY: number) {
      fireEvent.touchStart(dialog, { touches });
      fireEvent.touchEnd(dialog, { changedTouches: [{ clientX, clientY }] });
    }
    swipe([start], 80, 300);
    swipe([start, start], 40, 100);
    expect(dialog).toHaveAccessibleName('Foto 1 de 2');
    swipe([start], 40, 105);
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', media.photos[2].url);
    swipe([start], 280, 95);
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', media.photos[0].url);
    fireEvent.click(button('Cerrar'));
    expect(button(profile.media.backToAlbums)).toBeEnabled();
  });

  it('only shows photos visible to a visitor and keeps a failed image retriable', async () => {
    view(<UserPhotos userId="other" />);
    expect(screen.queryByText(profile.media.uploadPhotos)).toBeNull();
    fireEvent.click(button('Ver foto 1 de 1'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: 'Foto siguiente' })).toBeNull();
    const image = within(dialog).getByRole('img');
    expect(image).toHaveAttribute('src', visible[0].url);
    fireEvent.error(image);
    expect(screen.getByRole('alert')).toHaveTextContent(common.photoViewer.failed);
    button(common.retry).focus();
    fireEvent.click(button(common.retry));
    expect(button(common.close)).toHaveFocus();
    const replacement = within(dialog).getByRole('img');
    expect(replacement).not.toBe(image);
    expect(replacement).toHaveAttribute('src', visible[0].url);
    fireEvent.load(replacement);
    expect(within(dialog).queryByRole('status')).toBeNull();
  });

  it('opens the sidebar preview in place and preserves the link to all photos', async () => {
    view(<ProfilePhotosPreview userId="other" username="ana" />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/ana?tab=fotos');
    fireEvent.click(button('Ver foto 1 de 1'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', visible[0].url);
  });

  it('shows the full avatar, leaves placeholders inert and preserves signed image URLs', async () => {
    const signed = 'https://imagedelivery.net/test/one/public?sig=example';
    view(
      <>
        <ProfilePicture label="Portada">Sin portada</ProfilePicture>
        <ProfilePicture label="Perfil" src="https://imagedelivery.net/test/two/thumbnail">Ana</ProfilePicture>
        <ProfilePhotoGallery photos={[{ id: 'signed', url: signed }]} />
      </>,
    );
    expect(screen.queryByRole('button', { name: 'Portada' })).toBeNull();
    fireEvent.click(button('Perfil'));
    const dialog = await screen.findByRole('dialog', { name: 'Perfil' });
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', media.photos[1].url);
    fireEvent.click(button('Cerrar'));
    fireEvent.click(button('Ver foto 1 de 1'));
    expect(within(await screen.findByRole('dialog')).getByRole('img')).toHaveAttribute('src', signed);
  });

  it('tracks the current photo by ID on refresh and stops showing it when removed', async () => {
    const gallery = (photos: typeof media.photos) => (
      <NextIntlClientProvider locale="en" messages={{ common: english }}>
        <ProfilePhotoGallery photos={photos} />
      </NextIntlClientProvider>
    );
    const { rerender } = render(gallery(visible));
    fireEvent.click(button('View photo 1 of 1'));
    await screen.findByRole('dialog');
    rerender(gallery([media.photos[0], ...visible]));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Photo 2 of 2');
    rerender(gallery([media.photos[0]]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
