import type { Request, Response } from 'express';
import { app } from '../src/app';
import { ServerDB } from '../src/db';

let readyPromise: Promise<void> | null = null;

export default async function handler(req: Request, res: Response) {
  if (!readyPromise) {
    readyPromise = ServerDB.connectAndVerify().catch(() => undefined);
  }
  await readyPromise;
  return app(req, res);
}
