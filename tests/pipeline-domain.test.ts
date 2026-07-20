import assert from 'node:assert/strict'
import test from 'node:test'
import { missingDependencies, resolvePipelineStatus, STAGE_DEPENDENCIES } from '../server/utils/pipeline-domain.ts'

test('pipeline status precedence covers every workflow state', () => {
  assert.equal(resolvePipelineStatus({ approved: true, ready: false, pendingStatus: 'running' }), 'approved')
  assert.equal(resolvePipelineStatus({ approved: false, ready: true, pendingStatus: 'needs_review' }), 'needs_review')
  assert.equal(resolvePipelineStatus({ approved: false, ready: true, pendingStatus: 'queued' }), 'generating')
  assert.equal(resolvePipelineStatus({ approved: false, ready: false, pendingStatus: 'running' }), 'generating')
  assert.equal(resolvePipelineStatus({ approved: false, ready: true }), 'ready')
  assert.equal(resolvePipelineStatus({ approved: false, ready: false }), 'blocked')
})

test('dependency matrix follows the approved Sprint 10 stage order', () => {
  assert.deepEqual(STAGE_DEPENDENCIES, {
    identity: ['assets'],
    scene: ['character', 'product', 'environment'],
    storyboard: ['scene'],
    audio: ['storyboard'],
    video: ['audio'],
    publish: ['video'],
  })
})

test('missing dependencies preserve matrix order and ignore unrelated approvals', () => {
  for (const required of Object.values(STAGE_DEPENDENCIES)) {
    assert.deepEqual(missingDependencies(required, []), [...required])
    assert.deepEqual(missingDependencies(required, [...required, 'unrelated']), [])
    if (required.length > 1) assert.deepEqual(missingDependencies(required, required.slice(1)), [required[0]])
  }
})
