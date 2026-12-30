# email-validation.org for hapi

Checks that the email address of a [hapi](https://hapi.dev/) request can receive mail, with the
[email-validation.org](https://email-validation.org/) API: a route **pre-handler** that answers the request itself
when the address is refused, and, for hapi's validator [Joi](https://joi.dev/), an **external rule** and the same rule
as a **Joi extension** (`Joi.string().email().deliverable()`).

```js
import { emailPre } from '@email-validation/hapi';

server.route({
  method: 'POST',
  path: '/signup',
  options: { pre: [emailPre()], handler: (request) => createAccount(request.payload) },
});
```

- **Blocks only a definite `invalid` by default** (`stopStatuses` to refuse more, `[]` to refuse nothing).
- **Fails open:** if our API is slow, down, out of credits or rate limited, or the key is wrong, the request goes on
  and one warning line (codes and request ids only) is logged. `failOpen: false` answers 503 instead.
- **One request per address:** every pre-handler, rule and extension of the package shares the answers of the last
  ten minutes (500 addresses at most) and the checks in flight, so the pre-handler and the Joi rule on one route send
  one request for an address, and nothing is ever retried. Answers are kept per account (API key and host) and API
  `timeout`; a key function that returns a key per tenant never serves one tenant's answer to another.
- **Refuses what is not an address:** a value that is there but is not one (an array from `{"email":["…"]}`, a form
  field sent twice) is refused with 422 `email_not_an_address`, nothing sent, also on a route without a `validate`
  schema (`malformed: 'next'` lets it go on).

ESM with TypeScript types. The only dependency is our JavaScript SDK (`@email-validation/sdk`, one attempt per check,
the key only to our two hosts, redirects never followed); `@hapi/hapi` (21.4.15 or later, or 20) is a peer and `joi` (17.13.9 or
later, or 18.3.1 or later) an optional one. Node.js 24 (the SDK's `engines`).

**Have a hapi 21 older than 21.4.15? Update it: `npm install @hapi/hapi@21`.** Older versions have [published
weaknesses](https://github.com/hapijs/hapi/security/advisories), in hapi and its parts and not in this package. **On hapi 20?**
This version no longer gets security fixes from its makers; please update.

**Have a Joi 17 older than 17.13.9, or an 18 older than 18.3.1? Update it: `npm install joi@18` (or, to stay on 17,
`joi@17`).** Older versions have [published weaknesses](https://github.com/hapijs/joi/security/advisories) of high
severity, in Joi itself and not in this package.

## Install

1. Create an API key in the dashboard (**API keys**; the default permission **Validate addresses** is enough; a daily
   credit cap is wise). Put it in your server's environment as `EV_API_KEY`.
2. Install it (npm takes our SDK, its one dependency, from npm):

   ```bash
   npm install @email-validation/hapi
   ```

## The pre-handler

`emailPre(options)` returns hapi's `{ method, assign }` object for a route's `options.pre`.

- hapi runs pre-handlers after authentication and input validation, so a request your auth or your `validate` schema
  refuses costs nothing. Put `emailPre()` first in `pre` when later pre-handlers do work you would rather not do for a
  refused address.
- It reads `request.payload.email` (the parsed JSON or form fields, and multipart fields on a route that sets
  `payload.multipart`; hapi 21 answers multipart with 415 otherwise); `field`, `from: 'query'` or your own
  `getEmail(request)` read it elsewhere. `getEmail` may be async (a lookup): what it returns is awaited. One that
  throws or rejects counts as no address, and one warning line names the error (its name only, never its message).
- A missing value (none, `null`, a blank string) goes on with nothing sent (your `validate` schema decides it). A value
  that is there but is not an address (not a string: an array from `{"email":["…"]}`, a form field or query key sent
  twice, a number, an object; over 254 characters; not shaped `x@y`) is refused with `statusCode` (422)
  `email_not_an_address` and nothing sent, because an app that turns an array back into a string (a template literal,
  many database drivers) would otherwise store an address that was never checked. `malformed: 'next'` lets it go on
  (`request.pre.emailValidation.notChecked.why` is `not_an_address`).
- A refused address gets a takeover response, so the handler does not run: `statusCode` (422 by default; 503 for a
  check that could not be made with `failOpen: false`) and hapi's error shape plus our facts:

  ```json
  { "statusCode": 422, "error": "Unprocessable Entity", "message": "This address cannot receive email. Please check it for typos.",
    "code": "email_invalid", "status": "invalid", "did_you_mean": null }
  ```

- Otherwise `request.pre.emailValidation` (`assign` to rename it) holds the outcome:
  `{ checked, stopped, result, notChecked }` (`result` is our API's result; `notChecked.why` says why there is none).

## Joi: the external rule and the extension

hapi validates a route's input with the schema's `validateAsync()`, so Joi external rules run in `options.validate`:

```js
import BaseJoi from 'joi';
import { emailValidationExtension } from '@email-validation/hapi';

const Joi = BaseJoi.extend(emailValidationExtension());

server.route({
  method: 'POST',
  path: '/signup',
  options: {
    validate: { payload: Joi.object({ email: Joi.string().email().required().deliverable() }) },
    handler: (request) => createAccount(request.payload),
  },
});
```

- `emailValidationExtension(options)` is a factory for `Joi.extend()` that adds `.deliverable()` to `Joi.string()`.
  Joi's `extend()` is typed as returning `any`, so TypeScript does not check `.deliverable()`.
- The rule and `emailPre()` on one route send one request for an address (they share the package's memo and checks in
  flight): the rule refuses during validation, and the pre-handler still puts the outcome in `request.pre` for the
  handler, from the same answer.
- `deliverableEmail(options)` is the same rule without the extension: `BaseJoi.string().email().external(deliverableEmail())`.
- Joi runs external rules only after the whole schema passed, so `.email()` and `.required()` always decide first and a
  value they refuse costs nothing. An optional key left out passes.
- A refusal is Joi's own `ValidationError` (type `external`, our `{ code, status, reason, didYouMean, requestId }` in
  `details[].context`). With hapi's default `validate.failAction` (`'error'`) the client gets hapi's generic 400
  `Invalid request payload input`; a `failAction` of your own receives the detailed error (`(request, h, err) => { throw
  err; }` answers 400 with our sentence). The pre-handler gives a 422 with our code instead.
- Joi compiles the rule's sentences as its templates, the `messages` option included: `{{#label}}` works there, and
  braces in a sentence of yours are read as a template (`{#value}` would put the address in the error). The
  pre-handler prints its sentences as they are.
- By hand, outside a route, use `validateAsync()`: Joi's `validate()` throws "Schema with external rules must use
  validateAsync()".

## Options

The same for `emailPre()`, `deliverableEmail()` and `emailValidationExtension()`; a mistake throws a `TypeError` when
it is made, naming the option, never its value.

| Option          | Default                     | Meaning                                                                        |
| --------------- | --------------------------- | ------------------------------------------------------------------------------ |
| `apiKey`        | `EV_API_KEY`                | Your secret key, or a function that returns it (read on each check).           |
| `baseUrl`       | `EV_BASE_URL`, else the US  | `US_BASE_URL` or `EU_BASE_URL` (EU data residency, the same key). `EV_BASE_URL` is read from `process.env` only: when the key comes from another place, pass `baseUrl: EU_BASE_URL` beside `apiKey` for the EU. An `EV_BASE_URL` that is set but empty or blank sends nothing (`base_url_empty`, and `failOpen` decides), never the US default. |
| `stopStatuses`  | `['invalid']`               | The statuses that refuse: `valid`, `invalid`, `catch_all`, `unknown`, `disposable`. |
| `failOpen`      | `true`                      | `false`: a check that cannot be made refuses (`email_unavailable`, 503).       |
| `timeout`       | `5`                         | Seconds our API may spend on the check, 5 to 15.                               |
| `clientTimeout` | `8` (or `timeout` + 3)      | Seconds to wait for our whole answer, above 0, at most 60.                     |
| `messages`      | `MESSAGES`                  | Replaces the sentence of a refusal, by status, `unavailable` or `not_an_address`. |
| `logger`        | `console`                   | Where warning lines go (anything with `warn()`), or `false`.                   |
| `fetch`         | the global `fetch`          | A proxy, or a test's stub; used as it is.                                      |

`emailPre()` only: `field` (`'email'`), `from` (`'payload'` or `'query'`), `getEmail(request)` (may be async),
`malformed` (`'refuse'`, or `'next'`), `assign` (`'emailValidation'`) and `statusCode` (422, 400 to 499).

An `unknown` our side could not finish (reason `timeout` or `internal_error`) never refuses, even with `unknown` in
`stopStatuses`. A 429 or 503 (not `key_daily_cap`) pauses the package's checks for that account for its `Retry-After`
(30 s without one, 300 s at most); requests meanwhile go on (or are refused, with `failOpen: false`).

**Privacy:** our warning lines hold codes and request ids, never the address or the key. Joi's errors hold the
address (`context.value`), and `did_you_mean` is an address too: do not log them whole.

## Licence

MIT: see [LICENSE](LICENSE) (copyright Email Validation LLC).
