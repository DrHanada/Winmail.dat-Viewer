"use strict";

const status = document.getElementById("status");
const list = document.getElementById("files");
const preview = document.getElementById("preview");
let messageId;
let previewUrl;

function bytesLabel(size) {
  if (size < 1024) return `${size} B / ${size} バイト`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KiB / ${(size / 1024).toFixed(1)} キロバイト`;
  return `${(size / 1024 / 1024).toFixed(1)} MiB / ${(size / 1024 / 1024).toFixed(1)} メガバイト`;
}

function decodeBase64(value) {
  const binary = atob(value);
  const result = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) result[i] = binary.charCodeAt(i);
  return result;
}

function setStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
}

async function showPreview(file) {
  setStatus(`${file.name}: Loading / 読み込み中...`);
  const result = await browser.runtime.sendMessage({ type: "preview-winmail-file", messageId, fileId: file.id });
  if (result?.error) throw new Error(result.error);
  preview.replaceChildren();
  if (previewUrl) URL.revokeObjectURL(previewUrl);

  const bytes = decodeBase64(result.data);
  const extension = file.name.split(".").pop().toLowerCase();
  const imageTypes = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp" };
  const textTypes = new Set(["txt", "csv", "log", "md", "json", "xml", "ics"]);

  if (imageTypes[extension]) {
    previewUrl = URL.createObjectURL(new Blob([bytes], { type: imageTypes[extension] }));
    const image = document.createElement("img");
    image.src = previewUrl;
    image.alt = file.name;
    image.className = "preview-image";
    preview.append(image);
  } else if (textTypes.has(extension)) {
    const pre = document.createElement("pre");
    pre.textContent = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    preview.append(pre);
  } else {
    const note = document.createElement("p");
    note.textContent = "Popup preview is unavailable for this format. Use SAVE / この形式はポップアップで表示できません。SAVEを使用してください。";
    preview.append(note);
  }
  preview.hidden = false;
  setStatus(`${file.name} (${bytesLabel(file.size)})`);
}

async function load() {
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    const message = tab && await browser.messageDisplay.getDisplayedMessage(tab.id);
    if (!message) {
      setStatus("Select an email first / 先にメールを選択してください。", true);
      return;
    }

    messageId = message.id;
    const result = await browser.runtime.sendMessage({ type: "list-winmail", messageId });
    if (result?.error) throw new Error(result.error);
    if (!result?.found) {
      setStatus("winmail.dat was not found in this email / このメールにwinmail.datが見つかりません。", true);
      return;
    }
    if (!result.files.length) {
      const detail = result.errors?.length ? `\n${result.errors.join("\n")}` : "";
      setStatus(`No extractable files found / 抽出可能なファイルが見つかりませんでした。${detail}`, true);
      return;
    }

    setStatus(`Found ${result.files.length} file(s) / ${result.files.length}件のファイルが見つかりました。`);

    for (const file of result.files) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      label.className = "name";
      label.textContent = `${file.name} (${bytesLabel(file.size)})`;

      const actions = document.createElement("span");
      actions.className = "actions";

      const previewButton = document.createElement("button");
      previewButton.textContent = "DISP";
      previewButton.title = "Display / 表示";
      previewButton.addEventListener("click", () => {
        showPreview(file).catch((error) => setStatus(error.message, true));
      });

      const saveButton = document.createElement("button");
      saveButton.textContent = "SAVE";
      saveButton.title = "Save / 保存";
      saveButton.addEventListener("click", async () => {
        saveButton.disabled = true;
        try {
          const saved = await browser.runtime.sendMessage({ type: "save-winmail-file", messageId, fileId: file.id });
          if (saved?.error) throw new Error(saved.error);
          setStatus(`Save started for ${file.name} / ${file.name}の保存を開始しました。`);
        } catch (error) {
          setStatus(error.message, true);
        } finally {
          saveButton.disabled = false;
        }
      });

      actions.append(previewButton, saveButton);
      row.append(label, actions);
      list.append(row);
    }
  } catch (error) {
    setStatus(`Error / エラー: ${error.message}`, true);
  }
}

load();
