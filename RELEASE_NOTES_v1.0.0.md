# Release Notes - NodeBPTDD v1.0.0

## Overview
NodeBPTDD is the Node.js/Electron implementation of the Binary Patcher Tool, featuring a modern, premium UI and portable distribution. This release establishes full feature parity with PyBPTDD.

## Key Features

### Core Tools
- **Search Bytes**: Hex sequence search with wildcard (`??`) support and SHA256 file integrity.
- **Compare Files**: Side-by-side binary comparison with technical monospace display.
- **Search & Replace**: Batch hex transformations with wildcard support.
- **Address Patch**: Direct memory offset modification.
- **Multipatching**: Compose and execute complex multi-step patching sequences.

### Address Patch Enhancements
- **Expected Bytes Verification**: Optionally specify the bytes currently at the target address. The patch is aborted if the file content does not match, preventing accidental overwrites.
- **Patch Queue**: Build a list of multiple address-patch entries and apply them all at once in a single atomic operation.

### Workflow Bridge
- **Compare → Address Patch**: The Compare Files view exposes a "Pass All Differences to Address Patch" button. All detected differences are transferred to Address Patch as a pre-loaded queue (with expected bytes automatically set), enabling a seamless one-click diff-to-patch workflow.

### UI & Distribution
- **Premium Interface**: Dark-mode optimized, responsive design with smooth transitions and glassmorphism.
- **Multi-Size Icon**: Application icon generated at 256, 128, 64, 48, 32, and 16 px for crisp rendering at all sizes.
- **About Dialog**: Themed card dialog displaying engine (Electron 29), stack (React/TypeScript), and license info, with functional buttons that open the GitHub repository and Releases page in the default browser.
- **Portable Build**: Single-file standalone `.exe` — no installer or Node.js environment required.
- **Session Persistence**: All view states (including patch queues) are saved and restored across sessions.

## Licensing
- Primary License: **MIT**.
- Third-Party: See `THIRD_PARTY_LICENSES.md` for details on React, Electron, and Lucide dependencies.

## Technical Stack
- Electron 29.4.6
- React 18 + TypeScript (strict)
- Vite 5 + electron-builder 24
- Tailwind CSS + lucide-react

## Distribution
- **Release Asset**: `NodeBPTDD 1.0.0.exe` (~69 MB, Windows 10/11 64-bit)
- Portable: no installation required, just run the `.exe`.
