export interface AppConfig {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
}

export function getAppConfig(): AppConfig {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET 未配置');
  }
  return {
    port: Number(process.env.PORT ?? 3000),
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  };
}
