import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { GoogleDriveUploaderConfig, UploaderRunner } from "../types";

export default class GoogleDrive implements UploaderRunner {
  constructor(
    private filePath: string,
    private uploader: GoogleDriveUploaderConfig,
  ) {}

  /**
   * Membuat JWT dan menukarnya dengan Access Token Google OAuth2
   */
  private async getAccessToken(): Promise<string> {
    const rawCreds = fs.readFileSync(this.uploader.credentialsPath, "utf-8");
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
      throw new Error(`Gagal autentikasi Google Drive: ${JSON.stringify(tokenData)}`);
    }

    return tokenData.access_token;
  }

  /**
   * Mengunggah file menggunakan Resumable Upload API (aman untuk file besar)
   */
  async upload(): Promise<void> {
    try {
      const accessToken = await this.getAccessToken();
      const filename = path.basename(this.filePath);
      const fileStat = fs.statSync(this.filePath);

      // 1. Inisiasi sesi Resumable Upload & metadata file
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

      // 2. Stream isi file langsung ke URL sesi upload (hemat memori)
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
    } catch (err) {
      console.error(`[Google Drive Error] Gagal mengunggah ${this.filePath}:`, err);
    }
  }
}
