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

### Configuration Parameters

| Field             | Type       | Required | Description                                                             |
| ----------------- | ---------- | -------- | ----------------------------------------------------------------------- |
| `type`            | `"gdrive"` | Yes      | Must be set to `"gdrive"`.                                              |
| `credentialsPath` | `string`   | Yes      | Absolute or relative path to your Google Service Account JSON key file. |
| `folderId`        | `string`   | Yes      | The ID of the destination Google Drive folder.                          |

### Example `config.json`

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

### Setup Guide (Service Account)

1. Go to the **[Google Cloud Console](https://console.cloud.google.com/)** and create or select a project.
2. Navigate to **APIs & Services > Library**, search for **Google Drive API**, and click **Enable**.
3. Go to **IAM & Admin > Service Accounts** and click **Create Service Account**.
4. Open the newly created Service Account, go to the **Keys** tab, click **Add Key > Create new key**, select **JSON**, and save the downloaded file to your server.
5. Open **[Google Drive](https://drive.google.com/)**, create a folder for your backups, and share it with the `client_email` address found inside your JSON key file with **Editor** permissions.

- _Important:_ New Google Service Accounts have `0 GB` of standalone storage quota. Ensure the destination `folderId` belongs to a **Shared Drive** (Google Workspace) or a folder owned by a regular Google account shared with the Service Account.

6. Copy the **Folder ID** from the folder URL:

```text
[https://drive.google.com/drive/folders/](https://drive.google.com/drive/folders/)<FOLDER_ID>

```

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
      "credentialsPath": "./credentials/gdrive.json",
      "folderId": "1A2B3C4D5E6F7G8H9I0J"
    }
  ]
}
```
