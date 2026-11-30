import assert from 'node:assert/strict'
import test from 'node:test'
import { scrollOverflowState } from '../lib/scroll-overflow.mjs'

test('scroll overflow state names the hidden edges', () => {
  assert.equal(scrollOverflowState({ scrollTop: 0, scrollHeight: 60, clientHeight: 60 }), 'none', 'fitting text has no fade')
  assert.equal(scrollOverflowState({ scrollTop: 0, scrollHeight: 60.5, clientHeight: 60 }), 'none', 'subpixel rounding is not overflow')
  assert.equal(scrollOverflowState({ scrollTop: 0, scrollHeight: 200, clientHeight: 60 }), 'start', 'more text below the top')
  assert.equal(scrollOverflowState({ scrollTop: 70, scrollHeight: 200, clientHeight: 60 }), 'middle', 'text hidden on both edges')
  assert.equal(scrollOverflowState({ scrollTop: 140, scrollHeight: 200, clientHeight: 60 }), 'end', 'the last line is fully shown')
  assert.equal(scrollOverflowState({ scrollTop: 139.5, scrollHeight: 200, clientHeight: 60 }), 'end', 'fractional scroll ends count as the end')
})
