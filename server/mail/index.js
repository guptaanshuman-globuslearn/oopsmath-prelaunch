// Mailer adapters. Every mailer has: send({ to, subject, text, html, headers? }) -> Promise<void>.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { maskEmail } from "../log.js";

/** Dev mailer: logs one short line and writes the full message to OUTBOX_DIR as .eml. */
export function createConsoleMailer({ outboxDir, from, logger }) {
  return {
    name: "console",
    async send(msg) {
      mkdirSync(outboxDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const file = join(outboxDir, `${stamp}-${randomBytes(3).toString("hex")}.eml`);
      writeFileSync(file, toEml({ from, ...msg }));
      logger?.info(`mail (console) to=${maskEmail(msg.to)} subject="${msg.subject}" -> ${file}`);
    },
  };
}

/** Amazon SES v2 mailer. Needs `npm i @aws-sdk/client-sesv2` and AWS credentials in the environment. */
export async function createSesMailer({ region, from, replyTo, configurationSet, logger }) {
  let sdk;
  try {
    sdk = await import("@aws-sdk/client-sesv2");
  } catch {
    throw new Error("MAIL_PROVIDER=ses needs the AWS SDK. Run: npm i @aws-sdk/client-sesv2");
  }
  const client = new sdk.SESv2Client({ region });
  return {
    name: "ses",
    async send(msg) {
      const headers = Object.entries(msg.headers || {}).map(([Name, Value]) => ({ Name, Value }));
      await client.send(new sdk.SendEmailCommand({
        FromEmailAddress: from,
        Destination: { ToAddresses: [msg.to] },
        ReplyToAddresses: replyTo ? [replyTo] : undefined,
        ConfigurationSetName: configurationSet || undefined,
        Content: {
          Simple: {
            Subject: { Data: msg.subject, Charset: "UTF-8" },
            Body: {
              Text: { Data: msg.text, Charset: "UTF-8" },
              ...(msg.html ? { Html: { Data: msg.html, Charset: "UTF-8" } } : {}),
            },
            ...(headers.length ? { Headers: headers } : {}),
          },
        },
      }));
      logger?.info(`mail (ses) to=${maskEmail(msg.to)} subject="${msg.subject}"`);
    },
  };
}

/** Test mailer: keeps messages in memory. */
export function createMemoryMailer() {
  const sent = [];
  return { name: "memory", sent, async send(msg) { sent.push(msg); } };
}

export async function createMailer(config, logger) {
  switch (config.mailProvider) {
    case "console":
      return createConsoleMailer({ outboxDir: config.outboxDir, from: config.mailFrom, logger });
    case "ses":
      return createSesMailer({
        region: config.awsRegion, from: config.mailFrom, replyTo: config.mailReplyTo,
        configurationSet: config.sesConfigurationSet, logger,
      });
    default:
      throw new Error(`Unknown MAIL_PROVIDER "${config.mailProvider}". Use "console" or "ses".`);
  }
}

function encodeHeader(v) {
  return /^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v).toString("base64")}?=`;
}

function toEml({ from, to, subject, text, html, headers = {} }) {
  const boundary = `b_${randomBytes(8).toString("hex")}`;
  const lines = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`),
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    text,
  ];
  if (html) lines.push(`--${boundary}`, "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: 8bit", "", html);
  lines.push(`--${boundary}--`, "");
  return lines.join("\r\n");
}
