import { ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import { hashSync } from 'bcryptjs';
import cookieParser from 'cookie-parser';
import { LoggerModule } from 'nestjs-pino';
import request from 'supertest';
import { ChatRole, ChatType } from '../generated/prisma/enums';
import authConfig from '../src/config/auth.config';
import databaseConfig from '../src/config/database.config';
import pinoConfig from '../src/config/pino.config';
import redisConfig from '../src/config/redis.config';
import { PrismaService } from '../src/infra/prisma/prisma.service';
import { AuthModule } from '../src/modules/auth/auth.module';
import { SavedMessageModule } from '../src/modules/saved-message/saved-message.module';
import {
  unauthorizedResponse,
  verifiedForbiddenResponse,
} from './const/response.const';

describe('SavedMessageController (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let passwordSalt: number;

  let memberAccessToken: string;
  let outsiderAccessToken: string;
  let unverifiedAccessToken: string;

  let memberId: number;
  let outsiderId: number;
  let chatId: number;
  let messageId: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        SavedMessageModule,
        AuthModule,
        LoggerModule.forRootAsync({
          imports: [ConfigModule.forFeature(pinoConfig)],
          inject: [pinoConfig.KEY],
          useFactory: (config: ConfigType<typeof pinoConfig>) => config,
        }),
        ConfigModule.forRoot({ envFilePath: '.env.test' }),
        ConfigModule.forFeature(databaseConfig),
        ConfigModule.forFeature(redisConfig),
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = app.get<PrismaService>(PrismaService);
    passwordSalt = app.get<ConfigType<typeof authConfig>>(
      authConfig.KEY,
    ).passwordSalt;

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    app.use(cookieParser());
    app.useLogger(false);

    await prisma.savedMessage.deleteMany({});
    await prisma.chatToUser.deleteMany({});
    await prisma.message.deleteMany({});
    await prisma.chat.deleteMany({});
    await prisma.token.deleteMany({});
    await prisma.user.deleteMany({});

    await app.init();

    const hashedPassword = hashSync('password', passwordSalt);
    const [member, outsider, unverified] = await Promise.all([
      prisma.user.create({
        data: {
          email: 'saved-message-member@gmail.com',
          password: hashedPassword,
          nickname: 'savedmessagemember',
          isVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          email: 'saved-message-outsider@gmail.com',
          password: hashedPassword,
          nickname: 'savedmessageoutsider',
          isVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          email: 'saved-message-unverified@gmail.com',
          password: hashedPassword,
          nickname: 'savedmessageunverified',
          isVerified: false,
        },
      }),
    ]);

    memberId = member.id;
    outsiderId = outsider.id;

    const [memberLogin, outsiderLogin, unverifiedLogin] = await Promise.all(
      [member, outsider, unverified].map(({ email }) =>
        request(app.getHttpServer())
          .post('/auth/login')
          .send({ email, password: 'password' })
          .expect(200),
      ),
    );

    memberAccessToken = memberLogin.headers['set-cookie'][0]
      .split('=')[1]
      .split(';')[0];
    outsiderAccessToken = outsiderLogin.headers['set-cookie'][0]
      .split('=')[1]
      .split(';')[0];
    unverifiedAccessToken = unverifiedLogin.headers['set-cookie'][0]
      .split('=')[1]
      .split(';')[0];

    const chat = await prisma.chat.create({
      data: { title: 'Saved messages chat', chatType: ChatType.GROUP },
    });
    chatId = chat.id;

    await prisma.chatToUser.create({
      data: {
        chatId,
        userId: memberId,
        role: ChatRole.OWNER,
      },
    });

    const message = await prisma.message.create({
      data: {
        text: 'Message to save',
        userId: memberId,
        chatId,
      },
    });
    messageId = message.id;
  }, 10_000);

  afterAll(async () => {
    await app.close();
  });

  describe('GET /saved-messages - Should return saved messages', () => {
    it('GET /saved-messages - 401 UNAUTHORIZED - Should require authentication', async () => {
      const { body } = await request(app.getHttpServer())
        .get('/saved-messages')
        .expect(401);

      expect(body).toEqual(unauthorizedResponse);
    });

    it('GET /saved-messages - 403 FORBIDDEN - Should require a verified user', async () => {
      const { body } = await request(app.getHttpServer())
        .get('/saved-messages')
        .set('Cookie', [`access_token=${unverifiedAccessToken}`])
        .expect(403);

      expect(body).toEqual(verifiedForbiddenResponse);
    });

    it('GET /saved-messages - 400 BAD REQUEST - Should reject invalid pagination', async () => {
      await request(app.getHttpServer())
        .get('/saved-messages')
        .query({ limit: 0 })
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(400);

      await request(app.getHttpServer())
        .get('/saved-messages')
        .query({ cursor: 'invalid' })
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(400);
    });

    it('GET /saved-messages - 200 OK - Should return saved messages with pagination', async () => {
      await prisma.savedMessage.deleteMany({ where: { userId: memberId } });

      const [secondMessage, thirdMessage] = await Promise.all([
        prisma.message.create({
          data: { text: 'Second saved message', userId: memberId, chatId },
        }),
        prisma.message.create({
          data: { text: 'Third saved message', userId: memberId, chatId },
        }),
      ]);

      await prisma.savedMessage.createMany({
        data: [
          { userId: memberId, messageId },
          { userId: memberId, messageId: secondMessage.id },
          { userId: memberId, messageId: thirdMessage.id },
        ],
      });

      const { body } = await request(app.getHttpServer())
        .get('/saved-messages')
        .query({ limit: 2 })
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(200);

      expect(body).toEqual({
        savedMessages: expect.arrayContaining([
          expect.objectContaining({ userId: memberId, messageId }),
          expect.objectContaining({
            userId: memberId,
            messageId: expect.any(Number),
          }),
        ]),
        nextCursor: expect.any(Number),
        hasMore: true,
        limit: 2,
      });
      expect(body.savedMessages).toHaveLength(2);
    });
  });

  describe('POST /saved-messages/:messageId - Should add a saved message', () => {
    it('POST /saved-messages/:messageId - 401 UNAUTHORIZED - Should require authentication', async () => {
      const { body } = await request(app.getHttpServer())
        .post(`/saved-messages/${messageId}`)
        .expect(401);

      expect(body).toEqual(unauthorizedResponse);
    });

    it('POST /saved-messages/:messageId - 403 FORBIDDEN - Should require a verified user', async () => {
      const { body } = await request(app.getHttpServer())
        .post(`/saved-messages/${messageId}`)
        .set('Cookie', [`access_token=${unverifiedAccessToken}`])
        .expect(403);

      expect(body).toEqual(verifiedForbiddenResponse);
    });

    it('POST /saved-messages/:messageId - 400 BAD REQUEST - Should reject invalid message id', async () => {
      await request(app.getHttpServer())
        .post('/saved-messages/invalid')
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(400);
    });

    it('POST /saved-messages/:messageId - 404 NOT FOUND - Should reject nonexistent message', async () => {
      await request(app.getHttpServer())
        .post('/saved-messages/999999999')
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(404);
    });

    it('POST /saved-messages/:messageId - 403 FORBIDDEN - Should reject a message outside the user chats', async () => {
      await request(app.getHttpServer())
        .post(`/saved-messages/${messageId}`)
        .set('Cookie', [`access_token=${outsiderAccessToken}`])
        .expect(403);
    });

    it('POST /saved-messages/:messageId - 201 CREATED - Should add a message to saved', async () => {
      await prisma.savedMessage.deleteMany({
        where: { userId: memberId, messageId },
      });

      const { body } = await request(app.getHttpServer())
        .post(`/saved-messages/${messageId}`)
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(201);

      expect(body).toEqual({
        userId: memberId,
        messageId,
        savedAt: expect.any(String),
      });
    });

    it('POST /saved-messages/:messageId - 409 CONFLICT - Should reject an already saved message', async () => {
      await request(app.getHttpServer())
        .post(`/saved-messages/${messageId}`)
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(409);
    });
  });

  describe('DELETE /saved-messages/:messageId - Should remove a saved message', () => {
    it('DELETE /saved-messages/:messageId - 401 UNAUTHORIZED - Should require authentication', async () => {
      const { body } = await request(app.getHttpServer())
        .delete(`/saved-messages/${messageId}`)
        .expect(401);

      expect(body).toEqual(unauthorizedResponse);
    });

    it('DELETE /saved-messages/:messageId - 403 FORBIDDEN - Should require a verified user', async () => {
      const { body } = await request(app.getHttpServer())
        .delete(`/saved-messages/${messageId}`)
        .set('Cookie', [`access_token=${unverifiedAccessToken}`])
        .expect(403);

      expect(body).toEqual(verifiedForbiddenResponse);
    });

    it('DELETE /saved-messages/:messageId - 400 BAD REQUEST - Should reject invalid message id', async () => {
      await request(app.getHttpServer())
        .delete('/saved-messages/invalid')
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(400);
    });

    it('DELETE /saved-messages/:messageId - 404 NOT FOUND - Should reject unsaved message', async () => {
      await prisma.savedMessage.deleteMany({
        where: { userId: memberId, messageId },
      });

      await request(app.getHttpServer())
        .delete(`/saved-messages/${messageId}`)
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(404);
    });

    it('DELETE /saved-messages/:messageId - 200 OK - Should remove a saved message', async () => {
      await prisma.savedMessage.create({
        data: { userId: memberId, messageId },
      });

      const { body } = await request(app.getHttpServer())
        .delete(`/saved-messages/${messageId}`)
        .set('Cookie', [`access_token=${memberAccessToken}`])
        .expect(200);

      expect(body).toEqual({
        userId: memberId,
        messageId,
        savedAt: expect.any(String),
      });
    });
  });
});
