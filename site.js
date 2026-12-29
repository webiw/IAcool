/* AI cool - newsletter mensuelle via Cloudflare Worker + Resend */
(function () {
  var NEWSLETTER_ENDPOINT = "https://aicool-newsletter.david-8a1.workers.dev";

  function initNewsletterForms() {
    var forms = document.querySelectorAll(".js-newsletter-form");
    if (!forms.length) return;

    forms.forEach(function (form) {
      var input = form.querySelector('input[type="email"]');
      var button = form.querySelector('button[type="submit"]');
      var status = form.querySelector(".newsletter-status");
      var sourceField = form.querySelector('input[name="source"]');

      // Champ honeypot invisible pour bloquer les robots sans gener les humains
      var hp = form.querySelector('input[name="company_fax"]');
      if (!hp) {
        hp = document.createElement("input");
        hp.type = "text";
        hp.name = "company_fax";
        hp.tabIndex = -1;
        hp.autocomplete = "off";
        hp.setAttribute("aria-hidden", "true");
        hp.style.cssText = "position:absolute;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;";
        form.appendChild(hp);
      }

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!input || !input.value.trim()) return;

        var email = input.value.trim();
        var source = sourceField ? sourceField.value : window.location.pathname;
        var endpoint = form.getAttribute("data-endpoint") || NEWSLETTER_ENDPOINT;

        if (button) button.disabled = true;
        if (status) {
          status.textContent = "Inscription en cours...";
          status.className = "newsletter-status";
        }

        fetch(endpoint, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email: email,
            source: source,
            company_fax: hp ? hp.value : ""
          })
        })
          .then(function (res) {
            return res.json().catch(function () {
              return {};
            }).then(function (data) {
              if (!res.ok || data.ok === false) {
                throw new Error(data.error || "HTTP " + res.status);
              }
              input.value = "";
              if (status) {
                status.textContent = "Merci ! Vous recevrez le prochain récap mensuel d'AI cool.";
                status.className = "newsletter-status is-ok";
              }
            });
          })
          .catch(function () {
            if (status) {
              status.textContent =
                "Impossible d'enregistrer pour l'instant. Écrivez à david@webiwant.com pour être ajouté.";
              status.className = "newsletter-status is-err";
            }
          })
          .finally(function () {
            if (button) button.disabled = false;
          });
      });
    });
  }

  // Image viewer: opens the .image-link files in a dialog with arrows.
  // Without JavaScript or <dialog> support, the links still open the file.
  function initLightbox() {
    var links = Array.prototype.slice.call(document.querySelectorAll(".image-strip .image-link"));
    if (!links.length || typeof HTMLDialogElement !== "function") return;

    var chevron = function (d) {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"></path></svg>';
    };
    var box = document.createElement("dialog");
    box.className = "lightbox";
    box.setAttribute("aria-label", "Images en grand");
    box.innerHTML =
      '<button type="button" class="lightbox-btn lightbox-prev" aria-label="Image précédente">' + chevron("M15 5l-7 7 7 7") + "</button>" +
      '<div class="lightbox-stage"><img alt=""></div>' +
      '<button type="button" class="lightbox-btn lightbox-next" aria-label="Image suivante">' + chevron("M9 5l7 7-7 7") + "</button>" +
      '<p class="lightbox-caption" aria-live="polite"></p>' +
      '<button type="button" class="lightbox-btn lightbox-close" aria-label="Fermer">' + chevron("M6 6l12 12M18 6L6 18") + "</button>";
    document.body.appendChild(box);

    var stage = box.querySelector(".lightbox-stage");
    var img = stage.querySelector("img");
    var caption = box.querySelector(".lightbox-caption");
    var index = 0;
    var touch = null;

    function show(i) {
      index = (i + links.length) % links.length;
      var link = links[index];
      var figure = link.closest("figure");
      var text = figure && figure.querySelector("figcaption");
      stage.classList.remove("is-zoomed");
      stage.scrollTo(0, 0);
      img.src = link.href;
      img.alt = link.querySelector("img").alt;
      caption.textContent = (index + 1) + " / " + links.length + (text ? " · " + text.textContent.trim() : "");
    }

    links.forEach(function (link, i) {
      link.addEventListener("click", function (event) {
        // Keep the browser shortcuts for opening a link in a new tab.
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        show(i);
        box.showModal();
        document.documentElement.classList.add("lightbox-open");
      });
    });

    box.querySelector(".lightbox-prev").addEventListener("click", function () { show(index - 1); });
    box.querySelector(".lightbox-next").addEventListener("click", function () { show(index + 1); });
    box.querySelector(".lightbox-close").addEventListener("click", function () { box.close(); });
    box.addEventListener("close", function () {
      document.documentElement.classList.remove("lightbox-open");
    });
    box.addEventListener("click", function (event) {
      if (event.target === box || event.target === stage) box.close();
    });
    box.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") { event.preventDefault(); show(index - 1); }
      if (event.key === "ArrowRight") { event.preventDefault(); show(index + 1); }
    });

    // Click or tap: switch between "fit to screen" and full size, around the clicked point.
    img.addEventListener("click", function (event) {
      var rect = img.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width;
      var y = (event.clientY - rect.top) / rect.height;
      if (stage.classList.toggle("is-zoomed")) {
        stage.scrollTo(x * img.offsetWidth - stage.clientWidth / 2, y * img.offsetHeight - stage.clientHeight / 2);
      }
    });

    // Swipe between images while the image fits the screen.
    stage.addEventListener("touchstart", function (event) {
      touch = event.touches.length === 1 && !stage.classList.contains("is-zoomed")
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : null;
    }, { passive: true });
    stage.addEventListener("touchend", function (event) {
      if (!touch) return;
      var dx = event.changedTouches[0].clientX - touch.x;
      var dy = event.changedTouches[0].clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
    });
  }

  function init() {
    initNewsletterForms();
    initLightbox();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
