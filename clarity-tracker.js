/**
 * Unified Microsoft Clarity Event, Click, Scroll & Tag Tracker
 * Project ID: zjpxw3xhsh
 */
(function (window, document) {
  "use strict";

  var CLARITY_ID = "zjpxw3xhsh";

  // Ensure Clarity queue exists even before external script finishes loading
  window.clarity = window.clarity || function () {
    (window.clarity.q = window.clarity.q || []).push(arguments);
  };

  // Load Clarity tag if not already injected on the page
  if (!document.querySelector('script[src*="clarity.ms/tag/"]')) {
    var t = document.createElement("script");
    t.async = true;
    t.src = "https://www.clarity.ms/tag/" + CLARITY_ID;
    var firstScript = document.getElementsByTagName("script")[0];
    if (firstScript && firstScript.parentNode) {
      firstScript.parentNode.insertBefore(t, firstScript);
    } else if (document.head) {
      document.head.appendChild(t);
    }
  }

  function sanitizeTagValue(value) {
    if (value === null || value === undefined) return "";
    return String(value).replace(/\s+/g, " ").trim().slice(0, 120);
  }

  function setTag(key, value) {
    var cleanKey = sanitizeTagValue(key);
    var cleanVal = sanitizeTagValue(value);
    if (!cleanKey || !cleanVal) return;
    try {
      window.clarity("set", cleanKey, cleanVal);
    } catch (_) {
      // Ignore if Clarity is blocked by adblockers
    }
  }

  function trackEvent(eventName, tags) {
    var cleanEvent = sanitizeTagValue(eventName);
    if (!cleanEvent) return;
    try {
      if (tags && typeof tags === "object") {
        Object.keys(tags).forEach(function (k) {
          setTag(k, tags[k]);
        });
      }
      window.clarity("event", cleanEvent);
    } catch (_) {
      // Ignore if Clarity is blocked
    }
  }

  function getPageName() {
    var path = (window.location.pathname || "").toLowerCase();
    if (path.indexOf("fullscreenlink.html") !== -1) return "link_detail";
    if (path.indexOf("links.html") !== -1) return "links_directory";
    if (path.indexOf("privacy.html") !== -1) return "privacy_policy";
    if (path.indexOf("terms.html") !== -1) return "terms_of_service";
    return "portfolio_home";
  }

  function getViewportType() {
    var w = window.innerWidth || document.documentElement.clientWidth || 1024;
    if (w < 640) return "mobile";
    if (w < 1024) return "tablet";
    return "desktop";
  }

  function getSocialPlatform(href) {
    var lower = (href || "").toLowerCase();
    if (lower.indexOf("github.com") !== -1) return "github";
    if (lower.indexOf("linkedin.com") !== -1) return "linkedin";
    if (lower.indexOf("credly.com") !== -1) return "credly";
    if (lower.indexOf("instagram.com") !== -1) return "instagram";
    if (lower.indexOf("mailto:") === 0) return "email";
    if (lower.indexOf("tel:") === 0) return "phone";
    return "";
  }

  function getElementLabel(el) {
    if (!el) return "";
    return sanitizeTagValue(
      el.getAttribute("data-clarity-label") ||
      el.getAttribute("aria-label") ||
      el.getAttribute("title") ||
      el.id ||
      el.textContent
    );
  }

  // Expose public helper API
  window.clarityTracker = {
    trackEvent: trackEvent,
    setTag: setTag,
    getPageName: getPageName
  };

  function initAutoTracking() {
    var pageName = getPageName();
    setTag("page_name", pageName);
    setTag("viewport_type", getViewportType());
    if (document.referrer) {
      try {
        var refUrl = new URL(document.referrer);
        if (refUrl.hostname) setTag("referrer_host", refUrl.hostname);
      } catch (_) {}
    }

    // Global delegated click tracking for links, downloads, social profiles, and buttons
    document.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;

      var anchor = target.closest("a");
      if (anchor) {
        var href = anchor.getAttribute("href") || "";
        var label = getElementLabel(anchor);

        if (anchor.hasAttribute("download") || /\.pdf(\?|$)/i.test(href)) {
          trackEvent("document_download_click", {
            page_name: pageName,
            file_name: href.split("/").pop() || label
          });
          return;
        }

        var social = getSocialPlatform(href);
        if (social) {
          trackEvent("social_profile_click", {
            page_name: pageName,
            social_platform: social
          });
          return;
        }

        if (/^https?:\/\//i.test(href)) {
          try {
            var linkUrl = new URL(href);
            if (linkUrl.hostname !== window.location.hostname) {
              trackEvent("outbound_link_click", {
                page_name: pageName,
                outbound_host: linkUrl.hostname,
                link_label: label
              });
              return;
            }
          } catch (_) {}
        }

        if (href.indexOf("#") === 0 || anchor.closest("nav, header, footer, #mobileDrawer")) {
          trackEvent("navigation_click", {
            page_name: pageName,
            nav_target: href || label,
            nav_label: label
          });
        }
        return;
      }

      var button = target.closest("button, [role='button']");
      if (button) {
        var customEvent = button.getAttribute("data-clarity-event");
        var btnLabel = getElementLabel(button);
        trackEvent(customEvent || "button_click", {
          page_name: pageName,
          button_label: btnLabel
        });
      }
    }, { capture: true });

    // Track scroll depth milestones (25%, 50%, 75%, 100%)
    var reachedMilestones = {};
    var scrollTicking = false;
    function checkScrollDepth() {
      scrollTicking = false;
      var docEl = document.documentElement;
      var scrollTop = window.pageYOffset || docEl.scrollTop || 0;
      var scrollHeight = (docEl.scrollHeight || 0) - (window.innerHeight || docEl.clientHeight || 0);
      if (scrollHeight <= 0) return;
      var pct = Math.min(100, Math.round((scrollTop / scrollHeight) * 100));
      [25, 50, 75, 100].forEach(function (milestone) {
        if (pct >= milestone && !reachedMilestones[milestone]) {
          reachedMilestones[milestone] = true;
          trackEvent("scroll_depth_" + milestone, {
            page_name: pageName,
            max_scroll_pct: String(milestone)
          });
        }
      });
    }

    window.addEventListener("scroll", function () {
      if (!scrollTicking) {
        scrollTicking = true;
        window.requestAnimationFrame(checkScrollDepth);
      }
    }, { passive: true });

    // Track section visibility using IntersectionObserver
    if ("IntersectionObserver" in window) {
      var seenSections = {};
      var sections = document.querySelectorAll("section[id], footer");
      if (sections.length > 0) {
        var observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var secId = entry.target.id || entry.target.tagName.toLowerCase();
            if (!seenSections[secId]) {
              seenSections[secId] = true;
              trackEvent("section_view", {
                page_name: pageName,
                section_id: secId
              });
            }
          });
        }, { threshold: 0.25 });

        sections.forEach(function (sec) {
          observer.observe(sec);
        });
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAutoTracking);
  } else {
    initAutoTracking();
  }
})(window, document);
