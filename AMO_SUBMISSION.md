# AMO submission preparation (version 0.6.0)

This repository includes a GitHub Actions workflow that builds a versioned XPI artifact. The maintainer still needs to upload the artifact and submit it through their own AMO account.

## Build and validate

GitHub Actions runs tests, rasterizes the icon source to the PNG sizes declared in the manifest, builds the XPI, and retains the artifact for 30 days. See [README.md](README.md) for how to download the artifact. For a local build, install Python, Node.js, and the dependency in `requirements.txt`, then run:

```sh
node --test
python -m pip install -r requirements.txt
python scripts/build_xpi.py
