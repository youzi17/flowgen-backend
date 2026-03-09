import { TypeOrmModuleOptions } from '@nestjs/typeorm';

export function getDatabaseConfig(): TypeOrmModuleOptions {
  const host = process.env.DATABASE_HOST;
  const database = process.env.DATABASE_NAME;
  const username = process.env.DATABASE_USER;
  const password = process.env.DATABASE_PASSWORD;

  if (!host) throw new Error('DATABASE_HOST 未配置');
  if (!database) throw new Error('DATABASE_NAME 未配置');
  if (!username) throw new Error('DATABASE_USER 未配置');
  if (!password) throw new Error('DATABASE_PASSWORD 未配置');

  return {
    type: 'postgres',
    host,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    database,
    username,
    password,
    entities: [__dirname + '/../**/*.entity{.ts,.js}'],
    // 禁止自动同步，防止生产环境数据丢失，使用 synchronize 仅在开发环境
    synchronize: process.env.NODE_ENV !== 'production',
    logging: process.env.NODE_ENV === 'development',
  };
}
