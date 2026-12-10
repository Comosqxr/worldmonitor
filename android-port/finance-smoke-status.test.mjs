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
test('classifies actual Android error messages without counting retry timers as observations', () => {
  for(const text of ['Request failed with status 403\nRetrying... (30s)','AAII sentiment data unavailable\nRetrying... (103s)','Storage registry error\nRetrying... (15s)','Sanctions data unavailable.']) assert.equal(classify({text}),'REPORTED_ERROR');
  assert.equal(classify({text:'HORMUZ\n—\nEU GAS\n—\nBRENT\n—\nDay 290'}),'PARTIAL_REVIEW');
  assert.equal(classify({text:'Chokepoints\nShipping Rates\nChokepoint data loading...'}),'PENDING');
  assert.equal(classify({text:'Public source\nGDP 4.1%\nPartial coverage: annual only'}),'PARTIAL_REVIEW');
});
