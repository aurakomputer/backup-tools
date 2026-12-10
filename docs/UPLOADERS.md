# Uploaders Documentation

Uploaders define where your generated backup archives (`.sql.gz` or `.tar.gz`) are transferred after a backup client finishes running. Multiple uploaders can be configured simultaneously in `config.json`, and all uploads run in parallel.

---

## Supported Uploaders

1. [Telegram (`telegram`)](#1-telegram-uploader)
2. [Google Drive (`gdrive`)](#2-google-drive-uploader)

---

## 1. Telegram Uploader

Sends backup files directly to a Telegram chat, group, or channel using the Telegram Bot API.

> **Note:** Standard Telegram Bot API limits file uploads to **50 MB** per file. For larger archives, use the Google Drive uploader instead.

### Configuration Parameters

| Field    | Type               | Required | Description                                                        |
| :------- | :----------------- | :------- | :----------------------------------------------------------------- |
| `type`   | `"telegram"`       | Yes      | Must be set to `"telegram"`.                                       |
| `token`  | `string`           | Yes      | Your Telegram Bot API token obtained from `@BotFather`.            |
| `chatId` | `string \| number` | Yes      | Target user ID, group ID, or channel ID (e.g., `"-100123456789"`). |

### Example `config.json`

```json
{
  "uploaders": [
    {
      "type": "telegram",
      "token": "123456789:ABCdefGHIjklMNOpqrsTUVwxyz",
      "chatId": "-1001234567890"
    }
  ]
}
```

### Setup Guide

1. Open Telegram and message **[@BotFather](https://t.me/BotFather)**.
2. Send `/newbot` and follow the instructions to create a bot and obtain your **Bot Token**.
3. Add your new bot to your target group or channel as an administrator (or start a direct message with the bot).
4. Retrieve your `chatId`:

- Send a test message to the group/bot.
- Visit `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates` in your browser and copy the `"id"` field inside the `"chat"` object.

---

## 2. Google Drive Uploader

Uploads backup files to a specified Google Drive folder using the Google Drive Resumable Upload API. Suitable for large backup files (hundreds of megabytes to gigabytes).

Supports two authentication methods:

- **OAuth2 Refresh Token** _(Recommended for personal `@gmail.com` accounts)_
- **Service Account** _(Recommended for Google Workspace Shared Drives)_

### Method A: OAuth2 Refresh Token (Personal Google Account)

Uses your personal Google Drive storage quota by authenticating via OAuth2.

#### Configuration Parameters

| Field          | Type       | Required | Description                                                     |
| -------------- | ---------- | -------- | --------------------------------------------------------------- |
| `type`         | `"gdrive"` | Yes      | Must be set to `"gdrive"`.                                      |
| `clientId`     | `string`   | Yes      | OAuth 2.0 Client ID from Google Cloud Console.                  |
| `clientSecret` | `string`   | Yes      | OAuth 2.0 Client Secret from Google Cloud Console.              |
| `refreshToken` | `string`   | Yes      | Long-lived OAuth2 Refresh Token generated via OAuth Playground. |
| `folderId`     | `string`   | Yes      | The ID of the destination Google Drive folder.                  |

#### Example `config.json`

```json
{
  "uploaders": [
    {
      "type": "gdrive",
      "clientId": "1234567890-abcdef.apps.googleusercontent.com",
      "clientSecret": "GOCSPX-xxxxxxxxxxxxxx",
      "refreshToken": "1//04xxxxxxxxxxxxxxxxxxxxxx",
      "folderId": "1A2B3C4D5E6F7G8H9I0J"
    }
  ]
}
```

#### Setup Guide (OAuth2)

1. Go to the **[Google Cloud Console](https://console.cloud.google.com/)** and create or select a project.
2. Navigate to **APIs & Services > Library**, search for **Google Drive API**, and click **Enable**.
3. Configure **APIs & Services > OAuth consent screen**:

- Select **External**, fill in the required app information, and click **Publish App** (to prevent your refresh token from expiring every 7 days).

4. Go to **APIs & Services > Credentials**, click **+ Create Credentials > OAuth client ID**:

- Choose **Web application** as the Application type.
- Under **Authorized redirect URIs**, add exact URI (without trailing slash):

```text
[https://developers.google.com/oauthplayground](https://developers.google.com/oauthplayground)

```

- Click **Create** and copy your **Client ID** and **Client Secret**.

5. Open **[Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground)**:

- Click the **Settings (gear icon)** in the top right corner:
- Set **OAuth flow** to `Server-side` and **Access type** to `Offline`.
- Check **Use your own OAuth credentials** and paste your **Client ID** and **Client Secret**.

- In **Step 1 (Select & authorize APIs)**, input the scope below and click **Authorize APIs**:

```text
[https://www.googleapis.com/auth/drive.file](https://www.googleapis.com/auth/drive.file)

```

- Sign in with your Google account and grant permission.
- In **Step 2 (Exchange authorization code for tokens)**, click **Exchange authorization code for tokens** and copy the **Refresh token**.

6. Open **[Google Drive](https://drive.google.com/)**, create or open your destination backup folder, and copy the **Folder ID** from the URL:

```text
[https://drive.google.com/drive/folders/](https://drive.google.com/drive/folders/)<FOLDER_ID>

```

---

### Method B: Service Account (Google Workspace Shared Drives)

> **Important:** Google Service Accounts have `0 GB` of standalone storage quota. This method only works if `folderId` points to a **Google Workspace Shared Drive**. For personal `@gmail.com` accounts, use **Method A (OAuth2 Refresh Token)** instead.

#### Configuration Parameters

| Field             | Type       | Required | Description                                                             |
| ----------------- | ---------- | -------- | ----------------------------------------------------------------------- |
| `type`            | `"gdrive"` | Yes      | Must be set to `"gdrive"`.                                              |
| `credentialsPath` | `string`   | Yes      | Absolute or relative path to your Google Service Account JSON key file. |
| `folderId`        | `string`   | Yes      | The ID of the destination folder inside a Shared Drive.                 |

#### Example `config.json`

```json
{
  "uploaders": [
    {
      "type": "gdrive",
      "credentialsPath": "/etc/backup-tools/gdrive-service-account.json",
      "folderId": "1A2B3C4D5E6F7G8H9I0J"
    }
  ]
}
```

#### Setup Guide (Service Account)

1. Enable **Google Drive API** in **[Google Cloud Console](https://console.cloud.google.com/)**.
2. Go to **IAM & Admin > Service Accounts**, click **Create Service Account**, then navigate to **Keys > Add Key > Create new key (JSON)** to download the key file.
3. Share your **Google Workspace Shared Drive** (or a folder inside it) with the `client_email` listed inside your JSON key file with **Content Manager** or **Editor** permissions.

---

## Using Multiple Uploaders

You can combine multiple uploaders in a single configuration file. Each backup file will be uploaded concurrently to every configured destination:

```json
{
  "backupDir": "./backups",
  "clients": [
    {
      "type": "sqlite",
      "database": "./data/production.sqlite"
    }
  ],
  "uploaders": [
    {
      "type": "telegram",
      "token": "123456789:ABCdefGHIjklMNOpqrsTUVwxyz",
      "chatId": "-1001234567890"
    },
    {
      "type": "gdrive",
      "clientId": "1234567890-abcdef.apps.googleusercontent.com",
      "clientSecret": "GOCSPX-xxxxxxxxxxxxxx",
      "refreshToken": "1//04xxxxxxxxxxxxxxxxxxxxxx",
      "folderId": "1A2B3C4D5E6F7G8H9I0J"
    }
  ]
}
```
