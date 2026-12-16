# Prayaan workspace links

Share [the public hub](https://prayaan-links.vercel.app) for the web sign-ins, standalone Android test build and judge walkthrough. It intentionally lists all seven synthetic judge emails, including Admin, as approved by the project owner. Anyone with the published Admin email can access shared staging records until [judge access](../testing/judge-demo.md) expires on 23 December 2026 at 05:39:12 UTC. Listing these emails does not enable demo login: the API must have an active, unexpired judge installation and its server-side demo settings enabled. Ordinary accounts still use email OTP; pickup and delivery PINs still apply to judge accounts.

## Public build

Run `node sites/prayaan-links/build.mjs` from the repository root. The BEFALL project `vt-links` builds from `sites/prayaan-links` and serves only `dist`. No database, API or SMTP credentials belong here.

Share the standalone file `sites/prayaan-links/index.html` directly or send the public URL. The build verifies the four hosted destinations, seven accounts and walkthrough sections, then copies the file unchanged. JavaScript renders the cards and copy buttons; a no-JavaScript fallback lists the workspace links and emails. The walkthrough uses the supplied YouTube video `ic1pQ0aIW8A`. Update `window.PRAYAAN_LINKS.video` and its static fallback link together when replacing it.

The hub download button links to the owner-supplied [Android APK](https://expo.dev/artifacts/eas/9RNMMo_xYU3q7XEPP5GfRZBMuwmDo012ooi4ItYDv9o.apk). The [Driver download page](https://prayaan-driver.vercel.app/driver.html) takes its APK destination from that same static button during the build, so an old `DRIVER_APK_URL` environment variable cannot override it. When replacing the APK, update both the static `app-download` href and `window.PRAYAAN_LINKS.app.url`, rebuild the links project and test the download. The Driver workspace card targets the download page. A project-level redirect on the Driver hostname currently sends both / and /driver.html directly to the APK before static routing. Update that redirect for each new build or retire it after verifying the built page. Verify the source revision and standalone profile. The development client requires Metro. Changing the URL does not verify the APK's build contents or enable hosted judge login.

## Local walkthrough

`docs/testing/prayaan-local-walkthrough.html` retains the original sample-only [judge exercise](../testing/judge-demo.md). Use `sites/prayaan-links/index.html` for the current hosted destinations. Database provisioning alone does not enable hosted judge sessions; activation and verification are tracked in [Trello #485](https://trello.com/c/fyP4UdSN).

## Downloaded HTML and YouTube

YouTube requires a website Referer for embedded playback. A downloaded `file://` page cannot supply it and may show Error 153 even with an iframe referrer policy. In downloaded copies, the walkthrough button opens the same video on YouTube and offers the hosted hub link instead of inserting an iframe. HTTP/HTTPS pages retain click-to-load embedding with `strict-origin-when-cross-origin` and their actual origin. Do not fake a hosted origin for a local file.
