# No7ely for Windows

Use the x64 installer on Windows 10 or 11 with Microsoft Edge WebView2 Runtime. Install in a folder you control and launch No7ely. The shortcut is optional. The installer is unsigned.

Choose **Open score** to add JPG, PNG, WebP or unlocked PDF files, up to 80 MB each. The first visit to each page runs recognition. Review the results, edit individual marks and save each page as PNG before exiting. Image quality, complex layouts and clef changes affect recognition.

The launcher starts a private loopback service for the embedded WebView and closes it with the app. Recognition uses temporary local files and saves a JSON cache in %LOCALAPPDATA%\No7ely\Cache. You can remove this folder after closing No7ely. The desktop app does not upload scores.

## Build

From a clean checkout on Windows x64 with CPython 3.13 x64, pip and .NET Framework 4.8 installed, run `python desktop/build.py --test`. The script downloads and verifies the required packages, compiles the launcher, checks the first demonstration page with Audiveris and creates an installer and SHA-256 file in build/out. Use `--stage` to skip installer creation. Use `--reuse` only to iterate on an already staged local build. See NOTICE.txt for the third-party distributions and sources.

The Windows workflow builds a release for a new version in desktop/version.txt on main. It runs the recognition test before publishing.
