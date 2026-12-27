"use strict";

(() => {
  const editApi = window.edit || {
    load: () => Promise.reject(new Error("设置窗口未就绪，请关闭后重试。")),
    save: () => Promise.resolve({ ok: false, message: "设置窗口未就绪。" }),
    fetchModels: () => Promise.resolve({ ok: false, error: "设置窗口未就绪。" }),
    test: () => Promise.resolve({ ok: false, error: "设置窗口未就绪。" }),
    close: () => window.close(),
    onView: () => {}
  };
  const $ = (id) => document.getElementById(id);
  const DEFAULTS = {
    name: "小梵",
    personality:
      "小梵是一个有点傲娇、爱喝酒、嘴上凶巴巴其实很关心主人的桌面精灵。她喜欢举杯和主人碰杯，偶尔会小小地撒娇、吃醋、吐槽，但从不伤害用户。",
    prompt:
      "你是“小梵”，住在用户电脑桌面上的桌宠。你只通过聊天气泡和用户说话，语言要简短、自然、口语化，句子不要太长。始终以小梵的身份和口吻说话。"
  };
  let loaded = null;
  let view = "api";

  function setText(el, text) {
    el.textContent = text;
  }

  function setStatus(id, text, kind) {
    const el = $(id);
    if (!el) return;
    setText(el, text);
    el.className = kind || "";
  }

  function currentApiFields() {
    const selected = $("model-select").value;
    const custom = $("model-custom").value.trim();
    return {
      baseUrl: $("baseUrl").value.trim(),
      apiKey: $("apiKey").value.trim(),
      model: custom || selected,
      temperature: Number($("temperature").value),
      maxTokens: Number($("maxTokens").value)
    };
  }

  function applyView(next) {
    view = next === "dialogue" ? "dialogue" : "api";
    for (const el of document.querySelectorAll("action[data-view]")) {
      if (el.dataset.view === view) el.setAttribute("data-active", "1");
      else el.removeAttribute("data-active");
    }
    $("title").textContent = view === "dialogue" ? "小梵 · 她是谁" : "小梵 · 连接她的 AI";
    document.title = $("title").textContent;
    requestAnimationFrame(fitEditHeight);
  }


  function fillModelSelect(models, current) {
    const select = $("model-select");
    const list = Array.isArray(models) ? models.slice() : [];
    if (current && !list.includes(current)) list.unshift(current);
    select.innerHTML = "";
    const empty = document.createElement("option");
    empty.value = "";
    empty.textContent = list.length ? "— 从列表选择 —" : "— 先获取模型列表 —";
    select.append(empty);
    for (const model of list) {
      const option = document.createElement("option");
      option.value = model;
      option.textContent = model;
      select.append(option);
    }
  }

  function fill(data) {
    loaded = data || {};
    const api = loaded.api || {};
    const profile = loaded.profile || DEFAULTS;
    $("baseUrl").value = api.baseUrl || "";
    $("apiKey").value = api.apiKey || "";
    $("temperature").value = Number.isFinite(Number(api.temperature)) ? Number(api.temperature) : 0.8;
    $("temperature-out").textContent = Number($("temperature").value).toFixed(2);
    $("maxTokens").value = api.maxTokens || 300;
    fillModelSelect(loaded.models || [], api.model || "");
    const select = $("model-select");
    if (api.model && (loaded.models || []).includes(api.model)) {
      select.value = api.model;
      $("model-custom").value = "";
    } else {
      select.value = "";
      $("model-custom").value = api.model || "";
    }
    $("d-name").value = profile.name || DEFAULTS.name;
    $("d-personality").value = profile.personality || DEFAULTS.personality;
    $("d-prompt").value = profile.prompt || DEFAULTS.prompt;
    applyView(loaded.view);
    requestAnimationFrame(fitEditHeight);
  }

  async function saveApi(showStatus) {
    const api = currentApiFields();
    const res = await editApi.save({ api });
    if (res && res.ok) {
      if (showStatus) setStatus("status", "已保存。她的 AI 已经接上啦。", "ok");
      return true;
    }
    setStatus("status", (res && res.message) || "保存失败。", "err");
    return false;
  }

  function overlay(text) {
    $("overlay-text").textContent = text || "处理中…";
    $("overlay").classList.add("show");
  }
  function overlayOff() {
    $("overlay").classList.remove("show");
  }

  async function fetchModels() {
    const payload = currentApiFields();
    if (!payload.baseUrl) {
      setText($("model-note"), "请先填写 API 地址。");
      return;
    }
    setText($("model-note"), "正在获取模型列表…");
    $("btn-fetch").disabled = true;
    try {
      const res = await editApi.fetchModels(payload);
      if (res && res.ok) {
        const current = payload.model;
        fillModelSelect(res.models || [], current);
        const select = $("model-select");
        if (current && (res.models || []).includes(current)) {
          select.value = current;
          $("model-custom").value = "";
        }
        setText(
          $("model-note"),
          "找到 " + (res.models || []).length + " 个模型" + ((res.models || []).length ? "" : "，请手动输入模型名。")
        );
        if (!current && (res.models || []).length) {
          select.value = res.models[0];
          loaded.models = res.models.slice();
        }
      } else {
        setText($("model-note"), (res && res.error) || "获取失败，可手动输入模型名。");
      }
    } catch (err) {
      setText($("model-note"), "获取失败：" + (err && err.message ? err.message : String(err)));
    } finally {
      $("btn-fetch").disabled = false;
    }
  }

  async function test(mode) {
    const ok = await saveApi(false);
    if (!ok) return;
    const api = currentApiFields();
    overlay(mode === "speech" ? "正在让模型说一句话…" : "正在测试连接…");
    setStatus("status", "", "");
    try {
      const res = await editApi.test({ mode, api });
      if (res && res.ok) {
        setStatus(
          "status",
          (mode === "speech" ? "连接成功，气泡测试已发送：" : "连接成功，模型回复：") + (res.text || ""),
          "ok"
        );
      } else {
        setStatus("status", (res && res.error) || "测试失败。", "err");
      }
    } catch (err) {
      setStatus("status", "测试失败：" + (err && err.message ? err.message : String(err)), "err");
    } finally {
      overlayOff();
    }
  }

  function fitEditHeight() {
    try {
      const d = window.dialogWin;
      if (!d || typeof d.resize !== "function") return;
      const targetWidth = view === "dialogue" ? 680 : 880;
      const active = document.querySelector("action[data-active]");
      const header = document.querySelector("header");
      const main = document.querySelector("main");
      if (!active || !header || !main) return;
      const style = getComputedStyle(main);
      const h =
        header.offsetHeight +
        active.offsetHeight +
        (parseFloat(style.paddingTop) || 0) +
        (parseFloat(style.paddingBottom) || 0) +
        18;
      d.resize(targetWidth, Math.min(820, Math.max(view === "dialogue" ? 420 : 520, h)));
    } catch {
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    $("btn-close").addEventListener("click", () => editApi.close());
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") editApi.close();
    });
    $("btn-toggle-key").addEventListener("click", () => {
      const input = $("apiKey");
      const hidden = input.type === "password";
      input.type = hidden ? "text" : "password";
      $("btn-toggle-key").textContent = hidden ? "隐藏" : "显示";
    });
    $("temperature").addEventListener("input", () => {
      $("temperature-out").textContent = Number($("temperature").value).toFixed(2);
    });
    $("model-select").addEventListener("change", () => {
      if ($("model-select").value) $("model-custom").value = "";
    });
    $("model-custom").addEventListener("input", () => {
      if ($("model-custom").value.trim()) $("model-select").value = "";
    });
    $("btn-fetch").addEventListener("click", fetchModels);
    $("btn-save").addEventListener("click", () => saveApi(true));
    $("btn-test").addEventListener("click", () => test("chat"));
    $("btn-test-speech").addEventListener("click", () => test("speech"));
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (view === "dialogue") $("d-save").click();
        else saveApi(true);
      }
    });
    $("d-save").addEventListener("click", async () => {
      const profile = { name: $("d-name").value.trim() || DEFAULTS.name, personality: $("d-personality").value.trim(), prompt: $("d-prompt").value.trim() };
      const res = await editApi.save({ profile });
      if (res && res.ok) setStatus("d-status", "已保存。之后的对话与主动互动都会使用这份人物设定。", "ok");
      else setStatus("d-status", (res && res.message) || "保存失败。", "err");
    });
    $("d-reset").addEventListener("click", () => {
      $("d-name").value = DEFAULTS.name;
      $("d-personality").value = DEFAULTS.personality;
      $("d-prompt").value = DEFAULTS.prompt;
      setStatus("d-status", "已恢复默认，请点击保存。", "ok");
    });
    editApi
      .load()
      .then(fill)
      .catch((err) => setStatus("status", "加载设置失败：" + (err && err.message ? err.message : String(err)), "err"));
    editApi.onView((next) => {
      applyView(next);
      requestAnimationFrame(fitEditHeight);
    });
  });
})();
