// email-validation.org for hapi's validator, Joi: "this address can receive mail" as a Joi external rule, and the
// same rule as a Joi extension, for `validate.payload` (or query) of a hapi route.
//
//   const Joi = BaseJoi.extend(emailValidationExtension());
//   server.route({ method: 'POST', path: '/signup', options: {
//     validate: { payload: Joi.object({ email: Joi.string().email().required().deliverable() }) },
//     handler,
//   } });
//
// hapi validates a route's input with the schema's `validateAsync()`, so external rules run there. Joi calls them only
// after the whole schema passed, so its own format check (`.email()`) always decides first and a value it refuses
// costs nothing. The rule sends one `POST /v1/validate` per address and, when the status is one you stop (only
// `invalid` by default), returns Joi's own error (`helpers.message()`, type `external`). Joi itself is never imported:
// the extension is a factory Joi's `extend()` calls with the Joi you have (17.9 or later, 18.x).
import { Checker, configure, optionsObject, refusalFor } from './core.js';
/** The error type Joi gives an external rule's `helpers.message()` error (`details[].type`). */
export const JOI_ERROR_TYPE = 'external';
/** The rule the extension adds to `Joi.string()`. */
export const JOI_RULE_NAME = 'deliverable';
/**
 * A Joi external rule that the address can receive mail: `Joi.string().email().external(deliverableEmail(options))`.
 * hapi's route validation runs it (hapi calls `validateAsync()`); by hand, use `validateAsync()` too.
 *
 * - Passes a value that is not there (an optional key left out, null, a blank string allowed by `.allow('')`) and a
 *   value not shaped like an address (nothing sent).
 * - One check per address: every rule and pre-handler of the package shares the answers of the last ten minutes (500
 *   addresses at most) and the checks in flight, so this rule and `emailPre()` on one route send one request.
 * - Refuses the statuses in `stopStatuses` (only `invalid` by default) with Joi's own `ValidationError`: one of
 *   `MESSAGES` (or yours), type `external`, our `{ code, status, reason, didYouMean, requestId }` in
 *   `details[].context`. On a hapi route that is a 400 through the route's `validate.failAction`.
 * - Fails open: a check that cannot be made passes; with `failOpen: false` it refuses with `email_unavailable`.
 */
export function deliverableEmail(options) {
    return externalFor(options, 'deliverableEmail');
}
function externalFor(options, where) {
    const checker = new Checker(configure(optionsObject(options, where), where));
    const cfg = checker.config;
    return async function deliverableEmailExternal(value, helpers) {
        const refusal = refusalFor(cfg, await checker.outcome(value));
        // undefined: the value passes unchanged
        if (refusal === null)
            return undefined;
        if (helpers === null || typeof helpers !== 'object' || typeof helpers.message !== 'function') {
            throw new TypeError(`${where}: needs Joi 17.9 or later (external rules with helpers.message)`);
        }
        return helpers.message({ [JOI_ERROR_TYPE]: refusal.message }, {
            code: refusal.code,
            status: refusal.status,
            reason: refusal.reason,
            didYouMean: refusal.didYouMean,
            requestId: refusal.requestId,
        });
    };
}
/**
 * A Joi extension (a factory for `Joi.extend()`) that adds `.deliverable()` to `Joi.string()`: the same external rule
 * as `deliverableEmail(options)`, one per extension, sharing the package's memo and pause like every other rule.
 * `const Joi = BaseJoi.extend(emailValidationExtension(options))`, then
 * `Joi.string().email().deliverable()`. Joi's `extend()` is typed as returning `any`, so TypeScript does not check
 * `.deliverable()`.
 */
export function emailValidationExtension(options) {
    const external = externalFor(options, 'emailValidationExtension');
    return (joi) => ({
        type: 'string',
        base: joi.string(),
        rules: {
            // JOI_RULE_NAME
            deliverable: {
                method() {
                    return this.external(external, 'deliverable email address');
                },
            },
        },
    });
}
