"use strict";

const HANDLED_MESSAGE_TYPES = new Set([
  "list-winmail",
  "preview-winmail-file",
  "save-winmail-file"
]);

function text(key) {
  return browser.i18n.getMessage(key) || key;
}

function isPossibleTnef(attachment) {
  const name = (attachment.name || "").trim().toLowerCase();
  const type = (attachment.contentType || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  return name === "winmail.dat" ||
    name.endsWith(".dat") ||
    type.includes("tnef") ||
    type.includes("ms-tnef");
}

async function getCandidates(messageId) {
  const attachments = await browser.messages.listAttachments(messageId);
  return attachments.filter(isPossibleTnef);
}

async function parseSource(messageId, sourceIndex, sources) {
  const attachment = sources[sourceIndex];

  if (!attachment) {
    throw new Error(text("errorAttachmentMissing"));
  }

  const file = await browser.messages.getAttachmentFile(
    messageId,
    attachment.partName
  );

  return TnefParser.parse(await file.arrayBuffer());
}

function localizeError(error) {
  const message = String(error?.message || "");

  if (/too small to be TNEF/i.test(message)) {
    return text("errorTooSmall");
  }
  if (/valid TNEF signature/i.test(message)) {
    return text("errorInvalidSignature");
  }
  if (/truncated attribute/i.test(message)) {
    return text("errorTruncatedAttribute");
  }
  if (/incomplete attribute header/i.test(message)) {
    return text("errorIncompleteHeader");
  }
  if (/too many records/i.test(message)) {
    return text("errorTooManyRecords");
  }
  if (/No attachment data was found/i.test(message)) {
    return text("errorNoAttachmentData");
  }
  if (/exceeds the 100 MiB safety limit/i.test(message)) {
    return text("errorInputTooLarge");
  }

  return message || text("errorUnknown");
}

function asBase64(bytes) {
  let binary = "";

  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + 0x8000)
    );
  }

  return btoa(binary);
}

async function handleMessage(message) {
  const sources = await getCandidates(message.messageId);

  if (message.type === "list-winmail") {
    if (!sources.length) {
      return {
        found: false,
        files: [],
        attachmentCount: 0,
        errors: []
      };
    }

    const files = [];
    const errors = [];

    for (let sourceIndex = 0; sourceIndex < sources.length; sourceIndex++) {
      try {
        const parsed = await parseSource(
          message.messageId,
          sourceIndex,
          sources
        );

        parsed.files.forEach((file, fileIndex) => {
          files.push({
            id: `${sourceIndex}:${fileIndex}`,
            name: file.name,
            size: file.size
          });
        });
      } catch (error) {
        const attachmentName =
          sources[sourceIndex].name || text("attachmentFallback");

        errors.push(
          `${attachmentName}: ${localizeError(error)}`
        );
      }
    }

    return {
      found: true,
      files,
      attachmentCount: sources.length,
      errors
    };
  }

  if (!sources.length) {
    throw new Error(text("errorAttachmentMissing"));
  }

  const [sourceText, fileText] = String(message.fileId || "").split(":");
  const sourceIndex = Number(sourceText);
  const fileIndex = Number(fileText);

  if (!Number.isInteger(sourceIndex) || !Number.isInteger(fileIndex)) {
    throw new Error(text("errorInvalidFileId"));
  }

  const parsed = await parseSource(
    message.messageId,
    sourceIndex,
    sources
  );

  const file = parsed.files[fileIndex];

  if (!file) {
    throw new Error(text("errorExtractedFileMissing"));
  }

  if (message.type === "preview-winmail-file") {
    if (file.size > 12 * 1024 * 1024) {
      throw new Error(text("errorPreviewTooLarge"));
    }

    return {
      name: file.name,
      size: file.size,
      data: asBase64(file.data)
    };
  }

  const url = URL.createObjectURL(
    new Blob([file.data], { type: "application/octet-stream" })
  );

  try {
    await browser.downloads.download({
      url,
      filename: file.name,
      saveAs: true
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return { saved: true };
}

/*
 * Keep this listener synchronous. Returning a Promise from an async listener
 * can claim responses for messages this add-on does not handle.
 */
function onRuntimeMessage(message, sender, sendResponse) {
  if (
    !message ||
    !HANDLED_MESSAGE_TYPES.has(message.type)
  ) {
    return false;
  }

  handleMessage(message)
    .then(sendResponse)
    .catch((error) => {
      sendResponse({
        error: localizeError(error)
      });
    });

  // Keep the response channel open only for messages handled above.
  return true;
}

browser.runtime.onMessage.addListener(onRuntimeMessage);