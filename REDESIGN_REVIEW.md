# COYLI storefront refresh — 6 December 2026

## Approved implementation scope

Samokat-inspired catalog grouping with Drinkit-inspired light typography, rounded white cards and the existing COYLI gradient/navigation. Real existing product images only; catalog records and prices unchanged.

Removed unreleased sticker collection links/content, duplicate winter gift promo, floating Information panel, duplicate gift hero, and unapproved curated collection contents. About, stores, delivery and loyalty now have full-page routes. About narrative remains unpublished pending owner approval.

## Editorial decisions still pending

The owner approved these six collection directions, but NOT their products or covers:
- Сладкие ароматы
- Хиты COYLI
- Топ мужских
- Топ женских
- Для дома
- В подарок

Do not derive hit/top claims from arbitrary IDs. Agree actual composition with the owner before showing these collections.

The first two About drafts were rejected as too generic and lacking COYLI character. Do not publish them. Next discussion draft:

> «Что за аромат?» — любимый повод начать разговор.
>
> Мы — COYLI PARFUM, парфюмерный бренд из Красноярска. У нас есть оригинальные ароматы и масляные концентраты. И ещё много поводов сказать «мне это надо»: крем-баттеры, мисты, свечи и ароматы для дома и автомобиля.
>
> Любим, когда аромат выбирают по своему вкусу. Даже если сегодня это свежая рубашка, а завтра — десерт. Понравилось — уже аргумент.
>
> Знакомиться с ароматами можно в наших бутиках: «Ньютон», «Квант» и «Городской».

This draft is not approved and is not included in the storefront.

Existing delivery, loyalty and branch copy is retained from the existing site, not newly verified. Before calling all informational content complete, confirm delivery/payment conditions, returns process, current seller details and applicable customer/privacy documents with the owner. Do not fabricate these conditions. Phone authentication was not added; the existing purchases-link flow remains.

## Verification

- 30 relevant Node tests pass (taxonomy/gender partition, search, gift flow/custom artwork).
- JavaScript syntax and git whitespace checks pass.
- Browser: separate About route; original male, selective female and lux unisex filters; product format/volume; add, quantity change and cart persistence; gift design-to-amount step.
- Layout inspected at desktop and embedded viewport widths 390 and 320 px (not a physical iOS test).
- Unrelated existing November-sale test fails on product 22, 80 ml: test expectation lacks that volume. Reproduced unchanged on parent commit 4712c999; catalog and sale logic were not modified.
