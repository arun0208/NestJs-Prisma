# NestJS + Postgres + Prisma v7 (from scratch)

This guide shows **all commands and config files** needed to create a NestJS project using **Prisma v7** with **PostgreSQL**.

> Prisma v7 uses a new configuration model:
> - Connection URLs for *migrations/introspection* live in `prisma/prisma.config.ts`
> - The runtime `PrismaClient` uses a **driver adapter** (e.g. `@prisma/adapter-pg`) instead of `datasource.url` in `schema.prisma`

## Prerequisites

- Node.js (recommended: 20+)
- PostgreSQL running locally or remote

## Create the NestJS project

```bash
npm i -g @nestjs/cli
nest new prisma-nest-postgres
cd prisma-nest-postgres
```

## Install Prisma v7 + Postgres adapter packages

```bash
npm i @prisma/client
npm i -D prisma

# Prisma v7 direct Postgres adapter + driver
npm i @prisma/adapter-pg pg

# Load env vars from .env in dev
npm i dotenv
```

## Create the environment file

Create `.env` in the project root:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/prisma_nest_postgres?schema=public"
PORT=3000
```

> This repo may block dotfiles in some environments; if so, keep an `env.example` and create `.env` locally.

## Initialize Prisma

```bash
npx prisma init
```

This creates:
- `prisma/schema.prisma`
- `prisma/prisma.config.ts`
- `prisma/migrations/` (after your first migrate)

## Configure `prisma/prisma.config.ts` (Prisma v7)

Make sure `prisma/prisma.config.ts` points to the env var:

```ts
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "./schema.prisma",
  migrations: { path: "./migrations" },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
```

## Configure `prisma/schema.prisma`

Important: in Prisma v7 **do not** add `url = env("DATABASE_URL")` to the datasource.

Example:

```prisma
generator client {
  provider     = "prisma-client"
  output       = "../src/generated/prisma"
  moduleFormat = "cjs"
}

datasource db {
  provider = "postgresql"
}

model User {
  id    Int     @id @default(autoincrement())
  email String  @unique
  name  String?
  posts Post[]
}

model Post {
  id        Int      @id @default(autoincrement())
  title     String
  content   String?
  published Boolean  @default(false)
  author    User?    @relation(fields: [authorId], references: [id])
  authorId  Int?
}
```

## Generate Prisma Client

```bash
npx prisma generate
```

## Create `PrismaService` (adapter-based client)

Create `src/prisma.service.ts`:

```ts
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from './generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('Missing DATABASE_URL (set it in .env)');
    }

    const pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);

    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

## Register `PrismaService` in `AppModule`

Update `src/app.module.ts`:

```ts
import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
```

> If you already have controllers/providers, keep them and just add `PrismaService`.

## Ensure env vars load in Nest

Update `src/main.ts`:

```ts
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
```

## Run migrations (create tables)

```bash
npx prisma migrate dev --name init
```

Optional:

```bash
npx prisma studio
```

## Start the server

```bash
npm run start:dev
```

## Common issues

### PrismaClientInitializationError about invalid PrismaClientOptions

- **Cause**: Prisma v7 expects an **adapter** (or Accelerate) instead of `datasource.url` in `schema.prisma`.
- **Fix**: Use `@prisma/adapter-pg` + `pg` and construct with `super({ adapter })` as shown above.

### `EADDRINUSE: address already in use :::3000`

- **Cause**: Another process is already using port 3000.
- **Fix**: Stop the existing process or change `PORT` in `.env` (e.g. `PORT=3001`).
