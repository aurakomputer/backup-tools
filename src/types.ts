// types.ts
// src/types.ts

export type ClientType = "mariadb" | "postgresql" | string;
export type UploaderType = "telegram" | string;

export interface BaseClientConfig {
  type: ClientType;
  host: string;
  port: number;
  user: string;
  password?: string;
  database?: string;
  databases?: string[] | string;
}
export interface SQLiteClientConfig {
  type: "sqlite";
  database?: string;
  databases?: string[] | string;
}

export interface FolderClientConfig {
  type: "folder" | "file";
  path?: string;
  paths?: string[] | string;
  exclude?: string[];
}

export type ClientConfig = BaseClientConfig | SQLiteClientConfig;

export interface TelegramUploaderConfig {
  type: "telegram";
  token: string;
  chatId: string | number;
}

export interface GoogleDriveBaseConfig {
  type: "gdrive";
  folderId: string;
  /** Hapus file backup di folder tujuan yang lebih tua dari N hari (opsional) */
  retentionDays?: number;
  /** Simpan hanya N file backup terbaru, hapus sisanya (opsional) */
  maxFiles?: number;
}

export interface GoogleDriveOAuthConfig extends GoogleDriveBaseConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export interface GoogleDriveServiceAccountConfig extends GoogleDriveBaseConfig {
  credentialsPath: string;
}

export type GoogleDriveUploaderConfig = GoogleDriveOAuthConfig | GoogleDriveServiceAccountConfig;

export type UploaderConfig =
  | TelegramUploaderConfig
  | GoogleDriveUploaderConfig
  | { type: string; [key: string]: any };

export interface Config {
  backupDir: string;
  clients: BaseClientConfig[];
  uploaders: UploaderConfig[];
}

export interface ClientRunner {
  run(): Promise<string[]>;
}

export interface UploaderRunner {
  upload(): Promise<void>;
}
