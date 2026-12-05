import { env } from '../config/env';
import { ServerDB } from '../db';
import { logger } from '../logger';

export interface AiChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface UserAiRecommendation {
  type: 'costume' | 'gallery' | 'event';
  id: string;
  title: string;
  subtitle: string;
  reason: string;
  route: string;
}

export interface UserAiResponse {
  source: 'gemini' | 'fallback';
  model: string;
  persona: string;
  reply: string;
  recommendations: UserAiRecommendation[];
  followUps: string[];
}

export interface AdminAiHighlight {
  title: string;
  value: string;
  tone: 'info' | 'warning' | 'success';
}

export interface AdminAiAction {
  label: string;
  route: string;
  description: string;
}

export interface AdminAiResponse {
  source: 'gemini' | 'fallback';
  model: string;
  persona: string;
  reply: string;
  highlights: AdminAiHighlight[];
  actions: AdminAiAction[];
  followUps: string[];
}

interface RawGeminiUserPayload {
  reply?: unknown;
  recommendations?: Array<{
    type?: unknown;
    id?: unknown;
    reason?: unknown;
  }>;
  followUps?: unknown;
}

interface RawGeminiAdminPayload {
  reply?: unknown;
  highlights?: Array<{
    title?: unknown;
    value?: unknown;
    tone?: unknown;
  }>;
  actions?: Array<{
    label?: unknown;
    route?: unknown;
    description?: unknown;
  }>;
  followUps?: unknown;
}

const VALID_ADMIN_ROUTES: Record<string, string> = {
  '/admin/dashboard': 'Dasbor Analitik',
  '/admin/pesanan': 'Pesanan & QC Sewa',
  '/admin/loket': 'Kasir POS & Gate',
  '/admin/kunjungan': 'Rekap Pengunjung',
  '/admin/galeri': 'Koleksi Galeri Seni',
  '/admin/galeri/baru': 'Tambah Galeri Baru',
  '/admin/kategori': 'Kategori Tari',
  '/admin/kostum': 'Kostum & Mutasi Stok',
  '/admin/acara': 'Jadwal Pentas Wayang',
  '/admin/kupon': 'Kupon Diskon',
  '/admin/ulasan': 'Moderasi Ulasan',
  '/admin/pengguna': 'Kelola Pengguna',
  '/admin/audit': 'Audit Trail Keamanan',
  '/admin/pengaturan': 'Pengaturan Sanggar',
};

function sanitizeHistory(history?: AiChatTurn[]): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
  if (!Array.isArray(history)) return [];
  return history
    .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
    .slice(-6)
    .map((item) => ({
      role: item.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: item.text.trim().slice(0, 500) }],
    }));
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

async function callGeminiStructured<T>(
  apiKey: string,
  systemInstruction: string,
  history: AiChatTurn[] | undefined,
  userPrompt: string
): Promise<T | null> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return null;

  const contents = [
    ...sanitizeHistory(history),
    {
      role: 'user' as const,
      parts: [{ text: userPrompt }],
    },
  ];

  const requestBody = JSON.stringify({
    system_instruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      temperature: 0.45,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
      thinkingConfig: {
        thinkingBudget: 0,
      },
    },
  });

  const candidateModels = Array.from(
    new Set([env.GEMINI_MODEL, 'gemini-2.5-flash-lite'])
  );

  for (let attempt = 0; attempt < candidateModels.length; attempt += 1) {
    const modelName = candidateModels[attempt];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: requestBody,
        signal: AbortSignal.timeout(12_000),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        logger.warn(
          `Gemini model ${modelName} returned ${response.status}: ${errText.slice(0, 240)}`
        );
        if ((response.status === 429 || response.status >= 500) && attempt < candidateModels.length - 1) {
          continue;
        }
        return null;
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim();

      if (!rawText) {
        if (attempt < candidateModels.length - 1) continue;
        return null;
      }
      return JSON.parse(stripJsonFences(rawText)) as T;
    } catch (err) {
      logger.warn(`Gemini model ${modelName} failed`, {
        message: err instanceof Error ? err.message : String(err),
      });
      if (attempt === candidateModels.length - 1) return null;
    }
  }
  return null;
}

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

function buildUserRecommendationsFromIds(
  items: RawGeminiUserPayload['recommendations'],
  galleries: ReturnType<typeof ServerDB.getGalleries>,
  costumes: ReturnType<typeof ServerDB.getCostumes>,
  events: ReturnType<typeof ServerDB.getEvents>
): UserAiRecommendation[] {
  if (!Array.isArray(items)) return [];

  const galleryMap = new Map(galleries.map((g) => [g.id, g]));
  const costumeMap = new Map(costumes.map((c) => [c.id, c]));
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const seen = new Set<string>();
  const resolved: UserAiRecommendation[] = [];

  for (const rec of items) {
    if (!rec || typeof rec.id !== 'string' || typeof rec.type !== 'string') continue;
    const dedupKey = `${rec.type}:${rec.id}`;
    if (seen.has(dedupKey)) continue;

    const reason =
      typeof rec.reason === 'string' && rec.reason.trim().length > 0
        ? rec.reason.trim()
        : 'Selaras dengan minat Anda';

    if (rec.type === 'costume') {
      const c = costumeMap.get(rec.id);
      if (!c) continue;
      seen.add(dedupKey);
      resolved.push({
        type: 'costume',
        id: c.id,
        title: c.name,
        subtitle: `${formatRupiah(c.price)}/hari • Stok ${c.stock} (${c.sizes.join(', ')})`,
        reason,
        route: `/kostum/${c.id}`,
      });
    } else if (rec.type === 'gallery') {
      const g = galleryMap.get(rec.id);
      if (!g) continue;
      seen.add(dedupKey);
      resolved.push({
        type: 'gallery',
        id: g.id,
        title: g.title,
        subtitle: `${g.categoryName} • ${g.origin}`,
        reason,
        route: `/galeri/${g.id}`,
      });
    } else if (rec.type === 'event') {
      const e = eventMap.get(rec.id);
      if (!e) continue;
      seen.add(dedupKey);
      const remaining = Math.max(0, e.quota - e.booked);
      resolved.push({
        type: 'event',
        id: e.id,
        title: e.title,
        subtitle: `${e.date} ${e.time} • Sisa ${remaining} kursi`,
        reason,
        route: '/jadwal',
      });
    }

    if (resolved.length >= 3) break;
  }

  return resolved;
}

function buildUserFallbackResponse(message: string): UserAiResponse {
  const q = message.toLowerCase();
  const galleries = ServerDB.getGalleries('user');
  const costumes = ServerDB.getCostumes('user');
  const events = ServerDB.getEvents('user');
  const coupons = ServerDB.getCoupons('user');

  const recommendations: UserAiRecommendation[] = [];
  const tokens = q.split(/\s+/).filter((t) => t.length >= 3);

  const scoreText = (text: string) =>
    tokens.reduce((acc, tok) => (text.toLowerCase().includes(tok) ? acc + 1 : acc), 0);

  const matchedCostumes = [...costumes]
    .map((c) => ({
      c,
      score: scoreText(`${c.name} ${c.category} ${c.origin || ''} ${c.description}`),
    }))
    .sort((a, b) => b.score - a.score || b.c.stock - a.c.stock);

  const matchedGalleries = [...galleries]
    .map((g) => ({
      g,
      score: scoreText(`${g.title} ${g.categoryName} ${g.origin} ${g.description}`),
    }))
    .sort((a, b) => b.score - a.score || b.g.likes - a.g.likes);

  const wantsCostume = /kostum|busana|baju|sewa|harga|ukuran|pakai|wisuda/.test(q);
  const wantsEvent = /jadwal|pentas|tiket|wayang|kursi|nonton|show|pertunjukan/.test(q);
  const wantsPromo = /kupon|promo|diskon|murah|hemat/.test(q);
  const wantsPhilosophy = /filosofi|makna|sejarah|cerita|asal|tentang|apa itu|tari/.test(q);
  const wantsDeposit = /deposit|jaminan|syarat|aturan|ketentuan|qc/.test(q);

  if (wantsEvent && events.length > 0) {
    const evt = events[0];
    recommendations.push({
      type: 'event',
      id: evt.id,
      title: evt.title,
      subtitle: `${evt.date} ${evt.time} • Mulai ${formatRupiah(evt.price)}`,
      reason: 'Pagelaran terdekat yang tersedia untuk reservasi kursi',
      route: '/jadwal',
    });
  }

  if (wantsCostume || recommendations.length === 0) {
    for (const item of matchedCostumes.slice(0, 2)) {
      if (item.c.stock > 0 || matchedCostumes[0]?.score > 0) {
        recommendations.push({
          type: 'costume',
          id: item.c.id,
          title: item.c.name,
          subtitle: `${formatRupiah(item.c.price)}/hari • Stok ${item.c.stock}`,
          reason: item.score > 0 ? 'Cocok dengan pencarian busana Anda' : 'Koleksi busana adat favorit Galeri Sriwedari',
          route: `/kostum/${item.c.id}`,
        });
      }
    }
  }

  if (recommendations.length < 3 && matchedGalleries.length > 0) {
    const topGal = matchedGalleries[0].g;
    recommendations.push({
      type: 'gallery',
      id: topGal.id,
      title: topGal.title,
      subtitle: `${topGal.categoryName} • ${topGal.origin}`,
      reason: matchedGalleries[0].score > 0 ? 'Arsip budaya yang sesuai dengan topik Anda' : 'Arsip budaya unggulan keraton',
      route: `/galeri/${topGal.id}`,
    });
  }

  const promoNote =
    wantsPromo && coupons.length > 0
      ? ` Saat ini tersedia kode promo aktif ${coupons.map((c) => `${c.code} (${c.description || ''})`).join(', ')}.`
      : '';

  const settings = ServerDB.getSettings('user');
  const topGallery = matchedGalleries[0];

  let reply: string;
  if (wantsPhilosophy && topGallery && topGallery.score > 0) {
    reply = `${topGallery.g.title} (${topGallery.g.origin}): ${topGallery.g.description}${promoNote}`;
  } else if (wantsDeposit) {
    reply = `Untuk penyewaan busana adat di Galeri Sriwedari, terdapat uang jaminan (deposit) standar sebesar ${formatRupiah(settings.depositFee)} per pesanan yang akan dikembalikan sesuai hasil inspeksi QC retur (Grade A dikembalikan penuh 100%).${promoNote}`;
  } else if (wantsEvent && events[0]) {
    reply = `Tentu! Pagelaran terdekat adalah "${events[0].title}" pada ${events[0].date} pukul ${events[0].time} di ${events[0].location} dengan sisa ${Math.max(0, events[0].quota - events[0].booked)} kursi.${promoNote} Anda dapat langsung memilih kursi lewat kartu di bawah.`;
  } else {
    reply = `Salam budaya dari Galeri Sriwedari. Berikut kurasi arsip tari dan busana adat yang paling relevan dengan kebutuhan Anda (${costumes.filter((c) => c.stock > 0).length} busana siap sewa & ${events.length} jadwal pentas aktif).${promoNote} Ketuk kartu di bawah untuk melihat detail atau langsung memesan.`;
  }

  return {
    source: 'fallback',
    model: env.GEMINI_MODEL,
    persona: 'Empu Sriwedari AI',
    reply,
    recommendations: recommendations.slice(0, 3),
    followUps: [
      'Rekomendasikan busana adat yang stoknya tersedia',
      'Jadwal Wayang Orang terdekat & harga tiket VIP',
      'Ceritakan filosofi Tari Bedhaya Ketawang',
    ],
  };
}

export async function askUserAiAssistant(params: {
  message: string;
  history?: AiChatTurn[];
  contextRoute?: string;
}): Promise<UserAiResponse> {
  const galleries = ServerDB.getGalleries('user');
  const costumes = ServerDB.getCostumes('user');
  const events = ServerDB.getEvents('user');
  const coupons = ServerDB.getCoupons('user');
  const settings = ServerDB.getSettings('user');

  const catalogSnapshot = {
    activeRoute: params.contextRoute || '/dashboard',
    depositFeeDefault: settings.depositFee,
    galleries: galleries.slice(0, 12).map((g) => ({
      id: g.id,
      title: g.title,
      category: g.categoryName,
      origin: g.origin,
      costumeId: g.costumeId || null,
      summary: g.description.slice(0, 180),
    })),
    costumes: costumes.slice(0, 14).map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      pricePerDay: c.price,
      stock: c.stock,
      sizes: c.sizes,
      origin: c.origin || '',
      summary: c.description.slice(0, 140),
    })),
    events: events.slice(0, 8).map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      time: e.time,
      location: e.location,
      basePrice: e.price,
      remainingSeats: Math.max(0, e.quota - e.booked),
      zonePrices: e.zonePrices || null,
    })),
    activeCoupons: coupons.map((c) => ({
      code: c.code,
      type: c.type,
      value: c.value,
      minOrder: c.minOrder,
    })),
  };

  const systemInstruction = [
    'Anda adalah "Empu Sriwedari AI", asisten kurator budaya & layanan pengunjung resmi Galeri Sriwedari Surakarta.',
    'Tugas Anda: menjawab pertanyaan seni tari Nusantara, merekomendasikan busana adat sewa, menjelaskan syarat deposit/kupon, dan menginfokan jadwal Wayang Orang dengan bahasa Indonesia yang hangat, elegan, singkat, dan faktual.',
    'ATURAN KETAT:',
    '1. Hanya rekomendasikan ID kostum, galeri, atau jadwal yang BENAR-BENAR ADA dalam JSON katalog berikut. Dilarang mengarang ID, harga, atau stok.',
    '2. Jawab selalu dalam JSON valid dengan skema:',
    '{ "reply": string, "recommendations": [{ "type": "costume"|"gallery"|"event", "id": string, "reason": string }], "followUps": [string, string, string] }',
    '3. Maksimal 3 item recommendations dan 3 followUps singkat.',
    `DATA KATALOG NYATA: ${JSON.stringify(catalogSnapshot)}`,
  ].join('\n');

  const geminiResult = await callGeminiStructured<RawGeminiUserPayload>(
    env.GEMINI_API_KEY_USER,
    systemInstruction,
    params.history,
    params.message
  );

  if (!geminiResult || typeof geminiResult.reply !== 'string' || !geminiResult.reply.trim()) {
    return buildUserFallbackResponse(params.message);
  }

  const recommendations = buildUserRecommendationsFromIds(
    geminiResult.recommendations,
    galleries,
    costumes,
    events
  );

  const followUps = Array.isArray(geminiResult.followUps)
    ? geminiResult.followUps
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, 3)
    : [];

  return {
    source: 'gemini',
    model: env.GEMINI_MODEL,
    persona: 'Empu Sriwedari AI',
    reply: geminiResult.reply.trim(),
    recommendations,
    followUps:
      followUps.length > 0
        ? followUps
        : [
            'Busana apa yang cocok untuk acara resmi?',
            'Cek jadwal pentas Wayang Orang terdekat',
            'Bagaimana sistem deposit sewa busana?',
          ],
  };
}

function buildAdminSnapshot() {
  const analytics = ServerDB.getAnalytics();
  const orders = ServerDB.getOrders('admin');
  const costumes = ServerDB.getCostumes('admin');
  const events = ServerDB.getEvents('admin');
  const reviews = ServerDB.getReviews(undefined, 'admin');
  const auditLogs = ServerDB.getAuditLogs().slice(0, 6);

  const lowStockCostumes = costumes
    .filter((c) => c.stock <= 3)
    .map((c) => ({ id: c.id, name: c.name, stock: c.stock }));

  const pendingOrders = orders.filter((o) => o.status === 'Menunggu').length;
  const pendingQcOrders = orders.filter(
    (o) => o.status === 'Sedang Disewa' || (o.qcStatus === 'Pending' && o.status !== 'Dibatalkan' && o.status !== 'Kedaluwarsa')
  ).length;

  const hiddenReviews = reviews.filter((r) => r.status === 'disembunyikan').length;

  return {
    analytics: {
      totalRevenue: analytics.totalRevenue,
      revenueRental: analytics.revenueRental,
      revenueTickets: analytics.revenueTickets,
      escrowDeposit: analytics.escrowDeposit,
      qcDeductions: analytics.qcDeductions,
      paymentChannels: analytics.paymentChannels,
      totalOrders: analytics.totalOrders,
      activeOrders: analytics.activeOrders,
      completedOrders: analytics.completedOrders,
      totalUsers: analytics.totalUsers,
      totalTicketsSold: analytics.totalTicketsSold,
      gateCheckinCount: analytics.gateCheckinCount,
      occupancyRate: analytics.occupancyRate,
      totalCostumes: analytics.totalCostumes,
      totalGalleries: analytics.totalGalleries,
      totalEvents: analytics.totalEvents,
    },
    operationalAlerts: {
      pendingVerificationOrders: pendingOrders,
      activeOrPendingQcOrders: pendingQcOrders,
      lowStockCostumes,
      hiddenReviewsCount: hiddenReviews,
      upcomingEvents: events.slice(0, 5).map((e) => ({
        id: e.id,
        title: e.title,
        date: e.date,
        occupancy: `${e.booked}/${e.quota}`,
      })),
    },
    recentAuditLogs: auditLogs.map((a) => ({
      action: a.action,
      details: a.details,
      severity: a.severity,
      timestamp: a.timestamp,
    })),
  };
}

function buildAdminFallbackResponse(mode: 'brief' | 'chat', message: string): AdminAiResponse {
  const snap = buildAdminSnapshot();
  const a = snap.analytics;
  const alerts = snap.operationalAlerts;

  const highlights: AdminAiHighlight[] = [
    {
      title: 'Total Omzet',
      value: formatRupiah(a.totalRevenue),
      tone: 'success',
    },
    {
      title: 'Pesanan Perlu Aksi',
      value: `${alerts.pendingVerificationOrders} Verifikasi • ${alerts.activeOrPendingQcOrders} QC/Sewa`,
      tone: alerts.pendingVerificationOrders > 0 ? 'warning' : 'info',
    },
    {
      title: 'Stok Kostum Rendah',
      value:
        alerts.lowStockCostumes.length > 0
          ? `${alerts.lowStockCostumes.length} busana (<= 3 unit)`
          : 'Semua stok aman',
      tone: alerts.lowStockCostumes.length > 0 ? 'warning' : 'success',
    },
  ];

  const actions: AdminAiAction[] = [
    {
      label: 'Tinjau Pesanan & QC',
      route: '/admin/pesanan',
      description: 'Verifikasi slip pembayaran dan inspeksi retur Grade A–D',
    },
    {
      label: 'Cek Stok Kostum',
      route: '/admin/kostum',
      description: 'Kelola mutasi stok busana yang menipis atau kembali',
    },
    {
      label: 'Kelola Akun Pengguna',
      route: '/admin/pengguna',
      description: 'Tambah atau kelola peran Pengunjung dan Kurator',
    },
  ];

  const lowStockNames = alerts.lowStockCostumes.map((c) => `${c.name} (${c.stock})`).join(', ');
  const q = message.toLowerCase();

  let reply: string;
  if (mode === 'chat' && /stok|kostum|busana|inventaris/.test(q)) {
    reply = alerts.lowStockCostumes.length > 0
      ? `Saat ini terdapat ${alerts.lowStockCostumes.length} busana dengan stok menipis (<= 3 unit): ${lowStockNames}. Disarankan segera memeriksa jadwal pengembalian sewa atau mencatat penambahan stok di menu Kostum & Mutasi Stok.`
      : `Seluruh ${a.totalCostumes} koleksi busana adat saat ini memiliki stok di atas ambang batas minimum (> 3 unit).`;
  } else if (mode === 'chat' && /deskripsi|narasi|galeri|caption|promosi/.test(q)) {
    reply =
      'Contoh draf narasi kurasi Galeri Sriwedari: "Mahakarya busana & seni tari pusaka Surakarta yang memadukan keanggunan wiraga klasik dengan tata rias prada emas keraton. Dirawat oleh Dewan Kurator Galeri Sriwedari sebagai arsip hidup warisan budaya Nusantara." Anda bisa langsung menyalin draf ini saat menambah karya baru di Koleksi Galeri.';
  } else {
    reply = `Ringkasan operasional Galeri Sriwedari saat ini: total omzet tercatat ${formatRupiah(a.totalRevenue)} (Sewa ${formatRupiah(a.revenueRental)} + Tiket ${formatRupiah(a.revenueTickets)}), dengan dana escrow deposit aktif ${formatRupiah(a.escrowDeposit)} dan tingkat keterisian teater ${a.occupancyRate}%. Prioritas tindakan kurator: ${alerts.pendingVerificationOrders} pesanan menunggu verifikasi, ${alerts.activeOrPendingQcOrders} pesanan aktif/QC, serta ${alerts.lowStockCostumes.length} kostum berstok rendah.`;
  }

  return {
    source: 'fallback',
    model: env.GEMINI_MODEL,
    persona: 'Kurator Sriwedari AI',
    reply,
    highlights,
    actions,
    followUps: [
      'Kostum apa yang stoknya paling menipis?',
      'Buatkan draf deskripsi koleksi tari baru',
      'Evaluasi kanal pembayaran & okupansi tiket',
    ],
  };
}

export async function askAdminAiAssistant(params: {
  message: string;
  mode?: 'brief' | 'chat';
  history?: AiChatTurn[];
  contextRoute?: string;
}): Promise<AdminAiResponse> {
  const mode = params.mode === 'brief' ? 'brief' : 'chat';
  const snapshot = buildAdminSnapshot();

  const effectivePrompt =
    mode === 'brief' && !params.message.trim()
      ? 'Berikan ringkasan eksekutif kondisi operasional Galeri Sriwedari hari ini, sorot risiko/prioritas kurator (verifikasi pesanan, QC deposit, stok rendah, okupansi tiket), dan sarankan langkah konkret.'
      : params.message.trim();

  const systemInstruction = [
    'Anda adalah "Kurator Sriwedari AI", asisten intelijen operasional & kurasi khusus Administrator/Kurator Galeri Sriwedari Surakarta.',
    'Tugas Anda: menganalisis metrik pendapatan, stok kostum, antrean verifikasi/QC, okupansi tiket teater, dan membantu penyusunan narasi budaya atau keputusan operasional dalam bahasa Indonesia yang ringkas dan akurat.',
    `Halaman Admin aktif: ${params.contextRoute || '/admin/dashboard'}.`,
    'ATURAN KETAT:',
    '1. Gunakan hanya angka & fakta dari DATA OPERASIONAL NYATA berikut. Jangan mengarang angka.',
    `2. Untuk field actions[].route, hanya boleh memilih salah satu rute resmi ini: ${Object.keys(VALID_ADMIN_ROUTES).join(', ')}.`,
    '3. Jawab selalu dalam JSON valid dengan skema:',
    '{ "reply": string, "highlights": [{ "title": string, "value": string, "tone": "info"|"warning"|"success" }], "actions": [{ "label": string, "route": string, "description": string }], "followUps": [string, string, string] }',
    '4. Maksimal 3 highlights, 3 actions, dan 3 followUps.',
    `DATA OPERASIONAL NYATA: ${JSON.stringify(snapshot)}`,
  ].join('\n');

  const geminiResult = await callGeminiStructured<RawGeminiAdminPayload>(
    env.GEMINI_API_KEY_ADMIN,
    systemInstruction,
    params.history,
    effectivePrompt
  );

  if (!geminiResult || typeof geminiResult.reply !== 'string' || !geminiResult.reply.trim()) {
    return buildAdminFallbackResponse(mode, effectivePrompt);
  }

  const highlights: AdminAiHighlight[] = Array.isArray(geminiResult.highlights)
    ? geminiResult.highlights
        .filter((h) => h && typeof h.title === 'string' && typeof h.value === 'string')
        .slice(0, 3)
        .map((h) => ({
          title: String(h.title).trim(),
          value: String(h.value).trim(),
          tone:
            h.tone === 'warning' || h.tone === 'success' || h.tone === 'info'
              ? h.tone
              : 'info',
        }))
    : buildAdminFallbackResponse(mode, effectivePrompt).highlights;

  const actions: AdminAiAction[] = Array.isArray(geminiResult.actions)
    ? geminiResult.actions
        .filter(
          (a) =>
            a &&
            typeof a.route === 'string' &&
            Object.prototype.hasOwnProperty.call(VALID_ADMIN_ROUTES, a.route)
        )
        .slice(0, 3)
        .map((a) => ({
          label:
            typeof a.label === 'string' && a.label.trim().length > 0
              ? a.label.trim()
              : VALID_ADMIN_ROUTES[String(a.route)],
          route: String(a.route),
          description:
            typeof a.description === 'string' && a.description.trim().length > 0
              ? a.description.trim()
              : 'Buka modul terkait di Panel Kurator',
        }))
    : [];

  const followUps = Array.isArray(geminiResult.followUps)
    ? geminiResult.followUps
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, 3)
    : [];

  return {
    source: 'gemini',
    model: env.GEMINI_MODEL,
    persona: 'Kurator Sriwedari AI',
    reply: geminiResult.reply.trim(),
    highlights,
    actions:
      actions.length > 0
        ? actions
        : buildAdminFallbackResponse(mode, effectivePrompt).actions.slice(0, 2),
    followUps:
      followUps.length > 0
        ? followUps
        : [
            'Kostum apa yang stoknya paling menipis?',
            'Buatkan draf narasi koleksi tari baru',
            'Evaluasi rasio QRIS vs VA & okupansi tiket',
          ],
  };
}
