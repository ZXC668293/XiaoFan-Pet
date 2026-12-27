"use strict";

(() => {
  const chatApi = window.chat || {
    load: () => Promise.reject(new Error("对话窗口未就绪，请关闭后重试。")),
    send: () => Promise.resolve({ ok: false, message: "对话窗口未就绪。" }),
    retry: () => Promise.resolve({ ok: false, message: "对话窗口未就绪。" }),
    clear: () => Promise.resolve({ ok: false }),
    openSettings: () => {},
    close: () => window.close(),
    onUpdate: () => {},
    onProactive: () => {}
  };
  const $ = (id) => document.getElementById(id);
  const messagesEl = $("messages");
  const inputEl = $("input");
  const sendBtn = $("btn-send");
  const emptyEl = $("empty-state");
  let profileName = "小梵";
  let busy = false;
  let configBlocked = false;

  function setText(el, text) {
    el.textContent = text;
  }

  function scrollBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function updateEmptyState() {
    emptyEl.hidden = messagesEl.childElementCount > 0;
  }

  function makeMessage(role, text, extra) {
    const wrap = document.createElement("div");
    wrap.className = "msg " + role + (extra && extra.pending ? " pending" : "");
    if (role === "assistant") {
      const who = document.createElement("span");
      who.className = "who";
      setText(who, profileName);
      wrap.append(who);
      const lines = String(text || "").split(/\n+/).filter(Boolean);
      if (!lines.length) lines.push("");
      for (const line of lines) {
        const span = document.createElement("span");
        span.className = "line";
        setText(span, line);
        wrap.append(span);
      }
    } else {
      setText(wrap, text);
    }
    return wrap;
  }

  function makeRetry() {
    const button = document.createElement("button");
    button.className = "retry";
    button.type = "button";
    setText(button, "重试");
    button.addEventListener("click", async () => {
      if (busy) return;
      button.disabled = true;
      try {
        const res = await chatApi.retry();
        if (res) renderUpdate(res);
      } catch (err) {
        setText($("notice-text"), "重试失败：" + (err && err.message ? err.message : String(err)));
        $("notice").classList.add("show");
      } finally {
        if (button.isConnected) button.disabled = false;
      }
    });
    return button;
  }

  function render(history) {
    messagesEl.innerHTML = "";
    setText($("chat-title"), "和" + profileName + "说话");
    setText($("empty-title"), "今天想和" + profileName + "聊点什么呢？");
    for (const item of Array.isArray(history) ? history : []) {
      if (item.role === "assistant") {
        messagesEl.append(makeMessage("assistant", item.content, item));
      } else if (item.role === "user") {
        messagesEl.append(makeMessage("user", item.content, item));
      } else if (item.role === "system") {
        messagesEl.append(makeMessage("system", item.content, item));
      } else if (item.role === "error") {
        const wrap = makeMessage("error", item.content, item);
        if (item.pending) wrap.append(makeRetry());
        messagesEl.append(wrap);
      }
    }
    updateEmptyState();
    scrollBottom();
  }

  function renderUpdate(data) {
    if (!data) return;
    if (data.name) profileName = data.name;
    if (data.history) render(data.history);
    configBlocked = data.configured === false;
    busy = !!data.pending;
    setBusy(busy);
    renderNotice(data);
  }

  function renderNotice(data) {
    const notice = data && data.notice ? String(data.notice) : "";
    $("notice").classList.toggle("show", !!notice);
    if (notice) setText($("notice-text"), notice);
  }

  function setBusy(value) {
    busy = value;
    sendBtn.disabled = value || configBlocked;
  }

  async function send() {
    const text = inputEl.value.trim();
    if (!text || busy || configBlocked) return;
    inputEl.value = "";
    setBusy(true);
    try {
      const res = await chatApi.send(text);
      if (res && res.history) renderUpdate(res);
      if (res && res.ok === false && res.needSettings) inputEl.value = text;
    } catch (err) {
      inputEl.value = text;
      setText($("notice-text"), "发送失败：" + (err && err.message ? err.message : String(err)));
      $("notice").classList.add("show");
      setBusy(false);
    }
    inputEl.focus();
  }

  function appendLiveLine(text) {
    messagesEl.append(makeMessage("assistant", "【主动】" + text, {}));
    updateEmptyState();
    scrollBottom();
  }

  window.addEventListener("DOMContentLoaded", () => {
    $("btn-close").addEventListener("click", () => chatApi.close());
    $("btn-settings").addEventListener("click", () => chatApi.openSettings("api"));
    $("btn-notice").addEventListener("click", () => chatApi.openSettings("api"));
    $("btn-clear").addEventListener("click", async () => {
      if (busy) return;
      await chatApi.clear();
      inputEl.focus();
    });
    sendBtn.addEventListener("click", send);
    inputEl.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        send();
      }
    });
    chatApi.onUpdate(renderUpdate);
    chatApi.onProactive((line) => {
      const text = line && line.text ? String(line.text) : "";
      if (text) appendLiveLine(text);
    });
    chatApi
      .load()
      .then((data) => {
        profileName = (data && data.name) || "小梵";
        if (data && data.history) render(data.history);
        renderNotice(data);
        configBlocked = !!(data && data.configured === false);
        busy = !!(data && data.pending);
        setBusy(busy);
        inputEl.focus();
      })
      .catch((err) => {
        messagesEl.append(makeMessage("error", "加载对话失败：" + (err && err.message ? err.message : String(err))));
        updateEmptyState();
      });
  });
})();
