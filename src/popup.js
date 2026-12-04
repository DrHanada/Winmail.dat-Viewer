"use strict";

const status = document.getElementById("status");
const list = document.getElementById("files");

function bytesLabel(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KiB`;
  return `${(size / 1024 / 1024).toFixed(1)} MiB`;
}

async function load() {
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const message = await browser.messageDisplay.getDisplayedMessage(tabs[0].id);
    if (!message) throw new Error("現在表示中のメッセージがありません。");

    const result = await browser.runtime.sendMessage({ type: "list-winmail", messageId: message.id });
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

      const button = document.createElement("button");
      button.textContent = "保存";
      button.addEventListener("click", async () => {
        button.disabled = true;
        await browser.runtime.sendMessage({
          type: "save-winmail-file",
          messageId: message.id,
          fileName: file.name
        });
        button.disabled = false;
      });

      li.append(label, button);
      list.append(li);
    }
  } catch (error) {
    status.textContent = `エラー: ${error.message}`;
  }
}

load();
