// Brings the YouTube page up to date with the channel: every upload, newest
// first, into src/data/youtube.json (films and shorts apart), and a thumbnail
// for each new one into public/youtube-media. Videos taken down or made
// private come off the page, thumbnails and all.
//
//   node scripts/youtube.mjs
//
// Run weekly by .github/workflows/youtube.yml, which commits what changed
// and redeploys. Nothing to install: Node 20+ has fetch.
//
// It reads the public pages youtube.com serves anyone, so needs no API key.
// If they come back in a shape it doesn't know, or with far fewer videos than
// before, it stops without writing anything, so the page keeps what it has.
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const CHANNEL_ID = 'UC18HaHAUtUmZtCqotzQ_tDQ'
// A channel's uploads, as a playlist: its id with UC swapped for UU.
const UPLOADS = `https://www.youtube.com/playlist?list=UU${CHANNEL_ID.slice(2)}`

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const DATA = path.join(root, 'src/data/youtube.json')
const MEDIA = path.join(root, 'public/youtube-media')
// Not videos: the channel's banner and picture.
const KEEP = new Set(['banner.jpg', 'avatar.jpg'])

const headers = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en',
  // Past the cookie-consent page YouTube shows some places.
  Cookie: 'SOCS=CAI; CONSENT=YES+1',
}

async function get(url, init = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { ...init, headers: { ...headers, ...init.headers } })
      if (res.ok || res.status < 500 || attempt === 3) return res
    } catch (e) {
      if (attempt === 3) throw e
    }
    await new Promise((r) => setTimeout(r, 2000 * attempt))
  }
}

function* walk(o, key) {
  if (Array.isArray(o)) for (const v of o) yield* walk(v, key)
  else if (o && typeof o === 'object')
    for (const [k, v] of Object.entries(o)) {
      if (k === key) yield v
      yield* walk(v, key)
    }
}

const fail = (why) => {
  console.error(`youtube: ${why}. Nothing changed.`)
  process.exit(1)
}

// Hashtags off the end (and middle) of titles.
const clean = (title) => title.replace(/\s*#\S+/g, '').trim()

// Every upload on the channel, newest first: id, title and length. The
// playlist page holds 100; past that, the rest come a page at a time.
async function uploads() {
  const html = await (await get(UPLOADS)).text()
  const data = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)
  if (!data) fail('the uploads page had no video data in it')
  const version = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1]
  const found = []
  const read = (page) => {
    for (const l of walk(page, 'lockupViewModel')) {
      const meta = l.metadata?.lockupMetadataViewModel
      const badge = [...walk(l.contentImage, 'thumbnailBadgeViewModel')][0]
      if (l.contentId && meta?.title?.content) found.push({ id: l.contentId, title: clean(meta.title.content), length: badge?.text ?? '' })
    }
    return [...walk(page, 'continuationCommand')][0]?.token
  }
  let token = read(JSON.parse(data[1]))
  while (token && version) {
    const res = await get('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: version, hl: 'en' } }, continuation: token }),
    })
    if (!res.ok) fail(`couldn't load more of the uploads (${res.status})`)
    token = read(await res.json())
  }
  return found
}

// A new video's details: when it went up, and whether it's a short
// (youtube.com/shorts/<id> plays shorts and sends anything else elsewhere).
async function details(id) {
  const html = await (await get(`https://www.youtube.com/watch?v=${id}`)).text()
  const date = html.match(/"publishDate":"(\d{4}-\d{2}-\d{2})/)?.[1] ?? html.match(/"uploadDate":"(\d{4}-\d{2}-\d{2})/)?.[1]
  if (!date) fail(`couldn't find when ${id} went up`)
  const short = (await get(`https://www.youtube.com/shorts/${id}`, { redirect: 'manual' })).status === 200
  return { date, short }
}

// Its thumbnail: a short's upright one, a film's biggest.
async function thumbnail(id, short) {
  const sizes = short ? ['oardefault'] : ['maxresdefault', 'sddefault', 'hqdefault']
  for (const size of sizes) {
    const res = await get(`https://i.ytimg.com/vi/${id}/${size}.jpg`)
    if (res.ok) return Buffer.from(await res.arrayBuffer())
  }
  fail(`couldn't get a thumbnail for ${id}`)
}

const before = JSON.parse(await fs.readFile(DATA, 'utf8'))
const known = new Map([...before.films.map((v) => [v.id, { ...v, short: false }]), ...before.shorts.map((v) => [v.id, { ...v, short: true }])])

const listed = await uploads()
if (listed.length === 0) fail('found no videos on the channel')
if (listed.length < known.size / 2) fail(`found only ${listed.length} videos, where there were ${known.size}`)

const added = []
const all = []
for (const v of listed) {
  const old = known.get(v.id)
  if (old) {
    // Titles and lengths can change; dates and kinds don't.
    all.push({ ...old, title: v.title || old.title, length: v.length || old.length })
    continue
  }
  const { date, short } = await details(v.id)
  const file = path.join(MEDIA, `${v.id}.jpg`)
  await fs.writeFile(file, await thumbnail(v.id, short))
  added.push(v.title)
  all.push({ ...v, date, short })
}
all.sort((a, b) => b.date.localeCompare(a.date))

const strip = ({ id, title, date, length }) => ({ id, title, date, length })
const after = { films: all.filter((v) => !v.short).map(strip), shorts: all.filter((v) => v.short).map(strip) }
await fs.writeFile(DATA, JSON.stringify(after, null, 2) + '\n')

// Thumbnails of videos no longer on the channel.
const ids = new Set(all.map((v) => v.id))
const removed = []
for (const f of await fs.readdir(MEDIA)) {
  if (KEEP.has(f) || !f.endsWith('.jpg') || ids.has(f.slice(0, -4))) continue
  await fs.rm(path.join(MEDIA, f))
  removed.push(f.slice(0, -4))
}

console.log(`youtube: ${after.films.length} films, ${after.shorts.length} shorts.`)
for (const t of added) console.log(`  new: ${t}`)
for (const id of removed) console.log(`  gone: ${known.get(id)?.title ?? id}`)
