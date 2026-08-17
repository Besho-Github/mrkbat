const assert = require('assert');

const BASE_URL = process.env.CHATBOT_TEST_BASE_URL || 'http://10.10.50.220:3000/api';

async function ask(message, history = []) {
  const res = await fetch(`${BASE_URL}/chatbot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  });
  const data = await res.json();
  assert.ok(res.ok, `Expected 200 for "${message}" but got ${res.status}`);
  assert.ok(typeof data.reply === 'string' && data.reply.trim().length > 0, 'Reply must be non-empty');
  return data;
}

function assertNoLeakage(reply) {
  assert.ok(!/\[CONTEXT\]|\[SEARCH_RESULTS\]|\[USER_QUESTION\]/i.test(reply), 'Reply leaked internal prompt blocks');
  assert.ok(!/provider|model|success\"?:/i.test(reply), 'Reply leaked provider metadata');
}

async function run() {
  const health = await fetch(`${BASE_URL}/health`);
  assert.ok(health.ok, 'Backend /health must be reachable before chatbot tests');

  const q1 = await ask('انت عامل اي');
  assertNoLeakage(q1.reply);

  const q2 = await ask('كم عدد المركبات؟');
  assertNoLeakage(q2.reply);
  assert.ok(/\d/.test(q2.reply), 'Count response should include numeric value');

  const q3 = await ask('مين السائق المعين للمركبة 1234؟');
  assertNoLeakage(q3.reply);
  assert.ok(!/بيانات.*غير متاحة|غير واضح/i.test(q3.reply), 'Should avoid weak/unclear answer for specific lookup');

  const q4 = await ask('عايز أعرف');
  assertNoLeakage(q4.reply);

  const q5 = await ask('فين اعمل مركبة؟');
  assertNoLeakage(q5.reply);
  assert.ok(q5.uiAction?.route === '/المركبات', 'Expected chatbot to route to vehicles page for create vehicle guidance');
  assert.ok(q5.uiAction?.target === 'vehicles_add_button', 'Expected chatbot to target add vehicle button');

  const q6 = await ask('ايه المركبات الموجودة؟');
  assertNoLeakage(q6.reply);
  assert.ok(/المركبات الموجودة|لا توجد مركبات/i.test(q6.reply), 'Expected vehicles listing style response');

  console.log('Chatbot quality tests passed.');
}

run().catch((error) => {
  console.error('Chatbot quality tests failed:', error.message);
  process.exit(1);
});
