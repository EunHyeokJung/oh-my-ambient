# Security policy

## Supported versions

Security fixes are applied to the latest source on the default branch. There is currently no separately supported or notarized binary release channel.

## Reporting a vulnerability

Please do not open a public issue for a suspected vulnerability or include secrets, personal data, or exploit details in public discussions.

Use GitHub's private vulnerability reporting or a draft Security Advisory for the repository. Include:

- the affected component and revision
- prerequisites and impact
- minimal reproduction steps or a proof of concept
- any suggested mitigation

If private reporting is not available, open a public issue containing only a request for a private security contact, without vulnerability details.

## Security boundaries

The most important properties of Oh My Ambient are:

- the native HTTP server listens only on loopback
- loopback requests validate the expected Host and browser origin before routing local actions
- local API routes validate methods and allow-listed inputs
- static file serving cannot escape its configured root
- system metrics, media state, photos, and settings stay on the Mac by default
- credentials are never committed or stored in browser persistence
- future native credentials use macOS Keychain and support revocation

Reports that show a violation of these properties are especially valuable.
