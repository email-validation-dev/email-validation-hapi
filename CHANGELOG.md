# Changelog

All notable changes to `@email-validation/hapi`. Semantic Versioning.

## [1.1.9] - 2026-12-31

- Built with the types of our JavaScript SDK 1.3.2. No change in the code.

## [1.1.8] - 2026-12-31

- Security fixes. Please update to 1.1.8.

## [1.1.7] - 2026-12-31

- Built with the types of our JavaScript SDK 1.3.1. No change in the code.

## [1.1.6] - 2026-12-30

### Security

- Security fixes. Please update to 1.1.6.

### Changed

- Needs hapi 21.4.15 or later, or hapi 20. On an older 21, run `npm install @hapi/hapi@21`. This package's code is
  unchanged.

## [1.1.5] - 2026-12-28

- Built with the types of our JavaScript SDK 1.3.0. No change in the code.

## [1.1.4] - 2026-12-24

### Security

- Security fixes. Please update to 1.1.4.

## [1.1.3] - 2026-12-23

### Security

- Security fixes. Please update to 1.1.3.

## [1.1.2] - 2026-12-22

### Security

- Security fixes. Please update to 1.1.2.

## [1.1.1] - 2026-12-22

### Security

- Security fixes. Please update to 1.1.1.

### Changed

- For the Joi rule, needs Joi 17.13.9 or later, or 18.3.1 or later: the peer range is `^17.13.9 || ^18.3.1` (was
  `^17.9.0 || ^18.0.0`). On an older one, run `npm install joi@18` (or, to stay on 17, `joi@17`). This package's code
  is unchanged.

## [1.1.0] - 2026-12-19

### Security

- Security fixes. Please update to 1.1.0. With an `EV_BASE_URL` that is set but empty or blank no check is made, and
  `failOpen` decides: unset it or give an endpoint. New `notChecked.why` value: `base_url_empty`.

## [1.0.1] - 2026-12-06

- Text only: two stray blank lines removed before the install steps. No code change.

## [1.0.0] - 2026-12-06

First version.

- `emailPre()`: a route pre-handler (`{ method, assign }`) that checks `request.payload.email` (or `field`, the query,
  `getEmail`, awaited) after authentication and validation; a refusal is a takeover response (422, hapi's error shape
  plus our `code`, `status`, `did_you_mean`), otherwise the outcome is in `request.pre.emailValidation`; a value that
  is there but is not an address (an array, a field sent twice) is refused with `email_not_an_address` unless
  `malformed: 'next'`.
- `deliverableEmail()`: a Joi external rule (Joi 17.9+/18) for `options.validate`, which hapi runs with
  `validateAsync()`; `emailValidationExtension()`: the same rule as `Joi.string().deliverable()` through `Joi.extend()`.
- All: only a definite `invalid` refused by default; fail open (never retried) with one warning line of codes and
  request ids; one request per address across the package's pre-handlers and rules (one ten-minute memo of 500 and
  shared in-flight checks, per account and timeout); a pause after a 429 or 503, per account;
  our API through `@email-validation/sdk` (one attempt, the key only to our two hosts, no redirects).
