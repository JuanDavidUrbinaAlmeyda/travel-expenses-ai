import cookie from '@fastify/cookie';
import { addReceiptBody, decisionBody, editReceiptBody, signInBody, type SignedOut } from '@demo/shared';
import fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import { z, ZodError } from 'zod';
import { checkPassword, endSession, findSession, SESSION_HOURS, startSession, type Visitor } from './auth.ts';
import type { Db } from './db.ts';
import { UserError } from './errors.ts';
import type { ImageType, ReceiptReader } from './reading/reader.ts';
import { recordedReading, SAMPLES } from './samples.ts';
import * as service from './service.ts';

/** The sandbox outlives the session, so signing in as someone else shows the same trips from the other side. */
const SANDBOX = 'sandbox';
const SESSION = 'session';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const params = z.object({ id: z.uuid() });

export interface AppOptions {
  db: Db;
  /** Without one, visitors can only add the samples. */
  liveReader?: ReceiptReader | undefined;
  secureCookie?: boolean;
}

/** The declared type is not trusted: the first bytes have to match it. */
function hasSignature(image: Buffer, mediaType: ImageType) {
  if (mediaType === 'image/jpeg') return image.subarray(0, 3).toString('hex') === 'ffd8ff';
  if (mediaType === 'image/png') return image.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  return image.subarray(0, 4).toString('latin1') === 'RIFF' && image.subarray(8, 12).toString('latin1') === 'WEBP';
}

export function buildApp({ db, liveReader, secureCookie = false }: AppOptions) {
  const app = fastify({ bodyLimit: 64 * 1024 });
  app.register(cookie);

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof UserError) return reply.code(error.status).send({ message: error.message });
    if (error instanceof ZodError) return reply.code(400).send({ message: 'Some of the information isn’t valid.' });
    const status = (error as { statusCode?: number }).statusCode;
    if (status && status < 500) return reply.code(status).send({ message: status === 413 ? 'That image is too large. The limit is 5 MB.' : 'The request isn’t valid.' });
    console.error(error);
    return reply.code(500).send({ message: 'Something went wrong. Try again in a moment.' });
  });

  async function visitorOf(request: FastifyRequest): Promise<Visitor> {
    const visitor = await findSession(db, request.cookies[SESSION]);
    if (!visitor) throw new UserError(401, 'Your session ended. Sign in again.');
    return visitor;
  }

  async function sandboxOf(request: FastifyRequest) {
    const id = z.uuid().safeParse(request.cookies[SANDBOX]);
    return (id.success && (await service.findSandbox(db, id.data))) || (await service.createSandbox(db));
  }

  const cookieFor = (hours: number) => ({ httpOnly: true, sameSite: 'lax', secure: secureCookie, path: '/', maxAge: hours * 3600 }) as const;

  /** Every change answers with the whole state, so the screen can never drift from the server. */
  async function currentState(request: FastifyRequest) {
    return service.getState(db, await visitorOf(request), Boolean(liveReader));
  }

  app.register(async (api) => {
    api.addHook('onSend', async (_request: FastifyRequest, reply: FastifyReply) => {
      reply.header('cache-control', 'no-store');
    });

    api.get('/state', async (request) => {
      const visitor = await findSession(db, request.cookies[SESSION]);
      return visitor ? service.getState(db, visitor, Boolean(liveReader)) : ({ user: null } satisfies SignedOut);
    });

    api.post('/sign-in', async (request, reply) => {
      const user = await checkPassword(db, signInBody.parse(request.body), request.ip);
      await endSession(db, request.cookies[SESSION]);
      const sandbox = await sandboxOf(request);
      reply.setCookie(SANDBOX, sandbox.id, cookieFor(24));
      reply.setCookie(SESSION, await startSession(db, user.id, sandbox.id), cookieFor(SESSION_HOURS));
      return service.getState(db, { user, sandboxId: sandbox.id }, Boolean(liveReader));
    });

    api.post('/sign-out', async (request, reply) => {
      await endSession(db, request.cookies[SESSION]);
      reply.clearCookie(SESSION, { path: '/' });
      return { user: null } satisfies SignedOut;
    });

    api.post('/reset', async (request) => {
      await service.resetSandbox(db, await visitorOf(request));
      return currentState(request);
    });

    // Base64 adds a third to the size of the image.
    api.post('/trips/:id/receipts', { bodyLimit: Math.ceil(MAX_IMAGE_BYTES * 1.4) }, async (request) => {
      const visitor = await visitorOf(request);
      const { id } = params.parse(request.params);
      const body = addReceiptBody.parse(request.body);
      if ('sampleId' in body) {
        if (!SAMPLES.some((s) => s.id === body.sampleId)) throw new UserError(404, 'That sample doesn’t exist.');
        await service.addReceipt(db, visitor, id, { ...recordedReading(body.sampleId), sampleId: body.sampleId });
      } else {
        if (!liveReader) throw new UserError(403, 'This demo only reads its sample receipts.');
        const image = Buffer.from(body.image, 'base64');
        if (image.length > MAX_IMAGE_BYTES) throw new UserError(400, 'That image is too large. The limit is 5 MB.');
        if (!hasSignature(image, body.mediaType)) throw new UserError(400, 'That file isn’t a JPEG, PNG or WebP image.');
        await service.assertCanAdd(db, visitor, id);
        await service.addReceipt(db, visitor, id, { ...(await liveReader.read(image, body.mediaType)), image, mediaType: body.mediaType });
      }
      return currentState(request);
    });

    api.patch('/receipts/:id', async (request) => {
      await service.editReceipt(db, await visitorOf(request), params.parse(request.params).id, editReceiptBody.parse(request.body));
      return currentState(request);
    });

    api.delete('/receipts/:id', async (request) => {
      await service.removeReceipt(db, await visitorOf(request), params.parse(request.params).id);
      return currentState(request);
    });

    api.get('/receipts/:id/image', async (request, reply) => {
      const { image, mediaType } = await service.getImage(db, await visitorOf(request), params.parse(request.params).id);
      return reply.header('content-type', mediaType).header('x-content-type-options', 'nosniff').send(Buffer.from(image));
    });

    api.post('/trips/:id/submit', async (request) => {
      await service.submitTrip(db, await visitorOf(request), params.parse(request.params).id);
      return currentState(request);
    });

    api.post('/trips/:id/decision', async (request) => {
      await service.decideTrip(db, await visitorOf(request), params.parse(request.params).id, decisionBody.parse(request.body));
      return currentState(request);
    });
  }, { prefix: '/api' });

  return app;
}
