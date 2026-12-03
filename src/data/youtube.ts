// Shreyas's YouTube channel, for the YouTube page (src/components/YouTube.tsx).
// The videos themselves are in youtube.json, newest first, the long videos
// ('films') and the shorts apart, titles without their hashtags. That file
// and the thumbnails in public/youtube-media (`<id>.jpg`, 1280×720 for films,
// 405×720 for shorts, with the channel's banner and picture) are kept up to
// date by scripts/youtube.mjs, run weekly by .github/workflows/youtube.yml.
import videos from './youtube.json'

export type Video = { id: string; title: string; date: string; length: string }

const media = (file: string) => `${import.meta.env.BASE_URL}youtube-media/${file}`
export const thumb = (v: Video) => media(`${v.id}.jpg`)

export const channel = {
  name: 'shreyas venadan',
  handle: '@shreyasvenadan',
  url: 'https://www.youtube.com/@shreyasvenadan',
  tagline: 'my best attempt at documenting my life',
  banner: media('banner.jpg'),
  avatar: media('avatar.jpg'),
}

export const watch = (v: Video, short = false) => (short ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`)

export const films: Video[] = videos.films
export const shorts: Video[] = videos.shorts

// The film up in lights on the page's marquee, the one to watch first.
export const featured = films.find((v) => v.id === 'xZiSA45k0pU') ?? films[0]
