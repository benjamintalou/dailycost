export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variable d'environnement manquante : ${name}`);
  }
  return value;
}

export function driveFolderPath(): string {
  return process.env.DRIVE_FOLDER_PATH || "APPS/dailycost/data";
}

export function appUrl(): string {
  return process.env.APP_URL || "http://localhost:6001";
}
