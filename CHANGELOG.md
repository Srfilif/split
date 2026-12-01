# Changelog

Format based on [Keep a Changelog](https://keepachangelog.com). Dates are YYYY-MM-DD.

## [Unreleased]

### Added
- Landing rebuilt: i18n (es/en), light and dark themes, dashboard session detection, command explorer,
  one page per feature, SEO (sitemap, hreflang, JSON-LD).
- Verification (button and captcha), timed autoroles, multi-panel tickets, forms and ban appeals.
- Level rank cards, welcome image cards, invite tracking, automatic data cleanup when the bot is removed.
- Command catalog export for the landing, with a freshness test.
- Development cache shared by bot and API, so Redis is not needed locally.

### Changed
- README rewritten in English and Spanish, with screenshots.
- Fewer explicit `any` in the bot (143 → 29 lint warnings).
