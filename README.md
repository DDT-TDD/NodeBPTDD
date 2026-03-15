# NodeBPTDD - Binary Patcher Tool (Node.js/Electron)

NodeBPTDD is a high-performance desktop application for binary manipulation, built with Electron, React, and TypeScript.

## Features
- **Search Bytes**: Find specific hex sequences with optional wildcard (`??`) support.
- **Compare Files**: Highly accurate binary comparison between original and modified files, with one-click pass to Address Patch.
- **Search & Replace**: Batch transform multiple hex signatures in a single operation.
- **Address Patch**: Modify specific memory offsets directly, with optional expected-bytes verification and a patch queue for multi-entry batch operations.
- **Multipatching**: Execute complex sequences of transformations.
- **SHA256 Integrity**: Automatic hash calculation for file verification.
- **Workflow Bridge**: Differences detected in Compare Files can be sent directly to Address Patch as a pre-loaded queue.
- **About Dialog**: Themed dialog with direct links to the GitHub repository and Releases page.

## Installation
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Usage
Run the standalone `NodeBPTDD <version>.exe` from the `dist/` folder — no installation or Node.js environment required.

## License
MIT (Primary). See `THIRD_PARTY_LICENSES.md` for dependency licenses.
