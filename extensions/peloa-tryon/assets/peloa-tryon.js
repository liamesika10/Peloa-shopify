/* Peloa try-on — storefront behaviour.
   The shopper's photo is downscaled in the browser, sent once to the app
   through Shopify's signed app proxy, and never stored by us or by the theme. */
(function () {
  "use strict";

  var MAX_EDGE = 1280;     // downscale before upload: smaller payload, same result quality
  var JPEG_QUALITY = 0.86;

  var ERRORS = {
    consent_required: "צריך לאשר את השימוש בתמונה.",
    no_credits: "התצוגה לא זמינה כרגע בחנות הזו.",
    shopper_limit: "הגעת למספר התצוגות המותר להיום. אפשר לנסות שוב מחר.",
    shop_cap: "התצוגה לא זמינה כרגע בחנות הזו.",
    no_product_image: "למוצר הזה אין תמונה שאפשר להתאים.",
    photo_too_large: "התמונה גדולה מדי. אפשר לנסות תמונה אחרת.",
    bad_photo: "הקובץ הזה אינו תמונה.",
    generation_failed: "היצירה נכשלה. אפשר לנסות שוב עם תמונה אחרת.",
    unavailable: "השירות לא זמין כרגע.",
    network: "אין חיבור כרגע. אפשר לנסות שוב."
  };

  /** A stable per-browser id so the daily limit means something. Not personal. */
  function visitorId() {
    try {
      var k = "peloa_visitor";
      var v = localStorage.getItem(k);
      if (!v) {
        v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
        localStorage.setItem(k, v);
      }
      return v;
    } catch (e) {
      return "anon-" + Math.random().toString(36).slice(2);
    }
  }

  /** Reads a File and returns a downscaled JPEG data URL. */
  function toScaledDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, MAX_EDGE / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", JPEG_QUALITY));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("bad_photo")); };
      img.src = url;
    });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function loader(markSrc, text) {
    var wrap = el("div", "peloa-load");
    wrap.innerHTML =
      '<span class="peloa-load__ring">' +
      '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle class="peloa-load__track" cx="50" cy="50" r="45"></circle>' +
      '<circle class="peloa-load__arc" cx="50" cy="50" r="45"></circle>' +
      "</svg></span>";
    var ring = wrap.firstChild;
    var mark = new Image();
    mark.src = markSrc;
    mark.alt = "";
    ring.appendChild(mark);
    wrap.appendChild(el("span", "peloa-load__text", text));
    return wrap;
  }

  function init(root) {
    if (root.dataset.peloaReady) return;
    root.dataset.peloaReady = "1";

    var strings = {};
    try {
      strings = JSON.parse(root.querySelector("[data-peloa-strings]").textContent);
    } catch (e) { /* defaults below */ }

    var proxy = root.dataset.proxy;
    var productId = "gid://shopify/Product/" + root.dataset.productId;
    var variantId = root.dataset.variantId;
    var markSrc = root.dataset.mark;

    var photoData = null;

    var modal = el("div", "peloa-modal");
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    document.body.appendChild(modal);

    function close() {
      modal.hidden = true;
      photoData = null;            // drop the photo as soon as the dialog closes
      document.body.style.overflow = "";
    }

    function shell() {
      modal.innerHTML = "";
      var box = el("div", "peloa-modal__box");
      var head = el("div", "peloa-modal__head");
      var mark = new Image(); mark.src = markSrc; mark.alt = "Peloa";
      head.appendChild(mark);
      head.appendChild(el("h2", null, strings.title || "איך זה ייראה עליך"));
      var x = el("button", "peloa-modal__x", "×");
      x.type = "button";
      x.setAttribute("aria-label", strings.close || "סגירה");
      x.addEventListener("click", close);
      head.appendChild(x);
      box.appendChild(head);
      modal.appendChild(box);
      return box;
    }

    function showPicker(errorKey) {
      var box = shell();
      box.appendChild(el("p", "peloa-modal__intro", strings.intro || ""));

      var drop = el("label", "peloa-drop");
      var input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      var preview = el("div");
      var label = el("div", "peloa-drop__label", strings.choose || "בחירת תמונה");
      var hint = el("div", "peloa-drop__hint", "JPG או PNG");
      drop.appendChild(input);
      drop.appendChild(preview);
      drop.appendChild(label);
      drop.appendChild(hint);
      box.appendChild(drop);

      var consentLabel = el("label", "peloa-consent");
      var consent = document.createElement("input");
      consent.type = "checkbox";
      consentLabel.appendChild(consent);
      consentLabel.appendChild(el("span", null, strings.consent || ""));
      box.appendChild(consentLabel);
      box.appendChild(el("p", "peloa-privacy", strings.privacy || ""));

      var actions = el("div", "peloa-actions");
      var go = el("button", "peloa-btn peloa-btn--primary", strings.generate || "יצירת תצוגה");
      go.type = "button";
      go.disabled = true;
      actions.appendChild(go);
      box.appendChild(actions);

      if (errorKey) box.appendChild(el("div", "peloa-error", ERRORS[errorKey] || ERRORS.unavailable));

      function sync() { go.disabled = !(photoData && consent.checked); }
      consent.addEventListener("change", sync);

      input.addEventListener("change", function () {
        var file = input.files && input.files[0];
        if (!file) return;
        toScaledDataUrl(file).then(function (data) {
          photoData = data;
          preview.innerHTML = "";
          var im = new Image(); im.src = data; im.alt = "";
          preview.appendChild(im);
          label.textContent = strings.again || "תמונה אחרת";
          hint.textContent = "";
          sync();
        }).catch(function () {
          box.appendChild(el("div", "peloa-error", ERRORS.bad_photo));
        });
      });

      go.addEventListener("click", function () { run(consent.checked); });
    }

    function run(consented) {
      var box = shell();
      box.appendChild(loader(markSrc, strings.working || "יוצרים את התצוגה שלך"));

      fetch(proxy, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: productId,
          photo: photoData,
          visitorId: visitorId(),
          consent: consented === true
        })
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (!res.ok || !res.d.imageUrl) { showPicker(res.d && res.d.error); return; }
          showResult(res.d.imageUrl);
        })
        .catch(function () { showPicker("network"); });
    }

    function showResult(imageUrl) {
      photoData = null;            // the shopper's own photo is no longer needed
      var box = shell();
      var wrap = el("div", "peloa-result");
      var im = new Image(); im.src = imageUrl; im.alt = "";
      wrap.appendChild(im);
      box.appendChild(wrap);

      var actions = el("div", "peloa-actions");
      var again = el("button", "peloa-btn peloa-btn--ghost", strings.again || "תמונה אחרת");
      again.type = "button";
      again.addEventListener("click", function () { showPicker(); });

      var add = el("button", "peloa-btn peloa-btn--primary", strings.add || "הוספה לעגלה");
      add.type = "button";
      add.addEventListener("click", function () {
        add.disabled = true;
        fetch("/cart/add.js", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: Number(variantId), quantity: 1 })
        })
          .then(function () { window.location.href = "/cart"; })
          .catch(function () { add.disabled = false; });
      });

      actions.appendChild(again);
      actions.appendChild(add);
      box.appendChild(actions);
    }

    root.querySelector("[data-peloa-open]").addEventListener("click", function () {
      showPicker();
      modal.hidden = false;
      document.body.style.overflow = "hidden";
    });

    modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) close(); });
  }

  function boot() {
    document.querySelectorAll("[data-peloa-tryon]").forEach(init);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
