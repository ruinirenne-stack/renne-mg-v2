/* MG 动画共享价格：读取 Supabase 表 renne_mg_prices（公开可读），管理员改价走 RPC set_renne_mg_price（服务端校验密钥哈希）。读取失败时保留代码默认价。 */
(function () {
  var SB = "https://jxchpqzmzllzcdoqfjyx.supabase.co";
  var KEY = "sb_publishable_7PxK7AJrIa9YV5EbWTqmyg_6DMb1jxh";
  var HEAD = { apikey: KEY, Authorization: "Bearer " + KEY };

  function toast(msg, ok) {
    var t = document.getElementById("mg-price-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "mg-price-toast";
      t.style.cssText = "position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:99999;padding:10px 16px;border-radius:999px;color:#fff;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.25);max-width:90vw;text-align:center";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.background = ok ? "#1a9e54" : "#d33";
    t.style.display = "block";
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.style.display = "none"; }, 4000);
  }

  function applyPrices(rows) {
    if (!Array.isArray(rows) || typeof WORKS === "undefined") return;
    var changed = false;
    rows.forEach(function (r) {
      var p = Number(r.price);
      if (!r.work_id || !isFinite(p) || p < 0) return;
      WORKS.forEach(function (w) {
        if (w.code === r.work_id && Number(w.price) !== p) { w.price = p; changed = true; }
      });
    });
    if (changed && typeof render === "function") render();
    decorate();
  }

  function loadPrices() {
    fetch(SB + "/rest/v1/renne_mg_prices?select=work_id,price", { headers: HEAD, cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(applyPrices)
      .catch(function () { /* 读取失败：回退代码默认价，页面照常打开 */ });
  }

  function savePrice(code, input, status, btn) {
    var price = Number(input.value);
    if (!isFinite(price) || price < 0 || price > 9999) {
      status.textContent = "保存失败：价格不合法";
      toast("保存失败：价格不合法", false);
      return;
    }
    var token = "";
    try { token = localStorage.getItem("renne-visitor-token") || ""; } catch (e) {}
    if (!token) {
      token = window.prompt("请输入管理员/访客读取密钥（保存改价需要，密钥只存在本机浏览器，不会写进页面代码）：", "") || "";
      token = token.trim();
      if (!token) {
        status.textContent = "保存失败：未输入密钥";
        toast("保存失败：未输入密钥，价格未保存", false);
        return;
      }
      try { localStorage.setItem("renne-visitor-token", token); } catch (e) {}
    }
    btn.disabled = true;
    status.textContent = "保存中…";
    fetch(SB + "/rest/v1/rpc/set_renne_mg_price", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, HEAD),
      body: JSON.stringify({ p_token: token, p_work_id: code, p_price: price })
    })
      .then(function (r) {
        if (!r.ok) {
          return r.text().then(function (txt) {
            if (r.status === 401 || r.status === 403 || /unauthorized/i.test(txt)) {
              try { localStorage.removeItem("renne-visitor-token"); } catch (e) {}
              throw new Error("密钥不对，请重新保存并输入正确密钥");
            }
            throw new Error("HTTP " + r.status);
          });
        }
        return r.json().catch(function () { return {}; });
      })
      .then(function () {
        if (typeof WORKS !== "undefined") WORKS.forEach(function (w) { if (w.code === code) w.price = price; });
        if (typeof render === "function") render();
        decorate();
        toast(code + " 价格已保存为 " + price + "r，所有访客打开链接都能看到", true);
      })
      .catch(function (err) {
        btn.disabled = false;
        status.textContent = "保存失败：" + err.message;
        toast("保存失败：" + err.message, false);
      });
  }

  function decorate() {
    if (!document.body || !document.body.classList.contains("admin-on")) return;
    document.querySelectorAll(".admin-card[data-code]").forEach(function (card) {
      var code = card.getAttribute("data-code") || "";
      if (!/^MG\d{3}$/.test(code)) return;
      if (card.querySelector(".mg-price-edit")) return;
      var cur = "";
      if (typeof WORKS !== "undefined") WORKS.forEach(function (w) { if (w.code === code) cur = w.price; });
      var box = document.createElement("div");
      box.className = "mg-price-edit";
      box.style.cssText = "display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px;padding:8px;background:#fff7e6;border:1px dashed #e6a817;border-radius:10px";
      var label = document.createElement("span");
      label.textContent = "MG价格(元)";
      label.style.cssText = "font-size:13px;color:#8a5a00";
      var input = document.createElement("input");
      input.type = "number";
      input.min = "0";
      input.max = "9999";
      input.step = "0.01";
      input.value = cur;
      input.style.cssText = "width:84px;padding:6px 8px;border:1px solid #ccc;border-radius:8px;font-size:15px";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "保存价格";
      btn.style.cssText = "padding:6px 12px;border:0;border-radius:8px;background:#e6a817;color:#fff;font-size:14px;cursor:pointer";
      var status = document.createElement("span");
      status.style.cssText = "font-size:12px;color:#c00";
      btn.addEventListener("click", function (ev) { ev.stopPropagation(); savePrice(code, input, status, btn); });
      input.addEventListener("click", function (ev) { ev.stopPropagation(); });
      box.appendChild(label);
      box.appendChild(input);
      box.appendChild(btn);
      box.appendChild(status);
      card.appendChild(box);
    });
  }

  function start() {
    loadPrices();
    decorate();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; decorate(); }, 60);
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
