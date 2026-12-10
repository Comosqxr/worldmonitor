import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classifyFinancePanel as classify} from './finance-smoke-status.mjs';
test('distinguishes whole-panel HTTP errors from partial evidence', () => {
  assert.equal(classify({text:'HTTP 403'}),'REPORTED_ERROR');
  assert.equal(classify({text:'US GDP $100B\nEuro rates unavailable'}),'PARTIAL_REVIEW');
  assert.equal(classify({text:'US CPI N/A\nUnemployment 4%'}),'PARTIAL_REVIEW');
  assert.equal(classify({text:'Loading...'}),'PENDING');
  assert.equal(classify({text:'Yield 4.2%'}),'REVIEW');
  assert.equal(classify({text:'Yield 4.2%',deferred:true}),'NOT_READY');
});
