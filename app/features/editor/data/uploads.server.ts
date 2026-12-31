import { randomBytes } from "node:crypto";
import type { R2Bucket } from "@cloudflare/workers-types";
import { addressFrom } from "../model/address";

const megabyte = 1024 * 1024;

/**
 * Puts an editor's file in R2 and returns its site address. Each upload gets its own folder, so
 * nothing is ever replaced and readers' browsers may keep files for good. Only types that cannot
 * run code on the site are accepted; `stored-files.server.ts` names the type from the extension.
 */
export async function storeUpload(
  bucket: R2Bucket,
  name: string,
  size: number,
  body: ReadableStream | ArrayBuffer | string,
): Promise<{ address: string } | { error: string }> {
  const [, stem, extension] =
    /^(.*)\.(jpe?g|png|webp|gif|pdf)$/i.exec(name) ?? [];
  if (!extension) {
    return {
      error: "Only JPG, PNG, WebP and GIF pictures and PDFs can be uploaded.",
    };
  }
  const type = extension.toLowerCase();
  if (!(size > 0)) return { error: "This file is empty." };
  // Cloudflare refuses requests over 100 MB before they reach the site.
  if (type === "pdf" && size > 95 * megabyte)
    return { error: "PDFs can be up to 95 MB." };
  if (type !== "pdf" && size > 20 * megabyte)
    return { error: "Pictures can be up to 20 MB." };
  const folder = randomBytes(6).toString("hex");
  const key = `media/${folder}/${addressFrom(stem) || "file"}.${type}`;
  await bucket.put(key, body as Parameters<R2Bucket["put"]>[1]);
  return { address: `/${key}` };
}
