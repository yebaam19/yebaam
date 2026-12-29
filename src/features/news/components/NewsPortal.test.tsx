import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { NewsArticle } from '../types'
import { NewsPortal } from './NewsPortal'

vi.mock('../server/news.server', () => ({ newsCoverUrl: (id: string | null) => id && '/' + id }))

const settings = { newsEnabled: true, adsEnabled: true, weatherEnabled: true, trendsEnabled: true, videosEnabled: true }
const section = { id: '1', slug: 'cultura', name: 'Cultura' }
const article: NewsArticle = {
  id: '1', slug: 'principal', title: 'Principal', excerpt: 'Resumen', section, scope: 'local',
  source: { id: 'source', name: 'Fuente', websiteUrl: null },
  author: { id: 'author', name: 'Autor', username: null, avatarUrl: null },
  isSponsored: false, aiDisclosure: false, isFeatured: true, coverCfImageId: 'cover', videoStreamUid: null,
  publishedAt: '2026-09-08T12:00:00Z', reactionCount: 2, commentCount: 1,
}
const props = { sections: [section], settings, articles: [article] }

it('shows one link to a lone story, even when it is also recommended', () => {
  render(<NewsPortal {...props} recommended={[article]} />)
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Principal' })).toHaveAttribute('href', '/noticias/principal')
  expect(screen.queryByText('Recomendado para ti')).toBeNull()
  expect(screen.queryByText('Más comentadas')).toBeNull()
  expect(screen.getByRole('link', { name: 'Publicar' })).toHaveAttribute('href', '/noticias/crear')
})

it('keeps distinct recommendations, real comment counts and sponsor disclosures', () => {
  const others = [0, 1, 2, 3, 4].map(count => ({
    ...article, id: 'item-' + count, slug: 'item-' + count, title: 'Nota ' + count, commentCount: count,
    isSponsored: count === 4, isFeatured: false, coverCfImageId: null,
  }))
  render(<NewsPortal {...props} articles={[...others, article]} recommended={[article, ...others,
    { ...article, id: 'extra', slug: 'extra', title: 'Otra noticia' },
  ]} />)
  const popular = within(screen.getByRole('complementary', { name: 'Más comentadas' }))
  expect(popular.getAllByRole('link')[0]).toHaveTextContent('#Publicidad · Nota 4')
  expect(popular.getByText('4 comentarios')).toBeVisible()
  expect(screen.getAllByText('Nota 2')).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Otra noticia' })).toHaveAttribute('href', '/noticias/extra')
  expect(screen.getByRole('heading', { name: 'Recomendado para ti' })).toBeVisible()
})

it('preserves the city and the other filter and allows clearing an empty selection', async () => {
  render(<NewsPortal {...props} articles={[]} cityName="Cali" basePath="/cities/cali/news"
    manageHref="/cities/cali/news/admin" activeScope="regional" availableScopes={['local', 'regional']}
    activeSection="cultura" settings={{ ...settings, weatherEnabled: false }} />)
  expect(screen.getByRole('link', { name: 'Portada' })).toHaveAttribute('href', '/cities/cali/news?alcance=regional')
  expect(screen.getByText('Limpiar filtros')).toHaveAttribute('href', '/cities/cali/news')
  expect(screen.getByRole('link', { name: 'Administrar fuentes' })).toHaveAttribute('href', '/cities/cali/news/admin')
  expect(screen.queryByRole('button', { name: 'Clima' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Alcance Regional' }))
  const local = await screen.findByRole('menuitem', { name: 'Local' })
  expect(local).toHaveAttribute('href', '/cities/cali/news?seccion=cultura&alcance=local')
  expect(screen.queryByRole('menuitem', { name: 'Nacional' })).toBeNull()
})

it('opens the weather search without assuming a city on the main page', async () => {
  render(<NewsPortal {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Clima' }))
  expect(await screen.findByLabelText('Clima por ciudad')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Consultar clima' })).toBeDisabled()
})

it('keeps a sponsored story readable without an image and hides disabled advertising', () => {
  render(<NewsPortal {...props} settings={{ ...settings, adsEnabled: false }}
    articles={[{ ...article, coverCfImageId: null, isSponsored: true }]}
    ads={[{ id: 'ad', advertiserName: 'Anunciante', headline: 'Anuncio', destinationUrl: '/', imageCfImageId: null }]} />)
  expect(screen.getByRole('link', { name: '#Publicidad · Principal' })).toHaveTextContent('#Publicidad')
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.queryByText('Anuncio')).toBeNull()
})
