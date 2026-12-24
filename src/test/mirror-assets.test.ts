/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('can decode every head, eye, jaw and finger mesh from the shipped mirror asset', () => {
  const bytes = readFileSync('xray-mirror/anatomy.bin')
  const metadata = JSON.parse(readFileSync('xray-mirror/geometry.json', 'utf8'))
  const names = new Set<string>()
  for (const { name, offV, offI, nv, ni } of metadata.meshes) {
    expect(offV + nv * 6).toBeLessThanOrEqual(bytes.length)
    expect(offI + ni * 2).toBeLessThanOrEqual(bytes.length)
    expect(ni % 3).toBe(0)
    const indices = new Uint16Array(bytes.buffer, bytes.byteOffset + offI, ni)
    expect(indices.every(index => index < nv)).toBe(true)
    names.add(name)
  }
  for (const name of ['eyes', 'jaw', 'skin', 'muscles', 'cerebrum', 'hindbrain', 'cranium', 'hand_palm']) {
    expect(names.has(name)).toBe(true)
  }
  for (const start of [1, 5, 9, 13, 17]) {
    for (let i = start; i < start + 3; i++) {
      expect(names.has('hand_b_' + i + '_' + (i + 1))).toBe(true)
    }
  }
  for (const landmark of [33, 133, 362, 263, 234, 454, 168, 2, 10]) {
    expect(metadata.fit[landmark]).toHaveLength(3)
  }
})
