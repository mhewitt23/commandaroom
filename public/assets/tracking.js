/* Visit and ad measurement for voicemastery.com and commandaroom.com/apply.

   Loads Google Analytics and the Meta pixel and reports four moments: a page view, a click on a
   pre-order button, a purchase (counted on the welcome page), and a sent application.
   No form answers are ever passed to either service. To make sure of that, the two pages that have
   a form never load Meta's own script: they tell Meta about each moment with a plain image request,
   which carries the name of the moment and the page address and nothing else.

   The two IDs below are public identifiers that any visitor can read in the page source. They are
   not secrets.

   Visitors whose clock is set to a European time zone are asked before anything loads. A browser
   that sends the Global Privacy Control signal gets Google Analytics only, with no Meta pixel.

   The same file is served at /assets/tracking.js on both sites (voicemastery/assets and
   public/assets). Keep the two copies identical. */
(function () {
  'use strict';

  var GA_MEASUREMENT_ID = 'G-PV7C3GBVWJ';
  var META_PIXEL_ID = '1846326152350857';
  var COURSE_NAME = 'Voice Mastery';
  var COURSE_PRICE_USD = 249; // The pre-sale price. Change it when the price on the page changes.
  var LINKED_DOMAINS = ['commandaroom.com', 'voicemastery.com'];
  var CHOICE_KEY = 'car_tracking_choice';
  var CHECKOUT_KEY = 'vm_checkout_started';
  var ONE_DAY_MS = 24 * 60 * 60 * 1000;
  var EUROPEAN_ZONES_OUTSIDE_EUROPE_PREFIX = [
    'Atlantic/Reykjavik', 'Atlantic/Canary', 'Atlantic/Madeira', 'Atlantic/Azores', 'Atlantic/Faroe',
    'Arctic/Longyearbyen', 'Africa/Ceuta', 'Asia/Nicosia', 'Asia/Famagusta'
  ];

  var META_EVENT_ADDRESS = 'https://www.facebook.com/tr';
  // Meta's script can read names, emails, and phone numbers out of form fields when the pixel's
  // "automatic advanced matching" setting is on. These pages have a form, so they never load it.
  var PAGES_WITH_A_FORM = ['apply', 'welcome'];

  var thisScript = document.currentScript;
  var pageKind = thisScript ? thisScript.getAttribute('data-page') : '';
  // meta is '' while off, 'script' where Meta's script is loaded, and 'image' on pages with a form.
  var running = { google: false, meta: '' };

  function logWarning(message, err) {
    if (window.console && window.console.warn) { window.console.warn('tracking: ' + message, err || ''); }
  }

  // Browser storage can be switched off or full. Tracking carries on without remembering.
  function readStored(key) {
    try { return window.localStorage.getItem(key); } catch (err) { return null; }
  }
  function writeStored(key, value) {
    try { window.localStorage.setItem(key, value); } catch (err) { logWarning('could not remember ' + key, err); }
  }
  function removeStored(key) {
    try { window.localStorage.removeItem(key); } catch (err) { logWarning('could not clear ' + key, err); }
  }

  function visitorIsInEurope() {
    var zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (err) { zone = ''; }
    // An unknown time zone is treated as European, so the visitor is asked.
    return zone === '' || zone.indexOf('Europe/') === 0 || EUROPEAN_ZONES_OUTSIDE_EUROPE_PREFIX.indexOf(zone) !== -1;
  }

  function loadOutsideScript(address, label) {
    var tag = document.createElement('script');
    tag.async = true;
    tag.src = address;
    tag.onerror = function () { logWarning(label + ' did not load'); };
    document.head.appendChild(tag);
  }

  function startGoogleAnalytics() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_MEASUREMENT_ID, { linker: { domains: LINKED_DOMAINS } });
    loadOutsideScript('https://www.googletagmanager.com/gtag/js?id=' + GA_MEASUREMENT_ID, 'Google Analytics');
    running.google = true;
  }

  // Tell Meta about one moment without its script: the moment's name, this page's address with no
  // query string, and for a purchase the amount.
  function sendMetaImage(eventName, details) {
    var address = META_EVENT_ADDRESS + '?id=' + META_PIXEL_ID + '&ev=' + encodeURIComponent(eventName) +
      '&dl=' + encodeURIComponent(window.location.origin + window.location.pathname) + '&noscript=1';
    if (details && details.value) {
      address += '&cd[value]=' + encodeURIComponent(details.value) + '&cd[currency]=' + encodeURIComponent(details.currency);
    }
    if (details && details.content_name) { address += '&cd[content_name]=' + encodeURIComponent(details.content_name); }
    var image = new Image(1, 1);
    image.onerror = function () { logWarning('Meta did not take the ' + eventName + ' moment'); };
    image.src = address;
  }

  function startMetaPixel() {
    if (PAGES_WITH_A_FORM.indexOf(pageKind) !== -1) {
      running.meta = 'image';
      sendMetaImage('PageView');
      return;
    }
    if (!window.fbq) {
      var pixel = window.fbq = function () {
        if (pixel.callMethod) { pixel.callMethod.apply(pixel, arguments); } else { pixel.queue.push(arguments); }
      };
      if (!window._fbq) { window._fbq = pixel; }
      pixel.push = pixel;
      pixel.loaded = true;
      pixel.version = '2.0';
      pixel.queue = [];
      loadOutsideScript('https://connect.facebook.net/en_US/fbevents.js', 'the Meta pixel');
    }
    // autoConfig off: the pixel reports only what this file sends, not button text or page details.
    window.fbq('set', 'autoConfig', false, META_PIXEL_ID);
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
    running.meta = 'script';
  }

  function report(googleEvent, metaEvent, googleDetails, metaDetails) {
    try {
      if (running.google) { window.gtag('event', googleEvent, googleDetails); }
      if (running.meta === 'script') { window.fbq('track', metaEvent, metaDetails); }
      if (running.meta === 'image') { sendMetaImage(metaEvent, metaDetails); }
    } catch (err) {
      logWarning('could not report ' + googleEvent, err);
    }
  }

  function courseForGoogle(orderId) {
    var details = {
      currency: 'USD',
      value: COURSE_PRICE_USD,
      items: [{ item_id: 'voice-mastery', item_name: COURSE_NAME, price: COURSE_PRICE_USD, quantity: 1 }]
    };
    if (orderId) { details.transaction_id = orderId; }
    return details;
  }

  function courseForMeta() {
    return { currency: 'USD', value: COURSE_PRICE_USD, content_name: COURSE_NAME };
  }

  function watchPreorderClicks() {
    document.addEventListener('click', function (ev) {
      var link = ev.target && ev.target.closest ? ev.target.closest('a[href*="buy.stripe.com"]') : null;
      if (!link) { return; }
      writeStored(CHECKOUT_KEY, String(Date.now()));
      report('begin_checkout', 'InitiateCheckout', courseForGoogle(), courseForMeta());
    });
  }

  // The welcome page is where Stripe sends a buyer after paying. A purchase is counted once, and only
  // for a browser that clicked a pre-order button within the last day.
  function countPurchaseOnce() {
    var startedAt = Number(readStored(CHECKOUT_KEY));
    if (!startedAt) { return; }
    removeStored(CHECKOUT_KEY);
    if (Date.now() - startedAt > ONE_DAY_MS) { return; }
    report('purchase', 'Purchase', courseForGoogle('vm-' + startedAt), courseForMeta());
  }

  function watchApplicationForm() {
    var form = document.getElementById('applicationForm');
    if (!form) { return; }
    form.addEventListener('submit', function () {
      if (!form.checkValidity()) { return; }
      report('generate_lead', 'Lead', { form_name: 'apply' }, { content_name: 'Command a Room application' });
    }, true);
  }

  function startTracking() {
    startGoogleAnalytics();
    if (window.navigator.globalPrivacyControl !== true) { startMetaPixel(); }
    if (pageKind === 'course') { watchPreorderClicks(); }
    if (pageKind === 'welcome') { countPurchaseOnce(); }
    if (pageKind === 'apply') { watchApplicationForm(); }
  }

  function choiceButton(label, filled) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.cssText = 'min-height:44px;padding:0 18px;font:inherit;font-weight:500;cursor:pointer;border-radius:0;' +
      (filled ? 'background:#F3EEE4;color:#1A1714;border:1px solid #F3EEE4;'
              : 'background:transparent;color:#F3EEE4;border:1px solid rgba(243,238,228,0.5);');
    return button;
  }

  function askFirst() {
    var bar = document.createElement('div');
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Cookies');
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:1000;max-width:620px;margin:0 auto;' +
      'box-sizing:border-box;padding:16px 18px;background:#1A1714;color:#F3EEE4;display:flex;flex-wrap:wrap;' +
      'align-items:center;gap:12px 16px;font-family:\'Hanken Grotesk\',\'Helvetica Neue\',system-ui,sans-serif;' +
      'font-size:15px;line-height:1.45;box-shadow:0 6px 24px rgba(0,0,0,0.25);';
    var words = document.createElement('p');
    words.textContent = 'We use cookies to measure visits and the ads that bring people here. Is that OK?';
    words.style.cssText = 'margin:0;flex:1 1 260px;min-width:0;';
    var yes = choiceButton('Yes, that\u2019s fine', true);
    var no = choiceButton('No thanks', false);
    yes.addEventListener('click', function () {
      writeStored(CHOICE_KEY, 'yes');
      bar.remove();
      startTracking();
    });
    no.addEventListener('click', function () {
      writeStored(CHOICE_KEY, 'no');
      bar.remove();
    });
    bar.appendChild(words);
    bar.appendChild(yes);
    bar.appendChild(no);
    document.body.appendChild(bar);
  }

  function begin() {
    var choice = readStored(CHOICE_KEY);
    if (choice === 'no') { return; }
    if (choice === 'yes' || !visitorIsInEurope()) { startTracking(); } else { askFirst(); }
  }

  try {
    begin();
  } catch (err) {
    // Measurement must never get in the way of the page.
    logWarning('did not start', err);
  }
})();
