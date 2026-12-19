import { expect, test } from 'bun:test'
import { parsePhoton, photonUrl } from './photon'

test('photonUrl meng-encode query dan memuat bbox Jatim', () => {
  const url = photonUrl('Pantai Boom & co')
  expect(url).toBe('https://photon.komoot.io/api/?q=Pantai+Boom+%26+co&limit=5&bbox=110.8%2C-8.9%2C114.7%2C-6.7')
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
