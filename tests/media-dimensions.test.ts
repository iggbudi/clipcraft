import assert from 'node:assert/strict'
import test from 'node:test'
import { aspectRatioMatches, readImageDimensions, readMp4Dimensions } from '../server/utils/media-dimensions.ts'
import { getVideoModelCapability } from '../server/utils/video-capabilities.ts'

test('reads PNG dimensions and validates supported aspect ratios', () => {
  const png = Buffer.alloc(24)
  png.set(Buffer.from([0x89, 0x50, 0x4e, 0x47]), 0)
  png.writeUInt32BE(720, 16)
  png.writeUInt32BE(1280, 20)
  const dimensions = readImageDimensions(png)
  assert.deepEqual(dimensions, { width: 720, height: 1280, displayWidth: 720, displayHeight: 1280 })
  assert.equal(aspectRatioMatches(dimensions!, '9:16'), true)
  assert.equal(aspectRatioMatches(dimensions!, '16:9'), false)
})

test('reads coded dimensions from an MP4 video sample entry', () => {
  const mp4 = Buffer.alloc(128)
  mp4.set(Buffer.from('....ftypisom'), 0)
  const codecOffset = 48
  mp4.set(Buffer.from('avc1'), codecOffset)
  mp4.writeUInt16BE(480, codecOffset + 28)
  mp4.writeUInt16BE(854, codecOffset + 30)
  const dimensions = readMp4Dimensions(mp4)
  assert.deepEqual(dimensions, { width: 480, height: 854, displayWidth: 480, displayHeight: 854 })
  assert.equal(aspectRatioMatches(dimensions!, '9:16'), true)
})

test('Grok 480p accepts its provider 400x736 frame without weakening other capabilities', () => {
  const dimensions = { displayWidth: 400, displayHeight: 736 }
  const grok = getVideoModelCapability('grok-imagine/image-to-video', true)
  const seedance = getVideoModelCapability('bytedance/seedance-2', true)
  assert.equal(aspectRatioMatches(dimensions, '9:16'), false)
  assert.equal(aspectRatioMatches(dimensions, '9:16', grok.aspectRatioTolerance['480p']), true)
  assert.equal(aspectRatioMatches(dimensions, '9:16', grok.aspectRatioTolerance['720p']), false)
  assert.equal(aspectRatioMatches(dimensions, '9:16', seedance.aspectRatioTolerance['480p']), false)
})

test('rejects the exact landscape dimensions produced by the faulty latest run', () => {
  assert.equal(aspectRatioMatches({ displayWidth: 1024, displayHeight: 768 }, '9:16'), false)
  assert.equal(aspectRatioMatches({ displayWidth: 640, displayHeight: 480 }, '9:16'), false)
})
