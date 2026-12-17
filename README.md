# wxcc-desktop-widgets

Custom widgets for the Webex Contact Center Agent Desktop. Each file in `src/widgets/` is bundled into its own self-contained file in `dist/` (Desktop SDK included), which a desktop layout loads through its `"script"` URL.

Not a Cisco product. Demo widgets, provided as is.

```
npm install
npm run build      # -> dist/<widget>.js
```

`dist/` is committed so jsDelivr can serve it. Tag a new version after each change (for example `v1.0.1`) and point the layout at that tag. A tag is cached by the CDN, so never reuse one.

## Layout of this repo
- `src/lib/sdk.js`: shared `initDesktop()` and `describeContact()` helpers.
- `src/lib/notify.js`: browser `Notification` wrapper (`toast`, `requestPermission`, `pageNotVisible`).
- `src/widgets/*.js`: one custom element per file.

## Widgets

### call-ended-notifier (headless)
An operating-system toast when a contact ends (for example the caller hangs up) while the Desktop is minimized or in the background. The Desktop's own `fireGeneral*Notification` calls only draw inside the page, so they are not seen when the browser is minimized. The browser `Notification` API is.

Add it to the layout's headless area (`agent.area.headless.widgets`) and add its area and row:

```json
"call-ended-notifier": {
  "comp": "call-ended-notifier",
  "script": "https://cdn.jsdelivr.net/gh/jbaumerdemos/wxcc-desktop-widgets@v1.0.0/dist/call-ended-notifier.js",
  "attributes": { "title": "Caller disconnected", "onlyHidden": "true" }
}
```

Attributes (WxCC lowercases them):

| Attribute | Default | Meaning |
|---|---|---|
| `title` | Caller disconnected | Toast title |
| `onlyhidden` | true | Only toast when the page is hidden or unfocused. `false` = always toast |
| `showbutton` | true | Show an "Enable call-ended alerts" button when permission is undecided |

The toast text ends with "Click to return to Webex Contact Center". Clicking it focuses the Desktop tab. Custom action buttons are not possible, because browsers only allow them on service-worker notifications, and a widget cannot register a service worker for the Desktop's origin.

**Requirements and behavior**
- The browser must allow notifications for the Desktop's origin (`Notification.permission` must be `granted`). If it is not, the console says so.
- Windows Focus Assist or Do Not Disturb can hide the toast.
- It listens for `eAgentContactEnded`, which also fires when the agent ends the call. It does not tell the two apart.
- The console logs each decision with the prefix `[call-ended-notifier]`: `skipped: page is visible and focused`, `no toast: Notification.permission = …`, or `showing toast`.

**Status.** Tested on a live Desktop: the event fires, and the toast appears when the window is minimized. The event payload fields (`interactionId`, caller number) are read from `msg.data.interaction.callAssociatedDetails`; check them against your payload, which is logged as `raw`.

### iframe-component (visible)
A full-size iframe whose URL is built from the layout. `frameURL` is the page to load, and every other attribute is added to it as a query parameter, so `$STORE` values reach the page. The built-in `agentx-wc-iframe` cannot do this: it only takes a fixed `src`.

Example: an Analyzer dashboard that follows the Desktop's dark mode. Analyzer accepts `isDarkMode=true`.

```json
"left": {
  "comp": "iframe-component",
  "script": "https://cdn.jsdelivr.net/gh/jbaumerdemos/wxcc-desktop-widgets@v1.2.0/dist/iframe-component.js",
  "attributes": {
    "frameURL": "https://analyzer-v2.wxcc-us1.cisco.com/analyzer/view/dashboard?tId=<tenant>&rId=<report>",
    "isDarkMode": "$STORE.app.darkMode"
  }
}
```

This loads `…&rId=<report>&isDarkMode=true` (or `false`).

| Attribute | Meaning |
|---|---|
| `frameURL` | Required. The page to load. If it is missing, not `http(s)`, or still an unresolved `$STORE…` value, a "iframeURL is invalid" message is shown instead |
| `isDarkMode` | Passed as `isDarkMode=`. Bind it to `$STORE.app.darkMode`. The frame reloads in the new theme as soon as the agent flips the Desktop's dark-mode switch (see below) |
| `keepAlive` | `true` keeps the iframe loaded while the agent is on other pages. Experimental: not used in any layout yet |
| `keepAliveZ` | z-index of the kept iframe's layer, for `keepAlive` |
| anything else | Passed as a query parameter. Empty or unresolved values are sent as `null` |

**Live theme.** WxCC does not push a `$STORE.app.darkMode` change to a page that is already open. Before v1.2.0 the frame only changed theme after the agent left the page and came back. So when `isDarkMode` is set, the widget also follows the Desktop's theme itself: the `ax-dark-theme` event that the dark-mode switch fires, plus a once-a-second check of `window.MomentumUIThemeManager.isDarkMode`. Both come from the Desktop's current code and are not documented, so Cisco may change them.

WxCC lowercases attribute names. The widget turns known names back into camelCase (`isDarkMode`, `agentId`, `phoneNumber`, `customerName` and others; see `camelCaseMap` in the source). Any other name is sent in lowercase. Only `frameURL` and `isDarkMode` reload the frame when they change. Other values are read when the page is built.

The iframe allows `camera` and `microphone`. The page you load must allow being framed by the Desktop.

## Adding another widget
1. Create `src/widgets/my-widget.js` that calls `customElements.define('my-widget', …)` and uses `initDesktop('my-widget')`.
2. `npm run build`, commit `dist/`, tag a version.
3. Add it to the layout with `comp: "my-widget"` and a jsDelivr script URL.

See also [verint-embedded-crm](https://github.com/jbaumerdemos/verint-embedded-crm) and [wxcc-widget-manager](https://github.com/jbaumerdemos/wxcc-widget-manager).
