import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { GoogleDriveUploaderConfig, UploaderRunner } from "../types";

export default class GoogleDrive implements UploaderRunner {
  constructor(
    private filePath: string,
    private uploader: GoogleDriveUploaderConfig,
  ) {}

  private async getAccessTokenFromOAuth(
    clientId: string,
    clientSecret: string,
    refreshToken: string,
  ): Promise<string> {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(`Gagal refresh token OAuth2: ${JSON.stringify(tokenData)}`);
    }

    return tokenData.access_token;
  }

  private async getAccessTokenFromServiceAccount(credentialsPath: string): Promise<string> {
    const rawCreds = fs.readFileSync(credentialsPath, "utf-8");
    const creds = JSON.parse(rawCreds);

    const now = Math.floor(Date.now() / 1000);
    const header = { alg: "RS256", typ: "JWT" };
    const claimSet = {
      iss: creds.client_email,
      scope: "https://www.googleapis.com/auth/drive.file",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    };

    const encodeBase64Url = (obj: object) => Buffer.from(JSON.stringify(obj)).toString("base64url");

    const unsignedToken = `${encodeBase64Url(header)}.${encodeBase64Url(claimSet)}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsignedToken);
    const signature = signer.sign(creds.private_key, "base64url");

    const jwt = `${unsignedToken}.${signature}`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(`Gagal autentikasi Service Account: ${JSON.stringify(tokenData)}`);
    }

    return tokenData.access_token;
  }

  private async getAccessToken(): Promise<string> {
    if ("refreshToken" in this.uploader) {
      return this.getAccessTokenFromOAuth(
        this.uploader.clientId,
        this.uploader.clientSecret,
        this.uploader.refreshToken,
      );
    }
    return this.getAccessTokenFromServiceAccount(this.uploader.credentialsPath);
  }

  async upload(): Promise<void> {
    try {
      const accessToken = await this.getAccessToken();
      const filename = path.basename(this.filePath);
      const fileStat = fs.statSync(this.filePath);

      const initRes = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Length": String(fileStat.size),
          },
          body: JSON.stringify({
            name: filename,
            parents: [this.uploader.folderId],
          }),
        },
      );

      if (!initRes.ok) {
        const errText = await initRes.text();
        throw new Error(`Gagal memulai sesi upload: ${errText}`);
      }

      const uploadUrl = initRes.headers.get("Location");
      if (!uploadUrl) {
        throw new Error("URL upload sesi tidak ditemukan dari respons Google Drive");
      }

      const fileStream = Bun.file(this.filePath).stream();
      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Length": String(fileStat.size),
        },
        body: fileStream,
      });

      if (!uploadRes.ok) {
        const errText = await uploadRes.text();
        throw new Error(`Gagal mengirim data file: ${errText}`);
      }

      const result = await uploadRes.json();
      console.log(`[Google Drive] File ${filename} berhasil diunggah! (ID: ${result.id})`);

      await this.cleanupOldBackups(accessToken);
    } catch (err) {
      console.error(`[Google Drive Error] Gagal mengunggah ${this.filePath}:`, err);
    }
  }

  /**
   * Menghapus file backup lama berdasarkan retentionDays atau maxFiles
   */
  private async cleanupOldBackups(accessToken: string): Promise<void> {
    const { folderId, retentionDays, maxFiles } = this.uploader;
    if (!retentionDays && !maxFiles) return;

    const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const listUrl = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,createdTime)&orderBy=createdTime%20desc&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true`;

    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!listRes.ok) {
      const errText = await listRes.text();
      console.error(`[Google Drive Cleanup Error] Gagal mengambil daftar file: ${errText}`);
      return;
    }

    const data = await listRes.json();
    const files: Array<{ id: string; name: string; createdTime: string }> = data.files || [];
    const now = Date.now();
    const retentionMs = retentionDays ? retentionDays * 24 * 60 * 60 * 1000 : null;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fileAgeMs = now - new Date(file.createdTime).getTime();

      const isOverMaxFiles = maxFiles !== undefined && i >= maxFiles;
      const isExpired = retentionMs !== null && fileAgeMs > retentionMs;

      if (isOverMaxFiles || isExpired) {
        const delRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${file.id}?supportsAllDrives=true`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        if (delRes.ok) {
          console.log(`[Google Drive Cleanup] Menghapus backup lama: ${file.name}`);
        } else {
          console.error(
            `[Google Drive Cleanup] Gagal menghapus ${file.name}:`,
            await delRes.text(),
          );
        }
      }
    }
  }
}
