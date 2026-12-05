import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app';
import { ServerDB } from '../src/db';

let server: http.Server;
let baseUrl: string;

test.before(async () => {
  await ServerDB.connectAndVerify();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr !== 'string') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

test.after(async () => {
  await ServerDB.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('GET /health mengembalikan status healthy', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string };
  assert.equal(body.status, 'healthy');
});

test('GET /api/costumes mengembalikan daftar busana adat', async () => {
  const res = await fetch(`${baseUrl}/api/costumes`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { success: boolean; data: unknown[] };
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.data));
  assert.ok(body.data.length > 0);
});

test('GET /api/admin/analytics ditolak (401) tanpa login admin', async () => {
  const res = await fetch(`${baseUrl}/api/admin/analytics`);
  assert.equal(res.status, 401);
});

test('POST /api/auth/login admin berhasil dan bisa akses /api/admin/analytics', async () => {
  const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@sriwedari.id', password: 'rahasia123' }),
  });
  assert.equal(loginRes.status, 200);
  const loginData = (await loginRes.json()) as { success: boolean; token: string };
  assert.equal(loginData.success, true);
  assert.ok(loginData.token);

  const analyticsRes = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(analyticsRes.status, 200);
  const analyticsBody = (await analyticsRes.json()) as { success: boolean; data: { totalCostumes: number } };
  assert.equal(analyticsBody.success, true);
  assert.ok(analyticsBody.data.totalCostumes > 0);

  const adminAiRes = await fetch(`${baseUrl}/api/admin/ai/assistant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginData.token}`,
    },
    body: JSON.stringify({ mode: 'brief', contextRoute: '/admin/dashboard' }),
  });
  assert.equal(adminAiRes.status, 200);
  const adminAiBody = (await adminAiRes.json()) as {
    success: boolean;
    data: { persona: string; reply: string; highlights: unknown[]; actions: unknown[] };
  };
  assert.equal(adminAiBody.success, true);
  assert.equal(adminAiBody.data.persona, 'Kurator Sriwedari AI');
  assert.ok(adminAiBody.data.reply.length > 10);
  assert.ok(Array.isArray(adminAiBody.data.highlights));
  assert.ok(Array.isArray(adminAiBody.data.actions));
});

test('POST /api/user/ai/assistant memvalidasi input kosong (400) dan menjawab pertanyaan budaya (200)', async () => {
  const badRes = await fetch(`${baseUrl}/api/user/ai/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: '   ' }),
  });
  assert.equal(badRes.status, 400);

  const okRes = await fetch(`${baseUrl}/api/user/ai/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Rekomendasikan busana adat Jawa yang stoknya tersedia',
      contextRoute: '/kostum',
    }),
  });
  assert.equal(okRes.status, 200);
  const body = (await okRes.json()) as {
    success: boolean;
    data: { persona: string; reply: string; recommendations: unknown[]; followUps: unknown[] };
  };
  assert.equal(body.success, true);
  assert.equal(body.data.persona, 'Empu Sriwedari AI');
  assert.ok(body.data.reply.length > 10);
  assert.ok(Array.isArray(body.data.recommendations));
  assert.ok(Array.isArray(body.data.followUps));
});

test('POST /api/user/ai/assistant menjawab konten lengkap portal user & personalisasi user login', async () => {
  const userLoginRes = await fetch(`${baseUrl}/api/user/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'oliv@example.com', password: 'rahasia123' }),
  });
  assert.equal(userLoginRes.status, 200);
  const loginData = (await userLoginRes.json()) as { success: boolean; token: string };
  assert.ok(loginData.token);

  const historyRes = await fetch(`${baseUrl}/api/user/ai/assistant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginData.token}`,
    },
    body: JSON.stringify({
      message: 'Ceritakan sejarah Taman Sriwedari 1899 dan Dewan Kurator serta status tiket saya',
      contextRoute: '/tentang/sejarah',
    }),
  });
  assert.equal(historyRes.status, 200);
  const historyBody = (await historyRes.json()) as {
    success: boolean;
    data: { reply: string; recommendations: Array<{ route: string }> };
  };
  assert.equal(historyBody.success, true);
  assert.ok(historyBody.data.reply.length > 20);
  assert.ok(Array.isArray(historyBody.data.recommendations));
});

test('POST /api/admin/ai/assistant ditolak (401) tanpa login admin', async () => {
  const res = await fetch(`${baseUrl}/api/admin/ai/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'brief' }),
  });
  assert.equal(res.status, 401);
});
