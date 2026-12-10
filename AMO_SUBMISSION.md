# AMO submission preparation (version 0.6.1)

The add-on package is built by GitHub Actions or by running the local build command. Submit the generated XPI to AMO; do not attach the source archive unless the reviewer specifically requests it.

## Build and validate

Requirements: Python 3.12 and Node.js 20.

```sh
node --test
python scripts/build_xpi.py