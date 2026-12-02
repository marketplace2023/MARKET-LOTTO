# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Operators** (confirmed): gaming businesses, mainly Latin American going by the current jurisdictions (Colombia, México, Perú, Venezuela). They register publicly, contract the platform's catalog, and run their own network of agencies: they offer the platform's games and decide which games each agency gets.
- **Agencies** (confirmed): points of sale that belong to one operator. They are created and invited by their operator, see only the games their operator assigned, and manage their own team.
- **Players** (confirmed): visit the public site to discover the games and find an operator and its agencies.
- **Provider team** (confirmed): Market Lotto staff who publish the catalog, approve operators' contracts and evidence, grant games to operators and audit activity.

## Product Purpose

Market Lotto is a marketplace of operators. It connects one game studio's original catalog with operators, and through them with their agencies. Success: operators register and get activated, they open agencies and hand them games, and players reach an agency.

## Positioning

The catalog is first-party: 43 original games with original art made by the studio VLT Originals, published by its owner without third-party licensing. Every level (platform, operator, agency) has its own private space; no level ever uses another's session.

## Operating Context

- Four separate apps, each on its own address: public marketplace, provider admin console, operator console, agency portal. An account belongs to exactly one private space.
- Public site: directory of operators (central to the product), operator profiles with their agencies, agency profiles, and the published game catalog.
- Operator lifecycle: self-registration → requested → contract and evidence review → active, with game entitlements granted per contract.
- Agency lifecycle: created by its operator → active or suspended by its operator; games assigned only from the operator's live entitlements, so a platform revocation cascades.
- Support flows up one level: agencies write to their operator, operators write to the platform.

## Capabilities and Constraints

- Demonstrations only: no real money, deposits, withdrawals or redeemable prizes.
- Spanish-language interface.
- Every administrative action is audited.
- Third-party content (if ever added) requires independent review; first-party versions are published by the owner.
- Terms in use: "operadora" (operator), "agencia" (agency, a point of sale of an operator), "espacio" (a private workspace), "VLT Originals" (the studio label), "derechos de acceso" (entitlements).

## Brand Commitments

- **Market Lotto** is the platform; **VLT Originals** is the studio label that makes the games.

## Evidence on Hand

- Original art for the catalog in `public/catalog/` (e.g. `dragon-jade.png`) and game data from the catalog import.
- The operators and agencies in the public directory are demonstration samples marked "Ejemplo". There are no real operators, agencies, testimonials, metrics or customers yet; future work must not invent them.

## Product Principles

1. The games are the product: show the studio's work, not interface around it.
2. Two doors, never confused: players look for an operator and its agencies; operators open their space.
3. Separation is a promise: platform, operator and agency spaces stay visibly and technically apart.
4. Honest by default: demonstration status, sample data and authorization requirements are always stated plainly.
