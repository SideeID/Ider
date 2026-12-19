import { expect, test } from 'bun:test'
import { combinePhotonResults, parsePhoton, photonUrl, photonUrls, type Place } from './photon'

test('photonUrl meng-encode query dan memuat bbox Jatim', () => {
  const url = photonUrl('Pantai Boom & co')
  expect(url).toBe('https://photon.komoot.io/api/?q=Pantai+Boom+%26+co&limit=5&bbox=110.8%2C-8.9%2C114.7%2C-6.7')
})

test('photonUrls mencari di setiap grup wilayah yang didukung', () => {
  const urls = photonUrls('Sulawesi')
  expect(urls).toHaveLength(2)
  const bbox = new URL(urls[1]!).searchParams.get('bbox')?.split(',').map(Number)
  expect(bbox).toEqual([116.3, -8, 127.8, 5.8])
})

test('parsePhoton: label nama + kota, fitur tanpa geometri dibuang', () => {
  const json = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', geometry: { type: 'Point', coordinates: [114.3794, -8.1925] },
        properties: { name: 'Pantai Boom', city: 'Banyuwangi', state: 'Jawa Timur' } },
      { type: 'Feature', properties: { name: 'Rusak' } },
    ],
  }
  expect(parsePhoton(json)).toEqual([{ label: 'Pantai Boom, Banyuwangi', point: [114.3794, -8.1925] }])
  expect(parsePhoton(null)).toEqual([])
})

test('parsePhoton menerima titik di bbox dan membuang titik di luarnya', () => {
  const json = {
    features: [
      { geometry: { coordinates: [119.5405, -2.0214] }, properties: { name: 'Mamuju Tengah' } },
      { geometry: { coordinates: [124.84, 1.49] }, properties: { name: 'Manado' } },
      { geometry: { coordinates: [120.0, 3.0] }, properties: { name: 'Di luar bbox provinsi' } },
    ],
  }
  expect(parsePhoton(json).map((place) => place.label)).toEqual(['Mamuju Tengah', 'Manado'])
})

test('combinePhotonResults mempertahankan hasil sukses saat pencarian wilayah lain gagal', () => {
  const place: Place = { label: 'Mamuju', point: [118.97, -3.54] }
  const result = combinePhotonResults([
    { status: 'fulfilled', value: [place] },
    { status: 'rejected', reason: new Error('Photon unavailable') },
  ])
  expect(result).toEqual({ places: [place], failed: false })
})

test('combinePhotonResults menandai gagal hanya jika semua pencarian gagal', () => {
  const result = combinePhotonResults([
    { status: 'rejected', reason: new Error('Photon unavailable') },
    { status: 'rejected', reason: new Error('Photon unavailable') },
  ])
  expect(result).toEqual({ places: [], failed: true })
})
