# Winmail.dat Viewer

Thunderbird add-on to inspect and save files contained in Outlook `winmail.dat` attachments. The icon is a vector document-and-magnifier design based on the provided reference image. The XPI is generated automatically by GitHub Actions.

## Version 0.6.0

- Adds the document inspection icon to the add-on and toolbar actions.
- GitHub Actions builds an XPI on pushes to `main` that change add-on/build files, and on manual workflow dispatch.
- The generated XPI is available as a downloadable Actions artifact.

## Download the XPI from GitHub Actions

1. Open the repository's **Actions** tab.
2. Select **Build Thunderbird XPI**.
3. Open the latest successful run for the commit you want.
4. Under **Artifacts**, download `winmail-dat-viewer-<commit-sha>`.
5. Extract the downloaded artifact ZIP; it contains `winmail-dat-viewer-0.6.0.xpi`.

To trigger a build manually, open **Actions → Build Thunderbird XPI → Run workflow**. The workflow runs the Node.js tests, generates PNG icon sizes from the committed SVG source, packages the XPI, then uploads it as an artifact for 30 days.

## Reflecting local changes to the GitHub repository (Windows)

Install Git for Windows, then open PowerShell and run:

```powershell
git clone https://github.com/DrHanada/Winmail.dat-Viewer.git
cd Winmail.dat-Viewer