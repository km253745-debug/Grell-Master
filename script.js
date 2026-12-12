(function () {
  "use strict";

  var STORAGE_KEY = "grill_master_clean_v5";
  var PINS = {
    w1: "1111",
    w2: "4444",
    w3: "5555",
    kitchen: "2222",
    admin: "0000"
  };

  var pendingRole = null;
  var showSalesBox = false;
  var tempDishImg = "";
  var tempQrImg = "";
  var waiterSoundOn = true;
  var kitchenSoundOn = true;
  var audioCtx = null;

  function byId(id) {
    return document.getElementById(id);
  }

  function queryAll(sel) {
    try {
      return document.querySelectorAll(sel);
    } catch (e) {
      return [];
    }
  }

  function egp(amount) {
    var num = Number(amount);
    if (isNaN(num)) num = 0;
    return String(num) + " جنيه";
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function currentTime() {
    try {
      return new Date().toLocaleTimeString("ar-EG", {
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (e) {
      return "12:00";
    }
  }

  function getDefaultState() {
    return {
      role: null,
      table: 1,
      waiterName: "ويتر 1",
      chefName: "محمد محسن",
      waiters: ["ويتر 1", "ويتر 2", "ويتر 3"],
      chefs: ["محمد محسن", "كريم عادل"],
      cat: "الكل",
      search: "",
      offer: "خصم 15% على عروض التوفير اليوم",
      insta: {
        recipient: "جريل ماستر - Grill Master",
        phone: "01012345678",
        handle: "grillmaster@instapay",
        qr: ""
      },
      menu: [
        {
          id: "1",
          name: "برجر جريل ماستر على اللهب",
          cat: "برجر على اللهب",
          price: 199,
          offer: true,
          desc: "لحم مشوي على الفحم مع صوص جريل خاص",
          img: ""
        },
        {
          id: "2",
          name: "دبل سماش فحم وشيدر",
          cat: "برجر على اللهب",
          price: 235,
          offer: false,
          desc: "قطعتان لحم مشوي مع بصل مكرمل وخبز محمص",
          img: ""
        },
        {
          id: "3",
          name: "ستيك ريب آي مشوي",
          cat: "مشويات",
          price: 420,
          offer: false,
          desc: "ستيك مشوي على الفحم مع زبدة الأعشاب",
          img: ""
        },
        {
          id: "4",
          name: "ميكس جريل فحم",
          cat: "مشويات",
          price: 480,
          offer: true,
          desc: "كفتة وشيش وريش مشوية على الفحم",
          img: ""
        },
        {
          id: "5",
          name: "بطاطس مقرمشة",
          cat: "مقبلات",
          price: 95,
          offer: false,
          desc: "بطاطس مقرمشة مع صوص جبن",
          img: ""
        },
        {
          id: "6",
          name: "ليمون نعناع فريش",
          cat: "مشروبات",
          price: 55,
          offer: false,
          desc: "مشروب بارد منعش",
          img: ""
        }
      ],
      cart: [],
      orders: [],
      calls: [],
      expenses: [],
      instaLogs: []
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultState();
      var parsed = JSON.parse(raw);
      var base = getDefaultState();
      for (var key in parsed) {
        if (Object.prototype.hasOwnProperty.call(parsed, key)) {
          base[key] = parsed[key];
        }
      }
      if (!base.insta) base.insta = getDefaultState().insta;
      if (!Array.isArray(base.menu)) base.menu = getDefaultState().menu;
      if (!Array.isArray(base.cart)) base.cart = [];
      if (!Array.isArray(base.orders)) base.orders = [];
      if (!Array.isArray(base.calls)) base.calls = [];
      if (!Array.isArray(base.expenses)) base.expenses = [];
      if (!Array.isArray(base.instaLogs)) base.instaLogs = [];
      return base;
    } catch (e) {
      return getDefaultState();
    }
  }

  var state = loadState();
  tempQrImg = state.insta.qr || "";

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function playAlert(baseFreq) {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(function () {});
      }
      var f = baseFreq || 960;
      var notes = [f, f * 1.25, f * 1.5, f * 1.25];
      for (var i = 0; i < notes.length; i++) {
        var t = audioCtx.currentTime + i * 0.13;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(notes[i], t);
        gain.gain.setValueAtTime(0.95, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.24);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      }
    } catch (e) {}
  }

  function ringWaiter() {
    if (waiterSoundOn) playAlert(960);
  }

  function ringKitchen() {
    if (kitchenSoundOn) playAlert(680);
  }

  function openScreen(screenId) {
    var screens = queryAll(".screen");
    for (var i = 0; i < screens.length; i++) {
      screens[i].classList.remove("active");
    }
    var target = byId(screenId);
    if (target) target.classList.add("active");
  }

  function calcItemPrice(dish) {
    var p = Number(dish && dish.price) || 0;
    return dish && dish.offer ? Math.round(p * 0.85) : p;
  }

  function calcCartTotal() {
    var sum = 0;
    for (var i = 0; i < state.cart.length; i++) {
      sum += (Number(state.cart[i].price) || 0) * (Number(state.cart[i].qty) || 0);
    }
    return sum;
  }

  function calcCartCount() {
    var count = 0;
    for (var i = 0; i < state.cart.length; i++) {
      count += Number(state.cart[i].qty) || 0;
    }
    return count;
  }

  function updateCartBadge() {
    var badge = byId("cartCount");
    if (badge) badge.textContent = String(calcCartCount());
  }

  function showNotice(msg) {
    var box = byId("clientNoticeBox");
    if (!box) return;
    box.textContent = msg;
    box.classList.remove("hidden");
  }

  function openCartPanel() {
    if (byId("cartTableNum")) byId("cartTableNum").textContent = String(state.table);
    if (byId("orderResultBanner")) byId("orderResultBanner").classList.add("hidden");
    renderCart();
    if (byId("cartSection")) byId("cartSection").classList.remove("hidden");
  }

  function renderMenu() {
    var grid = byId("menuGrid");
    if (!grid) return;
    var q = String(state.search || "").trim().toLowerCase();
    var items = [];
    for (var i = 0; i < state.menu.length; i++) {
      var m = state.menu[i];
      var catOk =
        state.cat === "الكل" ||
        (state.cat === "عروض التوفير" ? Boolean(m.offer) : m.cat === state.cat);
      var qOk =
        !q ||
        String(m.name || "").toLowerCase().indexOf(q) !== -1 ||
        String(m.desc || "").toLowerCase().indexOf(q) !== -1;
      if (catOk && qOk) items.push(m);
    }

    if (!items.length) {
      grid.innerHTML = '<div class="panel-card"><p class="muted-text">لا توجد أصناف مطابقة.</p></div>';
      return;
    }

    var cards = [];
    for (var j = 0; j < items.length; j++) {
      var dish = items[j];
      var priceNow = calcItemPrice(dish);
      var imgHtml = dish.img
        ? ['<img src="', esc(dish.img), '" class="dish-img" alt="', esc(dish.name), '" />'].join("")
        : [
            '<div class="dish-img" style="display:grid;place-items:center;font-weight:800;color:#eab308;">',
            esc(dish.cat),
            "</div>"
          ].join("");
      var offerTag = dish.offer ? '<span class="offer-pill">خصم 15%</span>' : "";
      var oldPriceTag = dish.offer ? ['<span class="price-old">', egp(dish.price), "</span>"].join("") : "";

      cards.push(
        [
          '<article class="dish-card">',
          "<div>",
          imgHtml,
          '<div class="dish-body">',
          '<div class="dish-top"><h3 class="dish-title">',
          esc(dish.name),
          "</h3>",
          offerTag,
          "</div>",
          '<p class="dish-desc">',
          esc(dish.desc),
          "</p>",
          "</div>",
          "</div>",
          '<div class="dish-foot">',
          '<div class="price-box"><span class="price-now">',
          egp(priceNow),
          "</span>",
          oldPriceTag,
          "</div>",
          '<button type="button" class="btn btn-primary btn-sm" data-add="',
          esc(dish.id),
          '">+</button>',
          "</div>",
          "</article>"
        ].join("")
      );
    }
    grid.innerHTML = cards.join("");

    var addBtns = grid.querySelectorAll("[data-add]");
    for (var k = 0; k < addBtns.length; k++) {
      addBtns[k].addEventListener("click", function () {
        var id = this.getAttribute("data-add");
        var dishFound = null;
        for (var x = 0; x < state.menu.length; x++) {
          if (state.menu[x].id === id) {
            dishFound = state.menu[x];
            break;
          }
        }
        if (!dishFound) return;
        var existing = null;
        for (var y = 0; y < state.cart.length; y++) {
          if (state.cart[y].id === dishFound.id) {
            existing = state.cart[y];
            break;
          }
        }
        if (existing) {
          existing.qty += 1;
        } else {
          state.cart.push({
            id: dishFound.id,
            name: dishFound.name,
            price: calcItemPrice(dishFound),
            qty: 1
          });
        }
        saveState();
        updateCartBadge();
        showNotice('تمت إضافة "' + dishFound.name + '" إلى السلة.');
        openCartPanel();
      });
    }
  }

  function renderClientOrders() {
    var box = byId("clientOrdersList");
    if (!box) return;
    var mine = [];
    for (var i = 0; i < state.orders.length; i++) {
      if (state.orders[i].table === state.table) mine.push(state.orders[i]);
    }
    if (!mine.length) {
      box.innerHTML = '<p class="muted-text">لا توجد طلبات لهذه الطاولة بعد.</p>';
      return;
    }
    var rows = [];
    for (var j = 0; j < mine.length; j++) {
      var ord = mine[j];
      var itemsTxt = [];
      for (var z = 0; z < ord.items.length; z++) {
        itemsTxt.push(ord.items[z].name + " ×" + String(ord.items[z].qty));
      }
      rows.push(
        [
          '<div class="order-card">',
          '<div class="order-head"><span>#',
          esc(ord.id),
          '</span><span class="status-tag">',
          esc(ord.payStatus),
          "</span></div>",
          '<div class="small-note">',
          esc(itemsTxt.join("، ")),
          "</div>",
          '<div class="small-note">',
          esc(ord.stageText),
          " — ",
          egp(ord.total),
          "</div>",
          "</div>"
        ].join("")
      );
    }
    box.innerHTML = rows.join("");
  }

  function getSelectedPayment() {
    var checked = document.querySelector('input[name="payMethod"]:checked');
    return checked ? checked.value : "cash";
  }

  function syncPaymentUi() {
    var method = getSelectedPayment();
    var ackEl = byId("instapayAckCheckbox");
    var acked = ackEl ? Boolean(ackEl.checked) : false;
    var instaBox = byId("instapayBox");
    if (instaBox) {
      if (method === "instapay") instaBox.classList.remove("hidden");
      else instaBox.classList.add("hidden");
    }
    var qrImg = byId("instapayQrImg");
    if (qrImg) {
      qrImg.src = state.insta.qr || "";
      if (state.insta.qr) qrImg.classList.remove("hidden");
      else qrImg.classList.add("hidden");
    }
    var btn = byId("confirmOrderBtn");
    if (btn) {
      btn.textContent = method === "instapay" ? "تم التحويل / تأكيد الطلب" : "تأكيد الطلب (دفع كاش)";
      btn.disabled = state.cart.length === 0 || (method === "instapay" && !acked);
    }
  }

  function renderCart() {
    var total = calcCartTotal();
    if (byId("cartTotalAmount")) byId("cartTotalAmount").textContent = egp(total);
    if (byId("instaAmountText")) byId("instaAmountText").textContent = egp(total);
    if (byId("instaRecipientText")) byId("instaRecipientText").textContent = state.insta.recipient;
    if (byId("instaPhoneText")) byId("instaPhoneText").textContent = state.insta.phone;
    if (byId("instaHandleText")) byId("instaHandleText").textContent = state.insta.handle;

    var qrImg = byId("instapayQrImg");
    if (qrImg) {
      qrImg.src = state.insta.qr || "";
      if (state.insta.qr) qrImg.classList.remove("hidden");
      else qrImg.classList.add("hidden");
    }

    var list = byId("cartItemsList");
    if (!list) return;
    if (!state.cart.length) {
      list.innerHTML = '<p class="muted-text">السلة فارغة.</p>';
      syncPaymentUi();
      return;
    }

    var rows = [];
    for (var i = 0; i < state.cart.length; i++) {
      var item = state.cart[i];
      rows.push(
        [
          '<div class="cart-item">',
          "<div><strong>",
          esc(item.name),
          '</strong><div class="small-note">',
          egp(item.price),
          " × ",
          String(item.qty),
          "</div></div>",
          '<div class="qty-controls">',
          '<button type="button" class="btn btn-ghost btn-sm" data-minus="',
          esc(item.id),
          '">-</button>',
          "<span>",
          String(item.qty),
          "</span>",
          '<button type="button" class="btn btn-ghost btn-sm" data-plus="',
          esc(item.id),
          '">+</button>',
          "</div>",
          "</div>"
        ].join("")
      );
    }
    list.innerHTML = rows.join("");

    var minusBtns = list.querySelectorAll("[data-minus]");
    for (var m = 0; m < minusBtns.length; m++) {
      minusBtns[m].addEventListener("click", function () {
        var id = this.getAttribute("data-minus");
        for (var idx = 0; idx < state.cart.length; idx++) {
          if (state.cart[idx].id === id) {
            state.cart[idx].qty -= 1;
            if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
            break;
          }
        }
        saveState();
        updateCartBadge();
        renderCart();
      });
    }

    var plusBtns = list.querySelectorAll("[data-plus]");
    for (var p = 0; p < plusBtns.length; p++) {
      plusBtns[p].addEventListener("click", function () {
        var id = this.getAttribute("data-plus");
        for (var idx = 0; idx < state.cart.length; idx++) {
          if (state.cart[idx].id === id) {
            state.cart[idx].qty += 1;
            break;
          }
        }
        saveState();
        updateCartBadge();
        renderCart();
      });
    }

    syncPaymentUi();
  }

  function renderClient() {
    if (byId("currentTableLabel")) byId("currentTableLabel").textContent = String(state.table);
    if (byId("offerText")) byId("offerText").textContent = state.offer || "خصم 15% على عروض التوفير اليوم";
    updateCartBadge();
    renderMenu();
    renderClientOrders();
  }

  function renderKitchen() {
    var chefSel = byId("activeChefSelect");
    if (chefSel) {
      var opts = [];
      for (var i = 0; i < state.chefs.length; i++) {
        var cName = state.chefs[i];
        opts.push(
          [
            '<option value="',
            esc(cName),
            '"',
            cName === state.chefName ? " selected" : "",
            ">",
            esc(cName),
            "</option>"
          ].join("")
        );
      }
      chefSel.innerHTML = opts.join("");
    }

    var queued = [];
    var prep = [];
    var ready = [];
    for (var j = 0; j < state.orders.length; j++) {
      var o = state.orders[j];
      if (o.status === "queued") queued.push(o);
      else if (o.status === "prep") prep.push(o);
      else if (o.status === "ready") ready.push(o);
    }

    var qBox = byId("kitchenQueuedList");
    if (qBox) {
      if (!queued.length) {
        qBox.innerHTML = '<p class="muted-text">لا توجد طلبات جديدة.</p>';
      } else {
        var qCards = [];
        for (var a = 0; a < queued.length; a++) {
          var qo = queued[a];
          var qItems = [];
          for (var x = 0; x < qo.items.length; x++) {
            qItems.push(qo.items[x].name + " ×" + String(qo.items[x].qty));
          }
          qCards.push(
            [
              '<div class="order-card">',
              '<div class="order-head"><span>طاولة ',
              String(qo.table),
              " • #",
              esc(qo.id),
              '</span><span class="status-tag">جاهز للتحضير</span></div>',
              '<p class="dish-desc">',
              esc(qItems.join("، ")),
              "</p>",
              '<button type="button" class="btn btn-primary btn-sm" data-start="',
              esc(qo.id),
              '">تجهيز الطلب</button>',
              "</div>"
            ].join("")
          );
        }
        qBox.innerHTML = qCards.join("");
      }
    }

    var pBox = byId("kitchenPreparingList");
    if (pBox) {
      if (!prep.length) {
        pBox.innerHTML = '<p class="muted-text">لا توجد طلبات قيد التجهيز.</p>';
      } else {
        var pCards = [];
        for (var b = 0; b < prep.length; b++) {
          var po = prep[b];
          var pItems = [];
          for (var y = 0; y < po.items.length; y++) {
            pItems.push(po.items[y].name + " ×" + String(po.items[y].qty));
          }
          var actBtn =
            po.chef === state.chefName
              ? [
                  '<button type="button" class="btn btn-gold btn-sm top-gap" data-ready="',
                  esc(po.id),
                  '">جاهز للتسليم</button>'
                ].join("")
              : ['<p class="small-note top-gap">محجوز لـ ', esc(po.chef || ""), "</p>"].join("");
          pCards.push(
            [
              '<div class="order-card locked">',
              '<div class="order-head"><span>طاولة ',
              String(po.table),
              " • #",
              esc(po.id),
              '</span><span class="status-tag">قيد التجهيز: ',
              esc(po.chef || ""),
              "</span></div>",
              '<p class="dish-desc">',
              esc(pItems.join("، ")),
              "</p>",
              actBtn,
              "</div>"
            ].join("")
          );
        }
        pBox.innerHTML = pCards.join("");
      }
    }

    var rBox = byId("kitchenReadyList");
    if (rBox) {
      if (!ready.length) {
        rBox.innerHTML = '<p class="muted-text">لا توجد طلبات جاهزة.</p>';
      } else {
        var rCards = [];
        for (var c = 0; c < ready.length; c++) {
          var ro = ready[c];
          var rItems = [];
          for (var z = 0; z < ro.items.length; z++) {
            rItems.push(ro.items[z].name + " ×" + String(ro.items[z].qty));
          }
          rCards.push(
            [
              '<div class="order-card ready">',
              '<div class="order-head"><span>طاولة ',
              String(ro.table),
              " • #",
              esc(ro.id),
              '</span><span class="status-tag">جاهز</span></div>',
              '<p class="dish-desc">',
              esc(rItems.join("، ")),
              "</p>",
              '<div class="small-note">جهّزه: <strong>',
              esc(ro.chef || ""),
              "</strong></div>",
              "</div>"
            ].join("")
          );
        }
        rBox.innerHTML = rCards.join("");
      }
    }

    var startBtns = queryAll("[data-start]");
    for (var s = 0; s < startBtns.length; s++) {
      startBtns[s].addEventListener("click", function () {
        var id = this.getAttribute("data-start");
        for (var idx = 0; idx < state.orders.length; idx++) {
          if (state.orders[idx].id === id) {
            state.orders[idx].status = "prep";
            state.orders[idx].chef = state.chefName || "شيف";
            state.orders[idx].stageText = "قيد التجهيز بواسطة: " + state.orders[idx].chef;
            break;
          }
        }
        saveState();
        renderKitchen();
      });
    }

    var readyBtns = queryAll("[data-ready]");
    for (var rBtn = 0; rBtn < readyBtns.length; rBtn++) {
      readyBtns[rBtn].addEventListener("click", function () {
        var id = this.getAttribute("data-ready");
        for (var idx = 0; idx < state.orders.length; idx++) {
          if (state.orders[idx].id === id) {
            state.orders[idx].status = "ready";
            state.orders[idx].stageText = "جاهز للتسليم (جهّزه: " + (state.orders[idx].chef || "شيف") + ")";
            break;
          }
        }
        saveState();
        renderKitchen();
        ringWaiter();
      });
    }
  }

  function renderWaiter() {
    if (byId("waiterAccountTitle")) {
      byId("waiterAccountTitle").textContent = state.waiterName || "شاشة الويتر";
    }
    var wSel = byId("activeWaiterNameSelect");
    if (wSel) {
      var wOpts = [];
      for (var i = 0; i < state.waiters.length; i++) {
        var wName = state.waiters[i];
        wOpts.push(
          [
            '<option value="',
            esc(wName),
            '"',
            wName === state.waiterName ? " selected" : "",
            ">",
            esc(wName),
            "</option>"
          ].join("")
        );
      }
      wSel.innerHTML = wOpts.join("");
    }

    var activeCalls = [];
    for (var j = 0; j < state.calls.length; j++) {
      if (!state.calls[j].done) activeCalls.push(state.calls[j]);
    }
    var readyOrders = [];
    for (var k = 0; k < state.orders.length; k++) {
      if (state.orders[k].status === "ready") readyOrders.push(state.orders[k]);
    }

    var alertBox = byId("waiterLiveAlertBanner");
    if (alertBox) {
      if (activeCalls.length) {
        var first = activeCalls[0];
        alertBox.classList.remove("hidden");
        alertBox.textContent =
          first.kind === "cash"
            ? "طاولة رقم " + String(first.table) + " — تحصيل كاش (" + egp(first.amount) + ")"
            : first.kind === "bill"
            ? "طاولة رقم " + String(first.table) + " تطلب الحساب"
            : "ترابيزة رقم " + String(first.table) + " تنادي الويتر الآن";
      } else if (readyOrders.length) {
        alertBox.classList.remove("hidden");
        alertBox.textContent = "أوردر ترابيزة رقم " + String(readyOrders[0].table) + " جاهز للاستلام";
      } else {
        alertBox.classList.add("hidden");
      }
    }

    var callsBox = byId("waiterCallsList");
    if (callsBox) {
      if (!activeCalls.length) {
        callsBox.innerHTML = '<p class="muted-text">لا توجد نداءات جديدة.</p>';
      } else {
        var cCards = [];
        for (var a = 0; a < activeCalls.length; a++) {
          var call = activeCalls[a];
          var msg =
            call.kind === "cash"
              ? "طاولة رقم " + String(call.table) + " — تحصيل كاش (" + egp(call.amount) + ")"
              : call.kind === "bill"
              ? "طاولة رقم " + String(call.table) + " — طلب الحساب"
              : "ترابيزة رقم " + String(call.table) + " تنادي الويتر الآن";
          var byLine = call.by ? ['<div class="small-note">مستلم بواسطة: <strong>', esc(call.by), "</strong></div>"].join("") : "";
          var actionHtml = !call.by
            ? ['<button type="button" class="btn btn-primary btn-sm" data-claim="', esc(call.id), '">استلام الطلب</button>'].join("")
            : call.by === state.waiterName
            ? ['<button type="button" class="btn btn-gold btn-sm" data-done="', esc(call.id), '">تم الاستلام</button>'].join("")
            : ['<span class="small-note">محجوز لـ ', esc(call.by), "</span>"].join("");

          cCards.push(
            [
              '<div class="order-card ',
              call.by ? "locked" : "",
              '">',
              '<div class="order-head"><span>طاولة ',
              String(call.table),
              '</span><span class="status-tag">',
              call.by ? "مستلم" : "جديد",
              "</span></div>",
              '<p class="dish-desc">',
              esc(msg),
              "</p>",
              byLine,
              '<div class="row-actions">',
              actionHtml,
              "</div>",
              "</div>"
            ].join("")
          );
        }
        callsBox.innerHTML = cCards.join("");
      }
    }

    var unpaid = [];
    for (var b = 0; b < state.orders.length; b++) {
      if (state.orders[b].status === "unpaid") unpaid.push(state.orders[b]);
    }
    var payBox = byId("waiterPendingPaymentsList");
    if (payBox) {
      if (!unpaid.length) {
        payBox.innerHTML = '<p class="muted-text">لا توجد مدفوعات معلقة.</p>';
      } else {
        var pCards = [];
        for (var cIdx = 0; cIdx < unpaid.length; cIdx++) {
          var uo = unpaid[cIdx];
          pCards.push(
            [
              '<div class="order-card">',
              '<div class="order-head"><span>طاولة ',
              String(uo.table),
              " • #",
              esc(uo.id),
              '</span><span class="status-tag">',
              uo.pay === "cash" ? "كاش" : "إنستاباي",
              "</span></div>",
              '<p class="dish-desc">المبلغ: <strong>',
              egp(uo.total),
              "</strong></p>",
              '<button type="button" class="btn btn-gold btn-sm" data-pay="',
              esc(uo.id),
              '">',
              uo.pay === "cash" ? "تأكيد استلام الكاش" : "تأكيد استلام الدفع",
              "</button>",
              "</div>"
            ].join("")
          );
        }
        payBox.innerHTML = pCards.join("");
      }
    }

    var readyBox = byId("waiterReadyOrdersList");
    if (readyBox) {
      if (!readyOrders.length) {
        readyBox.innerHTML = '<p class="muted-text">لا توجد طلبات جاهزة للتوصيل.</p>';
      } else {
        var rCards = [];
        for (var dIdx = 0; dIdx < readyOrders.length; dIdx++) {
          var ro = readyOrders[dIdx];
          var rItems = [];
          for (var x = 0; x < ro.items.length; x++) {
            rItems.push(ro.items[x].name + " ×" + String(ro.items[x].qty));
          }
          rCards.push(
            [
              '<div class="order-card ready">',
              '<div class="order-head"><span>أوردر ترابيزة رقم ',
              String(ro.table),
              ' جاهز للاستلام</span><span class="status-tag">#',
              esc(ro.id),
              "</span></div>",
              '<p class="dish-desc">',
              esc(rItems.join("، ")),
              "</p>",
              '<button type="button" class="btn btn-primary btn-sm top-gap" data-deliver="',
              esc(ro.id),
              '">تم الاستلام والتوصيل</button>',
              "</div>"
            ].join("")
          );
        }
        readyBox.innerHTML = rCards.join("");
      }
    }

    var claimBtns = queryAll("[data-claim]");
    for (var cl = 0; cl < claimBtns.length; cl++) {
      claimBtns[cl].addEventListener("click", function () {
        var id = this.getAttribute("data-claim");
        for (var i = 0; i < state.calls.length; i++) {
          if (state.calls[i].id === id && !state.calls[i].by) {
            state.calls[i].by = state.waiterName;
            break;
          }
        }
        saveState();
        renderWaiter();
      });
    }

    var doneBtns = queryAll("[data-done]");
    for (var dn = 0; dn < doneBtns.length; dn++) {
      doneBtns[dn].addEventListener("click", function () {
        var id = this.getAttribute("data-done");
        for (var i = 0; i < state.calls.length; i++) {
          if (state.calls[i].id === id) {
            state.calls[i].done = true;
            break;
          }
        }
        saveState();
        renderWaiter();
      });
    }

    var payBtns = queryAll("[data-pay]");
    for (var py = 0; py < payBtns.length; py++) {
      payBtns[py].addEventListener("click", function () {
        var id = this.getAttribute("data-pay");
        for (var i = 0; i < state.orders.length; i++) {
          if (state.orders[i].id === id) {
            var ord = state.orders[i];
            ord.status = "queued";
            ord.payStatus = "مدفوع — جاهز للمطبخ";
            ord.stageText = "مدفوع — جاهز للتحضير";
            if (ord.pay === "instapay") {
              state.instaLogs.unshift({
                id: ord.id,
                table: ord.table,
                amount: ord.total,
                by: state.waiterName,
                time: currentTime()
              });
            }
            for (var c = 0; c < state.calls.length; c++) {
              if (state.calls[c].orderId === ord.id) state.calls[c].done = true;
            }
            break;
          }
        }
        saveState();
        renderWaiter();
        ringKitchen();
      });
    }

    var deliverBtns = queryAll("[data-deliver]");
    for (var dl = 0; dl < deliverBtns.length; dl++) {
      deliverBtns[dl].addEventListener("click", function () {
        var id = this.getAttribute("data-deliver");
        for (var i = 0; i < state.orders.length; i++) {
          if (state.orders[i].id === id) {
            state.orders[i].status = "done";
            state.orders[i].stageText = "تم التسليم";
            break;
          }
        }
        saveState();
        renderWaiter();
      });
    }
  }

  function refreshQrPreview() {
    var qrEl = byId("adminQrPreviewImg");
    if (qrEl) {
      qrEl.src = tempQrImg || "";
      if (tempQrImg) qrEl.classList.remove("hidden");
      else qrEl.classList.add("hidden");
    }
    if (byId("previewRecipient")) {
      byId("previewRecipient").textContent =
        (byId("adminInstaRecipient") && byId("adminInstaRecipient").value) || state.insta.recipient;
    }
    if (byId("previewPhone")) {
      byId("previewPhone").textContent =
        (byId("adminInstaPhone") && byId("adminInstaPhone").value) || state.insta.phone;
    }
    if (byId("previewHandle")) {
      byId("previewHandle").textContent =
        (byId("adminInstaHandle") && byId("adminInstaHandle").value) || state.insta.handle;
    }
  }

  function renderAdmin() {
    var paid = [];
    var cash = 0;
    var insta = 0;
    for (var i = 0; i < state.orders.length; i++) {
      var o = state.orders[i];
      if (o.status !== "unpaid") {
        paid.push(o);
        if (o.pay === "cash") cash += Number(o.total) || 0;
        else if (o.pay === "instapay") insta += Number(o.total) || 0;
      }
    }
    var gross = cash + insta;
    var exp = 0;
    for (var j = 0; j < state.expenses.length; j++) {
      exp += Number(state.expenses[j].amount) || 0;
    }

    if (byId("statGrossSales")) byId("statGrossSales").textContent = egp(gross);
    if (byId("statCashSales")) byId("statCashSales").textContent = egp(cash);
    if (byId("statInstaSales")) byId("statInstaSales").textContent = egp(insta);
    if (byId("statExpenses")) byId("statExpenses").textContent = egp(exp);
    if (byId("statNetProfit")) byId("statNetProfit").textContent = egp(gross - exp);

    var detBox = byId("allDaySalesDetails");
    if (detBox) {
      if (showSalesBox) detBox.classList.remove("hidden");
      else detBox.classList.add("hidden");
    }
    if (showSalesBox && byId("dayOrdersDetailsList")) {
      if (!paid.length) {
        byId("dayOrdersDetailsList").innerHTML = '<p class="muted-text">لا توجد مبيعات اليوم.</p>';
      } else {
        var sCards = [];
        for (var k = 0; k < paid.length; k++) {
          var po = paid[k];
          sCards.push(
            [
              '<div class="order-card">',
              '<div class="order-head"><span>#',
              esc(po.id),
              " • طاولة ",
              String(po.table),
              '</span><span class="status-tag">',
              po.pay === "cash" ? "كاش" : "إنستاباي",
              "</span></div>",
              '<div class="small-note">',
              egp(po.total),
              " — ",
              esc(po.time || ""),
              "</div>",
              "</div>"
            ].join("")
          );
        }
        byId("dayOrdersDetailsList").innerHTML = sCards.join("");
      }
    }

    var logsBox = byId("instapayLogsList");
    if (logsBox) {
      if (!state.instaLogs.length) {
        logsBox.innerHTML = '<p class="muted-text">لا توجد سجلات إنستاباي اليوم.</p>';
      } else {
        var lCards = [];
        for (var l = 0; l < state.instaLogs.length; l++) {
          var lg = state.instaLogs[l];
          lCards.push(
            [
              '<div class="order-card ready">',
              '<div class="order-head"><span>طاولة ',
              String(lg.table),
              " • #",
              esc(lg.id),
              '</span><span class="status-tag">',
              egp(lg.amount),
              "</span></div>",
              '<div class="small-note">أكّده: <strong>',
              esc(lg.by),
              "</strong> — ",
              esc(lg.time),
              "</div>",
              "</div>"
            ].join("")
          );
        }
        logsBox.innerHTML = lCards.join("");
      }
    }

    var menuBox = byId("adminMenuList");
    if (menuBox) {
      var mCards = [];
      for (var m = 0; m < state.menu.length; m++) {
        var item = state.menu[m];
        mCards.push(
          [
            '<div class="admin-menu-row">',
            "<div><strong>",
            esc(item.name),
            '</strong><div class="small-note">',
            egp(item.price),
            "</div></div>",
            '<div class="roster-group">',
            '<input type="number" class="input-control compact-select" value="',
            esc(item.price),
            '" data-pr="',
            esc(item.id),
            '" />',
            '<button type="button" class="btn btn-outline btn-sm" data-savep="',
            esc(item.id),
            '">حفظ السعر</button>',
            '<button type="button" class="btn btn-gold btn-sm" data-off="',
            esc(item.id),
            '">',
            item.offer ? "إيقاف العرض" : "تفعيل عرض",
            "</button>",
            "</div>",
            "</div>"
          ].join("")
        );
      }
      menuBox.innerHTML = mCards.join("");
    }

    var savePriceBtns = queryAll("[data-savep]");
    for (var sp = 0; sp < savePriceBtns.length; sp++) {
      savePriceBtns[sp].addEventListener("click", function () {
        var id = this.getAttribute("data-savep");
        var inp = document.querySelector('[data-pr="' + id + '"]');
        var val = inp ? Number(inp.value) : 0;
        if (val > 0) {
          for (var x = 0; x < state.menu.length; x++) {
            if (state.menu[x].id === id) {
              state.menu[x].price = val;
              break;
            }
          }
          saveState();
          renderAdmin();
        }
      });
    }

    var offerBtns = queryAll("[data-off]");
    for (var ob = 0; ob < offerBtns.length; ob++) {
      offerBtns[ob].addEventListener("click", function () {
        var id = this.getAttribute("data-off");
        for (var x = 0; x < state.menu.length; x++) {
          if (state.menu[x].id === id) {
            state.menu[x].offer = !state.menu[x].offer;
            break;
          }
        }
        saveState();
        renderAdmin();
      });
    }

    tempQrImg = state.insta.qr || "";
    if (byId("adminInstaRecipient")) byId("adminInstaRecipient").value = state.insta.recipient;
    if (byId("adminInstaPhone")) byId("adminInstaPhone").value = state.insta.phone;
    if (byId("adminInstaHandle")) byId("adminInstaHandle").value = state.insta.handle;
    if (byId("adminDailyOffer")) byId("adminDailyOffer").value = state.offer;
    refreshQrPreview();
  }

  function syncView() {
    var cartBtn = byId("btnOpenCart");
    var logoutBtn = byId("btnLogout");
    if (cartBtn) cartBtn.classList.add("hidden");
    if (logoutBtn) logoutBtn.classList.add("hidden");

    if (!state.role) {
      if (byId("activeRoleBadge")) {
        byId("activeRoleBadge").textContent = "اختر دور الدخول للبدء";
      }
      openScreen("roleScreen");
      return;
    }

    if (logoutBtn) logoutBtn.classList.remove("hidden");

    if (state.role === "client") {
      if (byId("activeRoleBadge")) {
        byId("activeRoleBadge").textContent = "شاشة العميل • طاولة " + String(state.table);
      }
      if (cartBtn) cartBtn.classList.remove("hidden");
      openScreen("clientScreen");
      renderClient();
    } else if (state.role === "kitchen") {
      if (byId("activeRoleBadge")) {
        byId("activeRoleBadge").textContent = "شاشة المطبخ الموحدة";
      }
      openScreen("kitchenScreen");
      renderKitchen();
    } else if (state.role === "waiter") {
      if (byId("activeRoleBadge")) {
        byId("activeRoleBadge").textContent = "شاشة " + state.waiterName;
      }
      openScreen("waiterScreen");
      renderWaiter();
    } else if (state.role === "admin") {
      if (byId("activeRoleBadge")) {
        byId("activeRoleBadge").textContent = "لوحة الإدارة والمبيعات";
      }
      openScreen("adminScreen");
      renderAdmin();
    }
  }

  function askPin(target, title, sub) {
    pendingRole = target;
    if (byId("pinTitle")) byId("pinTitle").textContent = title;
    if (byId("pinSubtitle")) {
      byId("pinSubtitle").textContent = sub || "أدخل كلمة السر للمتابعة";
    }
    var pinInp = byId("pinInput");
    if (pinInp) {
      pinInp.type = "password";
      pinInp.setAttribute("autocomplete", "off");
      pinInp.value = "";
    }
    var err = byId("pinError");
    if (err) err.classList.add("hidden");
    openScreen("pinScreen");
    setTimeout(function () {
      if (pinInp) pinInp.focus();
    }, 30);
  }

  function checkPin() {
    var pinInp = byId("pinInput");
    var pin = pinInp ? String(pinInp.value || "").trim() : "";
    if (pendingRole === "kitchen" && pin === PINS.kitchen) {
      pendingRole = null;
      state.role = "kitchen";
      saveState();
      syncView();
      return;
    }
    if (pendingRole === "admin" && pin === PINS.admin) {
      pendingRole = null;
      state.role = "admin";
      saveState();
      syncView();
      return;
    }
    if (pendingRole === "waiter") {
      var wName = "";
      if (pin === PINS.w1) wName = "ويتر 1";
      else if (pin === PINS.w2) wName = "ويتر 2";
      else if (pin === PINS.w3) wName = "ويتر 3";
      if (wName) {
        pendingRole = null;
        state.role = "waiter";
        state.waiterName = wName;
        saveState();
        syncView();
        return;
      }
    }
    var err = byId("pinError");
    if (err) err.classList.remove("hidden");
  }

  function readImageFile(inputEl, callback) {
    var file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      if (typeof reader.result === "string") callback(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function bindEvents() {
    if (byId("chooseClientRole")) {
      byId("chooseClientRole").addEventListener("click", function () {
        if (byId("clientTableSelect")) {
          byId("clientTableSelect").value = String(state.table || 1);
        }
        openScreen("clientTableModalLike");
      });
    }

    if (byId("enterClientMenuBtn")) {
      byId("enterClientMenuBtn").addEventListener("click", function () {
        state.role = "client";
        state.table = Number(byId("clientTableSelect") && byId("clientTableSelect").value) || 1;
        saveState();
        syncView();
      });
    }

    var roleCards = queryAll(".role-card[data-role]");
    for (var rc = 0; rc < roleCards.length; rc++) {
      roleCards[rc].addEventListener("click", function () {
        var r = this.getAttribute("data-role");
        if (r === "waiter") {
          askPin("waiter", "دخول الويتر", "أدخل كلمة السر للمتابعة");
        } else {
          askPin("kitchen", "دخول المطبخ", "أدخل كلمة السر للمتابعة");
        }
      });
    }

    if (byId("openAdminLoginBtn")) {
      byId("openAdminLoginBtn").addEventListener("click", function () {
        askPin("admin", "الإدارة والمبيعات", "أدخل كلمة السر للمتابعة");
      });
    }

    var backBtns = queryAll("[data-back]");
    for (var bb = 0; bb < backBtns.length; bb++) {
      backBtns[bb].addEventListener("click", function () {
        pendingRole = null;
        openScreen(this.getAttribute("data-back"));
      });
    }

    if (byId("submitPinBtn")) byId("submitPinBtn").addEventListener("click", checkPin);
    if (byId("pinInput")) {
      byId("pinInput").type = "password";
      byId("pinInput").setAttribute("autocomplete", "off");
      byId("pinInput").addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          checkPin();
        }
      });
    }

    if (byId("btnLogout")) {
      byId("btnLogout").addEventListener("click", function () {
        pendingRole = null;
        if (byId("cartSection")) byId("cartSection").classList.add("hidden");
        state.role = null;
        saveState();
        syncView();
      });
    }

    if (byId("btnRefreshManual")) {
      byId("btnRefreshManual").addEventListener("click", function () {
        state = loadState();
        syncView();
      });
    }

    var catBtns = queryAll(".cat-btn");
    for (var cb = 0; cb < catBtns.length; cb++) {
      catBtns[cb].addEventListener("click", function () {
        for (var x = 0; x < catBtns.length; x++) catBtns[x].classList.remove("active");
        this.classList.add("active");
        state.cat = this.getAttribute("data-cat");
        renderMenu();
      });
    }

    if (byId("menuSearchInput")) {
      byId("menuSearchInput").addEventListener("input", function () {
        state.search = this.value;
        renderMenu();
      });
    }

    if (byId("btnCallWaiter")) {
      byId("btnCallWaiter").addEventListener("click", function () {
        state.calls.unshift({
          id: "call_" + String(Date.now()),
          kind: "call",
          table: state.table,
          done: false
        });
        saveState();
        showNotice("تم إرسال طلبك للويتر، سيصلك حالاً");
        ringWaiter();
      });
    }

    if (byId("btnRequestBill")) {
      byId("btnRequestBill").addEventListener("click", function () {
        var sum = 0;
        for (var i = 0; i < state.orders.length; i++) {
          if (state.orders[i].table === state.table && state.orders[i].status !== "done") {
            sum += Number(state.orders[i].total) || 0;
          }
        }
        state.calls.unshift({
          id: "bill_" + String(Date.now()),
          kind: "bill",
          table: state.table,
          amount: sum,
          done: false
        });
        saveState();
        showNotice("تم إرسال طلب الحساب للويتر، سيصلك حالاً");
        ringWaiter();
      });
    }

    if (byId("btnOpenCart")) {
      byId("btnOpenCart").addEventListener("click", openCartPanel);
    }

    if (byId("closeCartBtn")) {
      byId("closeCartBtn").addEventListener("click", function () {
        if (byId("cartSection")) byId("cartSection").classList.add("hidden");
      });
    }

    var payRadios = queryAll('input[name="payMethod"]');
    for (var pr = 0; pr < payRadios.length; pr++) {
      payRadios[pr].addEventListener("change", syncPaymentUi);
    }
    if (byId("instapayAckCheckbox")) {
      byId("instapayAckCheckbox").addEventListener("change", syncPaymentUi);
    }

    if (byId("copyInstaBtn")) {
      byId("copyInstaBtn").addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(state.insta.handle).catch(function () {});
        }
        if (byId("instapayFallbackMsg")) {
          byId("instapayFallbackMsg").textContent = "تم نسخ العنوان: " + state.insta.handle;
          byId("instapayFallbackMsg").classList.remove("hidden");
        }
      });
    }

    if (byId("openInstapayAppBtn")) {
      byId("openInstapayAppBtn").addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(state.insta.handle).catch(function () {});
        }
        var qrImg = byId("instapayQrImg");
        if (qrImg && state.insta.qr) {
          qrImg.src = state.insta.qr;
          qrImg.classList.remove("hidden");
        }
        window.location.href = "https://ipn.eg";
      });
    }

    if (byId("confirmOrderBtn")) {
      byId("confirmOrderBtn").addEventListener("click", function () {
        if (!state.cart.length) return;
        var m = getSelectedPayment();
        if (m === "instapay" && !(byId("instapayAckCheckbox") && byId("instapayAckCheckbox").checked)) {
          return;
        }

        var total = calcCartTotal();
        var id = "ORD-" + String(Date.now()).slice(-5);
        var copiedItems = [];
        for (var i = 0; i < state.cart.length; i++) {
          copiedItems.push({
            id: state.cart[i].id,
            name: state.cart[i].name,
            price: state.cart[i].price,
            qty: state.cart[i].qty
          });
        }

        state.orders.unshift({
          id: id,
          table: state.table,
          items: copiedItems,
          total: total,
          pay: m,
          payStatus: m === "instapay" ? "بانتظار تأكيد الدفع" : "بانتظار تحصيل الكاش",
          stageText: "بانتظار تأكيد الدفع",
          status: "unpaid",
          time: currentTime()
        });

        if (m === "cash") {
          state.calls.unshift({
            id: "cash_" + String(Date.now()),
            kind: "cash",
            orderId: id,
            table: state.table,
            amount: total,
            done: false
          });
        }
        ringWaiter();

        state.cart = [];
        if (byId("instapayAckCheckbox")) byId("instapayAckCheckbox").checked = false;
        saveState();
        updateCartBadge();
        renderCart();
        renderClientOrders();

        if (byId("orderResultBanner")) {
          byId("orderResultBanner").classList.remove("hidden");
          byId("orderResultBanner").textContent =
            m === "instapay"
              ? 'تم تسجيل الطلب ' + id + ' بحالة "بانتظار تأكيد الدفع".'
              : "تم إرسال طلب استدعاء للويتر لتحصيل " +
                egp(total) +
                " كاش من طاولة " +
                String(state.table) +
                " (" +
                id +
                ").";
        }
      });
    }

    if (byId("kitchenSoundBtn")) {
      byId("kitchenSoundBtn").addEventListener("click", function () {
        kitchenSoundOn = !kitchenSoundOn;
        this.textContent = kitchenSoundOn ? "صوت التنبيهات مفعّل ✓" : "تفعيل صوت التنبيهات";
        if (kitchenSoundOn) ringKitchen();
      });
    }

    if (byId("addChefBtn")) {
      byId("addChefBtn").addEventListener("click", function () {
        var inp = byId("newChefNameInput");
        var v = inp ? String(inp.value || "").trim() : "";
        if (!v) return;
        if (state.chefs.indexOf(v) === -1) state.chefs.push(v);
        state.chefName = v;
        if (inp) inp.value = "";
        saveState();
        renderKitchen();
      });
    }

    if (byId("activeChefSelect")) {
      byId("activeChefSelect").addEventListener("change", function () {
        state.chefName = this.value;
        saveState();
      });
    }

    if (byId("waiterSoundBtn")) {
      byId("waiterSoundBtn").addEventListener("click", function () {
        waiterSoundOn = !waiterSoundOn;
        this.textContent = waiterSoundOn ? "صوت الرنين مفعّل ✓" : "تفعيل صوت الرنين";
        if (waiterSoundOn) ringWaiter();
      });
    }

    if (byId("addWaiterBtn")) {
      byId("addWaiterBtn").addEventListener("click", function () {
        var inp = byId("newWaiterNameInput");
        var v = inp ? String(inp.value || "").trim() : "";
        if (!v) return;
        if (state.waiters.indexOf(v) === -1) state.waiters.push(v);
        state.waiterName = v;
        if (inp) inp.value = "";
        saveState();
        renderWaiter();
      });
    }

    if (byId("activeWaiterNameSelect")) {
      byId("activeWaiterNameSelect").addEventListener("change", function () {
        state.waiterName = this.value;
        saveState();
        renderWaiter();
      });
    }

    var tabBtns = queryAll(".tab-btn");
    for (var tb = 0; tb < tabBtns.length; tb++) {
      tabBtns[tb].addEventListener("click", function () {
        for (var x = 0; x < tabBtns.length; x++) tabBtns[x].classList.remove("active");
        var panels = queryAll(".admin-tab-panel");
        for (var p = 0; p < panels.length; p++) panels[p].classList.remove("active");
        this.classList.add("active");
        var targetPanel = byId(this.getAttribute("data-admin-tab"));
        if (targetPanel) targetPanel.classList.add("active");
      });
    }

    if (byId("toggleAllSalesBtn")) {
      byId("toggleAllSalesBtn").addEventListener("click", function () {
        showSalesBox = !showSalesBox;
        renderAdmin();
      });
    }

    if (byId("expenseForm")) {
      byId("expenseForm").addEventListener("submit", function (e) {
        e.preventDefault();
        var tInp = byId("expenseTitleInput");
        var aInp = byId("expenseAmountInput");
        var title = tInp ? String(tInp.value || "").trim() : "";
        var amount = aInp ? Number(aInp.value) : 0;
        if (!title || amount <= 0) return;
        state.expenses.unshift({ title: title, amount: amount });
        saveState();
        this.reset();
        renderAdmin();
      });
    }

    if (byId("dishGalleryBtn")) {
      byId("dishGalleryBtn").addEventListener("click", function () {
        if (byId("dishGalleryFile")) byId("dishGalleryFile").click();
      });
    }
    if (byId("dishCameraBtn")) {
      byId("dishCameraBtn").addEventListener("click", function () {
        if (byId("dishCameraFile")) byId("dishCameraFile").click();
      });
    }
    if (byId("dishGalleryFile")) {
      byId("dishGalleryFile").addEventListener("change", function () {
        readImageFile(this, function (u) {
          tempDishImg = u;
          if (byId("newDishPreview")) {
            byId("newDishPreview").src = u;
            byId("newDishPreview").classList.remove("hidden");
          }
        });
      });
    }
    if (byId("dishCameraFile")) {
      byId("dishCameraFile").addEventListener("change", function () {
        readImageFile(this, function (u) {
          tempDishImg = u;
          if (byId("newDishPreview")) {
            byId("newDishPreview").src = u;
            byId("newDishPreview").classList.remove("hidden");
          }
        });
      });
    }

    if (byId("addDishForm")) {
      byId("addDishForm").addEventListener("submit", function (e) {
        e.preventDefault();
        var nInp = byId("dishNameInput");
        var pInp = byId("dishPriceInput");
        var name = nInp ? String(nInp.value || "").trim() : "";
        var price = pInp ? Number(pInp.value) : 0;
        if (!name || price <= 0) return;
        state.menu.unshift({
          id: "m_" + String(Date.now()),
          name: name,
          cat: (byId("dishCategoryInput") && byId("dishCategoryInput").value) || "مشويات",
          price: price,
          desc: (byId("dishDescInput") && String(byId("dishDescInput").value || "").trim()) || "وجبة طازجة على الفحم",
          offer: Boolean(byId("dishOfferCheckbox") && byId("dishOfferCheckbox").checked),
          img: tempDishImg
        });
        saveState();
        this.reset();
        tempDishImg = "";
        if (byId("newDishPreview")) {
          byId("newDishPreview").src = "";
          byId("newDishPreview").classList.add("hidden");
        }
        renderAdmin();
      });
    }

    var instaFields = ["adminInstaRecipient", "adminInstaPhone", "adminInstaHandle"];
    for (var inf = 0; inf < instaFields.length; inf++) {
      var fieldEl = byId(instaFields[inf]);
      if (fieldEl) fieldEl.addEventListener("input", refreshQrPreview);
    }

    if (byId("qrGalleryBtn")) {
      byId("qrGalleryBtn").addEventListener("click", function () {
        if (byId("qrGalleryFile")) byId("qrGalleryFile").click();
      });
    }
    if (byId("qrCameraBtn")) {
      byId("qrCameraBtn").addEventListener("click", function () {
        if (byId("qrCameraFile")) byId("qrCameraFile").click();
      });
    }
    if (byId("qrGalleryFile")) {
      byId("qrGalleryFile").addEventListener("change", function () {
        readImageFile(this, function (u) {
          tempQrImg = u;
          refreshQrPreview();
        });
      });
    }
    if (byId("qrCameraFile")) {
      byId("qrCameraFile").addEventListener("change", function () {
        readImageFile(this, function (u) {
          tempQrImg = u;
          refreshQrPreview();
        });
      });
    }

    if (byId("saveInstapaySettingsBtn")) {
      byId("saveInstapaySettingsBtn").addEventListener("click", function () {
        state.insta = {
          recipient:
            (byId("adminInstaRecipient") && String(byId("adminInstaRecipient").value || "").trim()) ||
            state.insta.recipient,
          phone:
            (byId("adminInstaPhone") && String(byId("adminInstaPhone").value || "").trim()) ||
            state.insta.phone,
          handle:
            (byId("adminInstaHandle") && String(byId("adminInstaHandle").value || "").trim()) ||
            state.insta.handle,
          qr: tempQrImg || ""
        };
        state.offer =
          (byId("adminDailyOffer") && String(byId("adminDailyOffer").value || "").trim()) || state.offer;
        saveState();
        if (byId("instapaySavedMsg")) {
          byId("instapaySavedMsg").classList.remove("hidden");
          setTimeout(function () {
            if (byId("instapaySavedMsg")) byId("instapaySavedMsg").classList.add("hidden");
          }, 2000);
        }
      });
    }
  }

  function startApp() {
    bindEvents();
    syncView();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startApp);
  } else {
    startApp();
  }
})();