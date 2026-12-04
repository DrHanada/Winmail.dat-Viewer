"use strict";

function isPossibleTnef(attachment) {
  const name = (attachment.name || "").trim().toLowerCase();
  const type = (attachment.contentType || "").split(";")[0].trim().toLowerCase();
  return name === "winmail.dat" || name.endsWith(".dat") ||
    type.includes("tnef") || type.includes("ms-tnef");
}

async function getCandidates(messageId) {
  const attachments = await browser.messages.listAttachments(messageId);
  return attachments.filter(isPossibleTnef);
}

async function parseSource(messageId, sourceIndex, sources) {
  const attachment = sources[sourceIndex];
  if (!attachment) throw new Error("winmail.dat 添付が見つかりません。メールを選び直してお試しください。");
  const file = await browser.messages.getAttachmentFile(messageId, attachment.partName);
  return TnefParser.parse(await file.arrayBuffer());
}

function asBase64(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

browser.runtime.onMessage.addListener(async (message) => {
  if (!message || !["list-winmail", "preview-winmail-file", "save-winmail-file"].includes(message.type)) return undefined;
  try {
    const sources = await getCandidates(message.messageId);
    if (!sources.length) return { found: false, files: [], attachmentCount: 0 };

    if (message.type === "list-winmail") {
      const files = [];
      const errors = [];
      for (let sourceIndex = 0; sourceIndex < sources.length; sourceIndex++) {
        try {
          const parsed = await parseSource(message.messageId, sourceIndex, sources);
          parsed.files.forEach((file, fileIndex) => files.push({
            id: `${sourceIndex}:${fileIndex}`,
            name: file.name,
            size: file.size
          }));
        } catch (error) {
          errors.push(`${sources[sourceIndex].name || "添付ファイル"}: ${error.message}`);
        }
      }
      return { found: true, files, attachmentCount: sources.length, errors };
    }

    const [sourceText, fileText] = String(message.fileId || "").split(":");
    const sourceIndex = Number(sourceText);
    const fileIndex = Number(fileText);
    if (!Number.isInteger(sourceIndex) || !Number.isInteger(fileIndex)) throw new Error("ファイルの指定が不正です。");
    const parsed = await parseSource(message.messageId, sourceIndex, sources);
    const file = parsed.files[fileIndex];
    if (!file) throw new Error("抽出したファイルが見つかりません。もう一度メールを開いてください。");

    if (message.type === "preview-winmail-file") {
      if (file.size > 12 * 1024 * 1024) throw new Error("プレビューできる上限（12 MiB）を超えています。保存して開いてください。");
      return { name: file.name, size: file.size, data: asBase64(file.data) };
    }

    const url = URL.createObjectURL(new Blob([file.data], { type: "application/octet-stream" }));
    try {
      await browser.downloads.download({ url, filename: file.name, saveAs: true });
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }
    return { saved: true };
  } catch (error) {
    return { error: error?.message || "winmail.dat を読み取れませんでした。" };
  }
});
