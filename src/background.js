"use strict";

browser.runtime.onMessage.addListener(async (message) => {
  if (message?.type !== "list-winmail") return;

  const attachments = await browser.messages.listAttachments(message.messageId);
  const winmail = attachments.filter((attachment) => {
    const name = (attachment.name || "").toLower;
  });

  const matches = attachments.filter((attachment) => {
    const name = (attachment.name || "").toLowerCase();
    const type = (attachment.contentType || "").toLowerCase();
    return name === "winmail.dat" || name.endsWith(".dat") && type.includes("tnef") || type === "application/ms-tnef";
  });

  if (!matches.length) return { found: false, files: [] };

  const found = [];
  for (const attachment of matches) {
    const file = await browser.messages.getAttachmentFile(message.messageId, attachment.partName);
    const parsed = TnefParser.parse(await file.arrayBuffer());
    found.push(...parsed.files);
  }
  return { found: true, files: found.map(({ name, size }) => ({ name, size })) };
});

browser.runtime.onMessage.addListener(async (message) => {
  if (message?.type !== "save-winmail-file") return;
  const attachments = await browser.messages.listAttachments(message.messageId);
  const matches = attachments.filter((attachment) => {
    const name = (attachment.name || "").toLowerCase();
    const type = (attachment.contentType || "").toLowerCase();
    return name === "winmail.dat" || name.endsWith(".dat") && type.includes("tnef") || type === "application/ms-tnef";
  });

  for (const attachment of matches) {
    const file = await browser.messages.getAttachmentFile(message.messageId, attachment.partName);
    const parsed = TnefParser.parse(await file.arrayBuffer());
    const target = parsed.files.find((item) => item.name === message.fileName);
    if (target) {
      const blob = new Blob([target.data], { type: "application/octet-stream" });
      await browser.downloads.download({
        url: URL.createObjectURL(blob),
        filename: target.name,
        saveAs: true
      });
      return { saved: true };
    }
  }
  return { saved: false };
});
