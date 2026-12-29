# 5. Source and hosting outside GitHub

Status: rejected, 2026-12-30

## Context

We want to depend less on large corporations, above all US ones under US jurisdiction. Our source and our
site are both with GitHub: a US company, owned by Microsoft.

A replacement must be free, or close to free.

## Proposal

Move the source and the site away from GitHub, to providers outside the US.

## Alternatives considered

### Static hosting

- **[statichost.eu](https://www.statichost.eu/pricing/)** (Sweden): free for one site. The next plan is 9 € a month.
- **[grebedoc.dev](https://grebedoc.dev/)**: free, with custom domains. Run by volunteers. Files are stored on
  Wasabi, a US company.
- **Codeberg Pages** (Germany, non-profit): free, with custom domains. Projects mostly written by AI are
  [forbidden](https://codeberg.org/Codeberg/org/src/branch/main/TermsOfUse.md), and this one is.
- **Tangled Sites** (Finland): [no custom domains](https://tangled.org/docs/sites/).
- **[alwaysdata](https://www.alwaysdata.com/en/offers/)** (France): has a free plan, but custom domains for sites
  seem to need the paid one, from 5 € a month plus VAT.
- **[bunny.net](https://bunny.net/pricing)** (Slovenia): close to free, about $1 a month plus VAT.
- **[Hetzner](https://www.hetzner.com/webhosting/)** (Germany): web hosting from 1,60 € a month, or our own cloud server.
- **[Scaleway](https://www.scaleway.com/en/pricing/network/)** (France): close to free for one site. A custom
  domain with HTTPS starts at about 1 € a month plus tax, and storage is extra.

### Git hosting

- **Tangled** (Finland): source, issues and CI. A venture-funded company that
  [uses US providers](https://tangled.org/privacy).
- **Codeberg** (Germany, non-profit): forbids AI-written projects.
- **SourceHut** (Netherlands): [forbids](https://man.sr.ht/terms.md) LLM-written content.
- **[Radicle](https://radicle.dev/)**: peer-to-peer, no company behind the network. Unusual for a casual visitor.
- **Our own Forgejo server**: full control, but it costs money and upkeep.
- **No git hosting**: publish a read-only repository on the static host and take bug reports by email. No
  public issues and no code browsing.

## Decision

Rejected. We stay on GitHub and GitHub Pages for now.

- statichost.eu gives only one site for free.
- Tangled does not support custom domains.
- We do not trust grebedoc.dev to be reliable: we had never heard of it.

The project is simple, so we can move later without much trouble, for example to a paid statichost.eu plan, a
cloud such as Hetzner, or alwaysdata. There is no reason to do it now.

## Consequences

- No work and no new costs.
- The goal is not met: our source and our visitors' requests still go to a US company.
