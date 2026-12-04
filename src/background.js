"use strict";

function isWinmailAttachment(attachment) {
  const name = (attachment.name || "").toLowerCase();
  const type = (attachment.contentType || "").split(";")[0].trim().toLowerCase();
  return name === "winmail.dat" ||
    (name.endsWith(".dat") && (type.includes("tnef") || type.includes("ms-tnef"))) ||
    type === "application/ms-tnef" || type === "application/vnd.ms-tnef";
}

function toBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function getExtractedFiles(messageId) {
  const attachments = await browser.messages.listAttachments(messageId);
  const sources = attachments.filter(isWinmailAttachment);
  if (!sources.length) return { found: false, files: [] };

  const files = [];
  for (let sourceIndex = 0; sourceIndex < sources.length; sourceIndex++) {
    const source = sources[sourceIndex];
    const sourceFile = await browser.messages.getAttachmentFile(messageId, source.partName);
    const parsed = TnefParser.parse(await sourceFile.arrayBuffer());
    for (let fileIndex = 0; fileIndex < parsed.files.length; fileIndex++) {
      const file = parsed.files[fileIndex];
      files.push({
        id: `${sourceIndex}:${fileIndex}`,
        name: file.name,
        size: file.size,
        data: toBase64(file.data)
      });
    }
  }
  return { found: true, files };
}

browser.runtime.onMessage.addListener(async (message) => {
  if (!message || !["list-winmail", "save-winmail-file"].includes(message.type)) return undefined;
  try {
    const result = await getExtractedFiles(message.messageId);
    if (message.type === "list-winmail") return result;

    const file = result.files.find((item) => item.id === message.fileId);
    if (!file) return { saved: false, error: "The selected extracted file was not found." };
    const binary = atob(file.data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
    await browser.downloads.download({ url: blobUrl, filename: file.name, saveAs: true });
    // Revoke after the download manager has had time to consume the URL.
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return { saved: true };
  } catch (error) {
    return { error: error.message || "Unable to read this winmail.dat file." };
  }
});
