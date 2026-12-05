import { Request, Response } from 'express';
import { getSessionFromReq } from '../middleware/auth';
import {
  AiChatTurn,
  askAdminAiAssistant,
  askUserAiAssistant,
} from '../services/ai.service';

function parseHistory(raw: unknown): AiChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      role: item.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      text: typeof item.text === 'string' ? item.text : '',
    }))
    .filter((item) => item.text.trim().length > 0);
}

export async function userAiAssistant(req: Request, res: Response) {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) {
    return res.status(400).json({
      success: false,
      error: 'Pertanyaan untuk Empu Sriwedari AI wajib diisi.',
    });
  }
  if (message.length > 600) {
    return res.status(400).json({
      success: false,
      error: 'Pesan terlalu panjang (maksimal 600 karakter).',
    });
  }

  const history = parseHistory(req.body?.history);
  const contextRoute =
    typeof req.body?.contextRoute === 'string' ? req.body.contextRoute : '/dashboard';
  const session = await getSessionFromReq(req);

  const result = await askUserAiAssistant({
    message,
    history,
    contextRoute,
    userSession: session?.role === 'user' ? session : undefined,
  });

  return res.json({ success: true, data: result });
}

export async function adminAiAssistant(req: Request, res: Response) {
  const mode = req.body?.mode === 'brief' ? 'brief' : 'chat';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (mode === 'chat' && !message) {
    return res.status(400).json({
      success: false,
      error: 'Pertanyaan atau instruksi untuk Kurator AI wajib diisi.',
    });
  }
  if (message.length > 800) {
    return res.status(400).json({
      success: false,
      error: 'Pesan terlalu panjang (maksimal 800 karakter).',
    });
  }

  const history = parseHistory(req.body?.history);
  const contextRoute =
    typeof req.body?.contextRoute === 'string'
      ? req.body.contextRoute
      : '/admin/dashboard';

  const result = await askAdminAiAssistant({
    message,
    mode,
    history,
    contextRoute,
  });

  return res.json({ success: true, data: result });
}
