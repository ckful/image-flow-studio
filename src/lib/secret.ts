import crypto from "node:crypto";

type SecretRecord = {
  apiKeyCiphertext: string | null;
  apiKeyIv: string | null;
  apiKeyTag: string | null;
};

function encryptionKey() {
  return crypto
    .createHash("sha256")
    .update(process.env.APP_SECRET || "local-dev-change-me")
    .digest();
}

export function encryptSecret(value: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);

  return {
    apiKeyCiphertext: encrypted.toString("base64"),
    apiKeyIv: iv.toString("base64"),
    apiKeyTag: cipher.getAuthTag().toString("base64"),
    apiKeyPreview:
      value.length > 8 ? `${value.slice(0, 4)}...${value.slice(-4)}` : "set",
  };
}

export function decryptSecret(record: SecretRecord) {
  if (!record.apiKeyCiphertext || !record.apiKeyIv || !record.apiKeyTag) {
    return null;
  }

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(record.apiKeyIv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(record.apiKeyTag, "base64"));

  return Buffer.concat([
    decipher.update(Buffer.from(record.apiKeyCiphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
