"use strict";

const status = document.getElementById("status");
const list = document.getElementById("files");
const preview = document.getElementById("preview");
let currentMessageId;
let objectUrl;

function bytesLabel(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KiB`;
  return `${(size / 1024 / 1024).toFixed(1)} MiB`;
}

function bytesFromBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function showPreview(file) {
  preview.replaceChildren();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  const bytes = bytesFromBase64(file.data);
  const extension = file.name.split(".").pop().toLowerCase();
  const imageTypes = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp" };
  const textTypes = new Set(["txt", "csv", "log", "md", "json", "xml", "ics"]);

  if (imageTypes[extension]) {
    objectUrl = URL.createObjectURL(new Blob([bytes], { type: imageTypes[extension] }));
    const image = document.createElement("img");
    image.src = objectUrl;
    image.alt = file.name;
    image.className = "preview-image";
    preview.append(image);
  } else if (textTypes.has(extension)) {
    const pre = document.createElement("pre");
    pre.textContent = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    preview.append(pre);
  } else {
    const note = document.createElement("p");
    note.textContent = "この形式はポップアップ内でプレビューできません。保存ボタンから開いてください。";
    preview.append(note);
  }
  preview.hidden = false;
}

async function load() {
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const message = tabs[0] && await browser.messageDisplay.getDisplayedMessage(tabs[0].id);
    if (!message) throw new Error("現在表示中のメッセージがありません。");
    currentMessageId = message.id;

    const result = await browser.runtime.sendMessage({ type: "list-winmail", messageId: message.id });
    if (result?.error) throw new Error(result.error);
    if (!result?.found) {
      status.textContent = "このメッセージにはwinmail.datが見つかりませんでした。";
      return;
    }
    if (!result.files.length) {
      status.textContent = "抽出可能なファイルがありません。";
      return;
    }

    status.textContent = `${result.files.length}件のファイルが見つかりました`;
    for (const file of result.files) {
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.className = "name";
      label.textContent = `${file.name} (${bytesLabel(file.size)})`;

      const actions = document.createElement("span");
      actions.className = "actions";
      const previewButton = document.createElement("button");
      previewButton.textContent = "表示";
      previewButton.addEventListener("click", () => showPreview(file));
      const saveButton = document.createElement("button");
      saveButton.textContent = "保存";
      saveButton.addEventListener("click", async () => {
        saveButton.disabled = true;
        const saved = await browser.runtime.sendMessage({
          type: "save-winmail-file",
          messageId: currentMessageId,
          fileId: file.id
        });
        if (saved?.error) status.textContent = `エラー: ${saved.error}`;
        else if (saved?.saved) status.textContent = `${file.name} の保存を開始しました。`;
        saveButton.disabled = false;
      });
      actions.append(previewButton, saveButton);
      li.append(label, actions);
      list.append(li);
    }
  } catch (error) {
    status.textContent = `エラー: ${error.message}`;
  }
}

load();
