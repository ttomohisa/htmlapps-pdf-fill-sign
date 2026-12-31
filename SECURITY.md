# Security Policy

## Supported version

Security fixes target the latest version on the default branch.

## Reporting a vulnerability

Do not publish sensitive vulnerability details in a public issue. Use the repository owner's private security reporting channel when available.

Include:

- Affected commit or version.
- Reproduction steps.
- Expected and actual behavior.
- Security impact.
- A minimal test file when file parsing is involved.

## Trust model

PDF Fill & Sign is a static browser application with no backend. Its primary protections are:

- Runtime connections are blocked (`connect-src 'none'`). The PDF tools do not use WebRTC.
- Explicitly pinned and embedded third-party files.
- Committed `dependencies.lock.json` tarball SHA-256 values verified before embedding.
- SHA-256 records in the generated dependency manifest.
- No analytics, telemetry, remote fonts, or silent update checks.
- User-initiated downloads rather than automatic uploads.

A generated HTML file is executable code. Distribute it through a trusted channel and verify hashes for high-trust workflows.

PDFs, images and edits stay in the browser. A file name and export choices held during a field correction are not autosaved. Signatures and initials are stored in IndexedDB only when the user selects **Save on this device**. Use **Delete saved** to remove them from the current browser. It does not remove signatures from exported files.

**This is not a redaction tool.** Fixing form values hides the original widgets without removing the underlying form data. Preserving added text as images may leave alternative text in the PDF. A visual signature does not authenticate the signer. Editing a digitally signed PDF may invalidate its signature.

## Input files

Treat local files, including PDF field names and labels, as untrusted input:

- Reject individual PDFs and images over 100 MiB before reading PDF bytes or decoding images. This file size limit cannot bound the memory needed for decoded pixels or complex pages.
- Validate type and structure before expensive processing.
- Render field labels as text, not HTML. Do not include entered values in the save review list.
- Avoid unbounded allocation or recursion.
- Handle malformed data without exposing stack traces to users.
- Release Blob URLs, workers, canvas resources, and large buffers.
- Make destructive transformations reversible where practical.
- Never upload selected files or form data.

## Dependency review

Before adding or upgrading a package:

- Confirm the package identity and exact version.
- Review the scheduled dependency Issue; never treat an available update as an automatic approval to upgrade.
- Review its license and required notices.
- Inspect the browser bundle and package scripts.
- Confirm every runtime support asset is embedded.
- Refresh the selected lock entry with the dependency scripts; never hand-edit a lock hash to bypass a mismatch.
- Rebuild with a clean cache.
- Test with the network disabled.
