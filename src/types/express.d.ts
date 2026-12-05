import 'express';
import { SessionPayload } from './models';

declare global {
  namespace Express {
    interface Request {
      user?: SessionPayload;
    }
  }
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: SessionPayload;
  }
}

export {};
