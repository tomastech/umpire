# Umpire Docs

Edit the [HTML template](index.html) and [page descriptions](pages.mjs), then rebuild to preview. The examples use in-memory sample data. The site reads the [shared theme](../../runtime/ui/theme.css) and the [interactive diagrams](../../docs/lifecycle/index.html) from this checkout.

## Build and preview

From the repository root, build with the project's version of Bun. The build has no package dependencies.

```sh
bun apps/docs/build.mjs
```

Open `dist/pages/index.html` or serve `dist/pages` with a static server. The build replaces this generated folder. Each route has an index file, so a direct visit to `/umpire/examples/verify/` works without server redirects. Relative links work under a project path. Keep public assets in the explicit copy list in [build.mjs](build.mjs). Leave private diagram provenance files out of the site.

The feature index uses fragments for jumps within the list. Each [feature guide](guides.mjs) has its own directory, example, steps and troubleshooting advice. Keep its ID in sync with the article in the HTML template and the screenshot caption and dimensions in [build.mjs](build.mjs). Capture the same view in both themes with sample data, then save the pair as `screens/<id>-light.webp` and `screens/<id>-dark.webp`. Check for private details before adding images.

On a server, browsers with the Navigation API can switch between generated routes without reloading the document. The build combines the examples, search index and navigation into one script. A failed fetch retries as a normal page load. Files opened from disk and older browsers use ordinary links.

The Pages workflow supplies `PAGES_URL` for canonical links, social images, structured data and the sitemap. Local builds default to the public repository’s project URL. Individual installation choices and FAQ answers share their parent’s canonical URL. Update [the page list](pages.mjs) when adding a distinct screen. After changing card copy, fonts or artwork, run `node apps/docs/social.mjs` with Playwright Chromium installed and include the regenerated 1200 × 630 JPEGs from `apps/docs/social`. The build uses the checked-in cards and needs no browser.

## Update the walkthrough

The homepage and `watch/` play the same English MP4. Replace the web copy, JPEG poster, English WebVTT and transcript together in [video](video). Keep the 4K master, voice stem and review ZIP outside the site. Use an H.264/AAC MP4 with its index at the beginning for streaming. Preview over HTTP with byte ranges and the correct `text/vtt` MIME type.

The watch page is the primary viewing URL. Keep the chapter names in the three catalogs, offsets and duration in [build.mjs](build.mjs), seek limit in [docs.js](docs.js), visible runtime in [index.html](index.html) and playback tests in sync. The same offsets drive the chapter links and Google’s Clip markup. The video sitemap and VideoObject share the poster and media URLs.

Pages uses the first commit that added the film on main as the original publication time. Local previews use the MP4 modification time unless `VIDEO_PUBLISHED_AT` is set. Use a new filename and update the workflow path for a different film. After publication check the live watch URL in Google’s Rich Results Test, submit the sitemap in Search Console and inspect video indexing. Keep the original media URLs available when linking a YouTube copy.

## Translate a page

Keep one route ID for each screen. English keeps its original path. French and Lithuanian add `fr/` and `lt/` before that path. The language links keep the panel and fragment. A saved choice or the first supported browser language suggests a link without redirecting the reader. The privacy page can clear this preference.

Use the same message key in [English](en.json), [French](fr.json) and [Lithuanian](lt.json). Use `{{key}}` in HTML. Preserve the named placeholders inside messages. The build rejects missing, blank, extra and incompatible entries. To offer another language, register its reviewed catalog and native name in [locales.mjs](locales.mjs), regenerate the social cards and extend both browser suites.

| Key               | English      | Français            | Lietuvių           |
| ----------------- | ------------ | ------------------- | ------------------ |
| `plan`            | Plan a task  | Planifier une tâche | Suplanuoti užduotį |
| `navDashboard`    | Dashboard    | Tableau de bord     | Valdymo skydas     |
| `navVerification` | Verification | Vérification        | Patikra            |
| `navDelivery`     | Delivery     | Livraison           | Pateikimas         |

French shares the English spelling of `architecture`, `docs`, `install` and `terminal`. Keep commands, product labels, sample identifiers and the Docs wordmark intact. Translate screenshot captions (`*Caption`), diagram instructions (`diagramIntro`) and license guidance (`licenseIntro`). Screen text, the embedded viewer, the original MIT license and third-party notices stay in their source language.

The in-page switch carries only edited fields, including deliberately cleared values. A fresh visit uses the destination’s samples. A failed switch or a file link warns before a full page load discards edits. Check both choices when changing navigation.

## Check the site

After [developer setup](../../docs/development.md), install the Playwright browsers and run the checks against a fresh build.

```sh
bun x --no-install playwright install chromium webkit
bun apps/docs/build.mjs
bun x --no-install playwright test --config apps/docs --browser chromium --output dist/site-results
bun x --no-install playwright test --config apps/docs --browser webkit --output dist/site-results
```

The tests use local files by default. To exercise a running server, set `DOCS_PREVIEW` to its full project URL, including the trailing slash. The tests cover search, the sample bug and fix, downloaded Markdown checklists, feature navigation, theme changes, both diagrams and sharing data with JavaScript disabled. Use the server URL for the in-page navigation and fallback checks. Check motion at normal speed and with reduced motion enabled.

## Publish on GitHub Pages

[Publish Umpire docs](../../.github/workflows/pages.yml) runs automatically on each push to `main`, including merged pull requests. The build job uploads only `dist/pages`. The deployment job publishes the artifact through the `github-pages` environment and reports the site URL. Pull request branches do not deploy.

Keep **Settings → Pages → Build and deployment → Source** set to **GitHub Actions**. To republish the current site, select **Publish Umpire docs** in the Actions tab and run the workflow on `main`.
