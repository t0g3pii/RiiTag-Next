import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import ENV from '@/lib/constants/environmentVariables';

// The driver takes the parts of DATABASE_URL, not the URL itself
function createClient() {
  const url = new URL(process.env.DATABASE_URL || 'mysql://localhost');
  const isLocal = ['localhost', '127.0.0.1'].includes(url.hostname);

  return new PrismaClient({
    adapter: new PrismaMariaDb({
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)),
      connectionLimit: Number(url.searchParams.get('connection_limit') || 10),
      socketPath: url.searchParams.get('socket') || undefined,
      ssl: url.searchParams.has('sslaccept') || undefined,
      // MySQL 8 needs this to log in without TLS. Only safe on this machine.
      allowPublicKeyRetrieval: isLocal,
    }),
  });
}

const prisma = globalThis.prisma || createClient();

if (ENV.IS_DEV) {
  globalThis.prisma = prisma;
}

export default prisma;
