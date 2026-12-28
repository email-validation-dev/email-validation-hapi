import { type EmailRuleOptions, type Status } from './core.ts';
/** The error type Joi gives an external rule's `helpers.message()` error (`details[].type`). */
export declare const JOI_ERROR_TYPE = "external";
/** The rule the extension adds to `Joi.string()`. */
export declare const JOI_RULE_NAME = "deliverable";
/** Our facts in a refusal's `details[].context` (Joi adds its own `label`, `value` and `key`). */
export interface DeliverableEmailContext {
    [key: string]: unknown;
    /** `email_<status>`, or `email_unavailable` (a check that could not be made, with `failOpen: false`). */
    code: string;
    /** Our status, or null when there is no result. */
    status: Status | null;
    /** Our reason (e.g. `no_mailbox`), or null. */
    reason: string | null;
    /** The API's suggested correction of a likely typo, or null: an address, so personal data. */
    didYouMean: string | null;
    /** Our API's request id, or null. */
    requestId: string | null;
}
/** The part of the helpers Joi passes an external rule that this rule uses. */
export interface JoiExternalHelpers {
    message(messages: Record<string, string>, local?: DeliverableEmailContext): unknown;
}
/** The method of Joi's `any.external(method)`. */
export type DeliverableEmailExternal = (value: unknown, helpers: JoiExternalHelpers) => Promise<unknown>;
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
export declare function deliverableEmail(options?: EmailRuleOptions): DeliverableEmailExternal;
/** The part of Joi's root the extension uses: `Joi.string()`, whose schema becomes the extension's base. */
export interface JoiRootLike<S> {
    string(): S;
}
/** The part of a Joi schema the extension's rule uses. */
export interface JoiSchemaLike {
    external(method: DeliverableEmailExternal, description?: string): unknown;
}
/** The extension object Joi's `extend()` takes (the parts this extension sets). */
export interface EmailValidationJoiExtension<S> {
    type: 'string';
    base: S;
    rules: {
        deliverable: {
            method(this: JoiSchemaLike): unknown;
        };
    };
}
/**
 * A Joi extension (a factory for `Joi.extend()`) that adds `.deliverable()` to `Joi.string()`: the same external rule
 * as `deliverableEmail(options)`, one per extension, sharing the package's memo and pause like every other rule.
 * `const Joi = BaseJoi.extend(emailValidationExtension(options))`, then
 * `Joi.string().email().deliverable()`. Joi's `extend()` is typed as returning `any`, so TypeScript does not check
 * `.deliverable()`.
 */
export declare function emailValidationExtension(options?: EmailRuleOptions): <S>(joi: JoiRootLike<S>) => EmailValidationJoiExtension<S>;
