# 谱记 No7ely

[Open No7ely](https://purpleblu.github.io/puji/) · Piano score annotation in a static web page.

The eight DESIRE images in scores/ and the corresponding positions in desire.js are a prepared demo. Pink labels mark the upper staff and blue labels the lower. Numbers use fixed pitch names (C = 1). Check the original when reading dense chords or clef changes.

The browser editor accepts JPG, PNG and WebP. Image files are decoded locally and edits live only in the tab. Export the current view as a PNG before leaving. Automatic recognition runs separately in the Windows app. The public site contains no recognition engine, server, trackers or upload API.

## No7ely Desktop

[Download for Windows 10 or 11 x64](https://github.com/purpleblu/puji/releases/tag/v0.1.1) · [Build instructions](desktop/README.md) · [Third-party notices](desktop/NOTICE.txt)

Open images or PDFs, check the automatically placed labels and save each page as a PNG. Python, Java and Audiveris are bundled. Microsoft Edge WebView2 Runtime is required. This installer is unsigned. The release includes a SHA-256 checksum.

## Development

Run "python -m http.server 8080 --bind 127.0.0.1" in the site directory and visit http://127.0.0.1:8080/. Serve over HTTP for canvas export. GitHub Pages publishes the root of main without a build step.

The navigation and footer use the author’s handwritten signature. The SVG logo and halftone artwork are original to No7ely. Inter Tight, IBM Plex Mono and Fredoka SemiBold are self-hosted with their licenses in assets/. The demonstration score retains its original credits and is separate from those font licenses.
