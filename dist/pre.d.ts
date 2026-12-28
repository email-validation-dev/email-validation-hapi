import { type EmailRuleOptions, type Status } from './core.ts';
/** Where `request.pre` holds the outcome unless `assign` says otherwise. */
export declare const DEFAULT_ASSIGN = "emailValidation";
/** The part of hapi's request the pre-handler reads. */
export interface HapiRequestLike {
    readonly payload?: unknown;
    readonly query?: unknown;
}
/** The part of hapi's response object the pre-handler uses. */
export interface HapiResponseLike {
    code(statusCode: number): HapiResponseLike;
    takeover(): HapiResponseLike;
}
/** The part of hapi's response toolkit (`h`) the pre-handler uses. */
export interface HapiToolkitLike {
    response(value?: unknown): HapiResponseLike;
}
/** The pre-handler's options: the check's, and where the address is and how a refusal is answered. */
export interface EmailPreOptions extends EmailRuleOptions {
    /** The field holding the address. Default `'email'`. */
    field?: string;
    /** Where that field is: the parsed body (`'payload'`, default: JSON, form or multipart fields) or `'query'`. */
    from?: 'payload' | 'query';
    /**
     * Reads the address yourself instead (`field` and `from` are then not used). It may be async (a lookup): what it
     * returns is awaited. One that throws or rejects counts as no address (one warning line with the error's name only).
     */
    getEmail?: (request: HapiRequestLike) => unknown | Promise<unknown>;
    /**
     * A value that is there but is not an address (not a string, as an array from `{"email":["…"]}` or a form field
     * sent twice; over 254 characters; not shaped `x@y`): `'refuse'` (default) answers `statusCode` (422)
     * `email_not_an_address`, `'next'` lets the request go on. Never sent either way (no credit).
     */
    malformed?: 'refuse' | 'next';
    /** The key of `request.pre` (and `request.preResponses`) that gets the outcome. Default `'emailValidation'`. */
    assign?: string;
    /** The HTTP status of a refusal, 400 to 499. Default 422. A check that could not be made (fail closed) is 503. */
    statusCode?: number;
}
/** The body of a refusal: hapi's error shape (`statusCode`, `error`, `message`) and our facts. */
export interface EmailRefusalBody {
    readonly statusCode: number;
    /** The status code's reason phrase, as hapi's own errors have it. */
    readonly error: string;
    /** One of `MESSAGES` (or yours): never the address, the key or our API's own error text. */
    readonly message: string;
    /** `email_<status>`, `email_unavailable` or `email_not_an_address`. */
    readonly code: string;
    /** Our status, or null when there is no result. */
    readonly status: Status | null;
    /** The API's suggested correction of a likely typo, or null. */
    readonly did_you_mean: string | null;
}
/** A pre-handler for a route's `options.pre`: hapi's `{ method, assign }` object. */
export interface EmailPre {
    readonly assign: string;
    method(request: HapiRequestLike, h: HapiToolkitLike): Promise<object>;
}
/**
 * A route pre-handler that checks the request's address: `options: { pre: [emailPre(options)] }`.
 *
 * - Reads `request.payload.email` (`field`, `from: 'query'` or `getEmail`, which may be async, to read it elsewhere).
 *   A missing value passes with nothing sent (your `validate` schema decides it). A value that is there but is not an
 *   address (an array, a form field sent twice, not shaped `x@y`) is refused with 422 `email_not_an_address`, nothing
 *   sent, unless `malformed: 'next'`.
 * - One check per address: every pre-handler and Joi rule of the package shares the answers of the last ten minutes
 *   (500 addresses at most) and the checks in flight, so the pre-handler and the Joi rule on one route send one
 *   request.
 * - Refuses the statuses in `stopStatuses` (only `invalid` by default) with a takeover response: `statusCode` (422)
 *   and `{ statusCode, error, message, code, status, did_you_mean }`. The handler does not run.
 * - Fails open: a check that cannot be made (our API slow, down, out of credits, rate limited, a wrong key) lets the
 *   request through; with `failOpen: false` it answers 503 `email_unavailable`.
 * - Otherwise `request.pre[assign]` holds the outcome: `{ checked, stopped, result, notChecked }`.
 */
export declare function emailPre(options?: EmailPreOptions): EmailPre;
