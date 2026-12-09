"use strict";

function text(key, substitutions) {
  return browser.i18n.getMessage(key, substitutions) || key;
}

function localizeStaticContent() {
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = text(element.dataset.i18n);
  });

  document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
    element.setAttribute(
      "aria-label",
      text(element.dataset.i18nAriaLabel)
    );
  });

  document.title = text("popupTitle");
}

localizeStaticContent();

const status = document.getElementById("status");
const list = document.getElementById("files");
const preview = document.getElementById("preview");

let messageId;
let previewUrl;

function bytesLabel(size) {
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KiB`;
  }
  return `${(size / 1024 / 1024).toFixed(1)} MiB`;
}

function decodeBase64(value) {
  const binary = atob(value);
  const result = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    result[i] = binary.charCodeAt(i);
  }

  return result;
}

function setStatus(value, isError = false) {
  status.textContent = value;
  status.classList.toggle("error", isError);
}

function showError(error) {
  const message = error?.message || text("errorUnknown");
  setStatus(`${text("statusError")} ${message}`, true);
}

async function showPreview(file) {
  setStatus(`${file.name}: ${text("statusLoading")}`);

  const result = await browser.runtime.sendMessage({
    type: "preview-winmail-file",
    messageId,
    fileId: file.id
  });

  if (result?.error) {
    throw new Error(result.error);
  }

  preview.replaceChildren();

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = undefined;
  }

  const bytes = decodeBase64(result.data);
  const extension = file.name.split(".").pop().toLowerCase();

  const imageTypes = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    bmp: "image/bmp"
  };

  const textTypes = new Set([
    "txt",
    "csv",
    "log",
    "md",
    "json",
    "xml",
    "ics"
  ]);

  if (imageTypes[extension]) {
    previewUrl = URL.createObjectURL(
      new Blob([bytes], { type: imageTypes[extension] })
    );

    const image = document.createElement("img");
    image.src = previewUrl;
    image.alt = file.name;
    image.className = "preview-image";
    preview.append(image);
  } else if (textTypes.has(extension)) {
    const pre = document.createElement("pre");
    pre.textContent = new TextDecoder("utf-8", {
      fatal: false
    }).decode(bytes);
    preview.append(pre);
  } else {
    const note = document.createElement("p");
    note.textContent = text("previewUnsupported");
    preview.append(note);
  }

  preview.hidden = false;
  setStatus(`${file.name} (${bytesLabel(file.size)})`);
}

function createFileRow(file) {
  const row = document.createElement("li");

  const label = document.createElement("span");
  label.className = "name";
  label.textContent = `${file.name} (${bytesLabel(file.size)})`;

  const actions = document.createElement("span");
  actions.className = "actions";

  const previewButton = document.createElement("button");
  previewButton.textContent = text("buttonDisplay");
  previewButton.title = text("buttonDisplayTitle");
  previewButton.addEventListener("click", () => {
    showPreview(file).catch(showError);
  });

  const saveButton = document.createElement("button");
  saveButton.textContent = text("buttonSave");
  saveButton.title = text("buttonSaveTitle");
  saveButton.addEventListener("click", async () => {
    saveButton.disabled = true;

    try {
      const result = await browser.runtime.sendMessage({
        type: "save-winmail-file",
        messageId,
        fileId: file.id
      });

      if (result?.error) {
        throw new Error(result.error);
      }

      setStatus(
        text("statusSaveStarted", file.name)
      );
    } catch (error) {
      showError(error);
    } finally {
      saveButton.disabled = false;
    }
  });

  actions.append(previewButton, saveButton);
  row.append(label, actions);

  return row;
}

async function load() {
  try {
    const tabs = await browser.tabs.query({
      active: true,
      currentWindow: true
    });

    const tab = tabs[0];
    const message = tab &&
      await browser.messageDisplay.getDisplayedMessage(tab.id);

    if (!message) {
      setStatus(text("statusSelectEmail"), true);
      return;
    }

    messageId = message.id;

    const result = await browser.runtime.sendMessage({
      type: "list-winmail",
      messageId
    });

    if (result?.error) {
      throw new Error(result.error);
    }

    if (!result?.found) {
      setStatus(text("statusNoWinmail"), true);
      return;
    }

    if (!result.files.length) {
      const details = result.errors?.length
        ? `\n${result.errors.join("\n")}`
        : "";

      setStatus(`${text("statusNoFiles")}${details}`, true);
      return;
    }

    setStatus(
      text("statusFoundFiles", String(result.files.length))
    );

    result.files.forEach((file) => {
      list.append(createFileRow(file));
    });
  } catch (error) {
    showError(error);
  }
}

load();