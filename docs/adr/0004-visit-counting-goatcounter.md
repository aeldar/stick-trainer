# 4. Visit counting: cookieless page views with GoatCounter

Status: accepted, 2026-12-16

## Context

We want to know roughly how many people use the site. We do not want to track anyone, collect personal
data or ask for consent. GitHub Pages gives no visitor numbers and no access logs, so we need a small
counter of our own.

Today the Privacy section in `index.html` promises "no analytics" and "no requests to other sites". That
text has to change with this decision.

## Decision

The site counts page views with GoatCounter. It sets no cookies, keeps no personal data and writes nothing
to the visitor's device. The Privacy section says so in plain words.

The count request goes to our own subdomain, `https://stats.sticktrainer.eu/count`. It is a CNAME to the
GoatCounter site `sticktrainer.goatcounter.com`, and GoatCounter handles the request and issues the
certificate. The original address keeps working, so if the subdomain breaks, the fix is to change the
URL in the `data-goatcounter` attribute on the four pages.

## How it works

- Every page loads GoatCounter's `count.js` with `async`, so it never delays the page. That covers
  `index.html` and each page under `guides/`. Each page load sends one small request to
  `https://stats.sticktrainer.eu/count`.
- We serve `count.js` from this site (`js/vendor/count.js`), not from `gc.zgo.at`. That keeps the rule that
  all scripts come from this site. Only the count request goes out.
- The request carries the page path and query string, the referrer, the page title, the screen width and
  the browser's user agent.
  GoatCounter works out the country from the IP address and then drops the address. It does not store it.
- `count.js` skips `localhost` and similar local addresses on its own, so a local run with `node server.js`
  counts nothing and needs no special case.
- We count page loads only. No events, such as starting a drill, and nothing from the drills themselves.
- The Privacy section in `index.html` is updated:
  - "no analytics" becomes "no cookies and no tracking; visits are counted anonymously with GoatCounter",
    with a link to GoatCounter's privacy page;
  - "no requests to other sites" names the one exception: the count request, which goes to
    `stats.sticktrainer.eu` but is processed by GoatCounter. The text says so and does not present it as ours.
- No consent banner. The EU ePrivacy rules require consent for storing or reading data on the visitor's
  device. The counter writes nothing. Its only read is one `localStorage` key, `skipgc`, which exists only
  if the visitor opened a page with `#toggle-goatcounter` to switch off counting for themselves. GDPR still
  asks us to say what happens, and the Privacy section does.
- The Privacy section is on `index.html` only. The guides send the same count request but carry no Privacy
  link yet.

## Alternatives considered

- **Cloudflare Web Analytics:** free and cookieless too, but run by a US company, so the data goes to the
  US (legal under the EU–US Data Privacy Framework, but one more thing to explain). It is not open source,
  keeps a limited history and gives no export. It would only be simpler if the domain already ran through
  Cloudflare, which it does not.
- **Plausible:** same idea, hosted in the EU and more polished, but it costs about €9 a month.
- **Umami, self-hosted:** full control, but it needs a server and a database, and this site has neither.
- **Google Analytics and similar:** uses cookies and builds profiles, so it needs a consent banner.
  That is the opposite of the goal.
- **The default `sticktrainer.goatcounter.com` address:** simpler, with no DNS record to look after, but the
  address is tied to GoatCounter. With our own subdomain, we could move to a self-hosted GoatCounter later
  without editing any page. The default address stays as the fallback.
- **Nothing:** keeps the page fully offline from third parties, but then we never know if anyone uses it.

## Consequences

- We get visits per day, top pages, where visitors come from, browsers, screen sizes and countries.
- The numbers are low. Ad blockers and privacy add-ons often block counters, so real use is higher.
- We cannot count unique people over time, because nothing recognises a returning visitor. That is the
  price of not tracking.
- The site depends on a free service run by one developer. If it goes away, the page still works, and
  only the counting stops. GoatCounter is open source, so we can host it ourselves later, and the data can
  be exported.
- We keep one DNS record alive. If it breaks, counting stops without any error on the page.
- Visitors send one request to a third-party service where there was none before. Its address looks like
  ours, so the Privacy section must name GoatCounter plainly.
