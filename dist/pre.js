// email-validation.org for hapi: a route pre-handler that checks the request's address before the handler runs.
//
//   server.route({ method: 'POST', path: '/signup', options: { pre: [emailPre()], handler } });
//
// hapi runs pre-handlers after authentication and input validation, so a request your auth or your `validate`
// schema refuses costs nothing. The pre-handler sends one `POST /v1/validate` per address and, when the status is one
// you stop (only `invalid` by default), answers the request itself with a takeover response (422, hapi's error shape
// plus our code), so the handler never runs. Otherwise the outcome is assigned to `request.pre.emailValidation`. hapi
// itself is never imported: the pre-handler works with the toolkit hapi hands it.
import { STATUS_CODES } from 'node:http';
import { addressOf, Checker, configure, isMissing, optionsObject, refusalFor, typeError, } from './core.js';
/** Where `request.pre` holds the outcome unless `assign` says otherwise. */
export const DEFAULT_ASSIGN = 'emailValidation';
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
export function emailPre(options) {
    const where = 'emailPre';
    const o = optionsObject(options, where);
    const has = (key) => Object.hasOwn(o, key) && o[key] !== undefined;
    const field = has('field') ? o.field : 'email';
    if (typeof field !== 'string' || field === '')
        typeError(where, 'field must be a non-empty string');
    const from = has('from') ? o.from : 'payload';
    if (from !== 'payload' && from !== 'query')
        typeError(where, "from must be 'payload' or 'query'");
    const getEmail = has('getEmail') ? o.getEmail : undefined;
    if (getEmail !== undefined && typeof getEmail !== 'function')
        typeError(where, 'getEmail must be a function');
    const assign = has('assign') ? o.assign : DEFAULT_ASSIGN;
    if (typeof assign !== 'string' || assign === '')
        typeError(where, 'assign must be a non-empty string');
    const statusCode = has('statusCode') ? o.statusCode : 422;
    if (typeof statusCode !== 'number' || !Number.isInteger(statusCode) || statusCode < 400 || statusCode > 499) {
        typeError(where, 'statusCode must be 400 to 499');
    }
    const malformed = has('malformed') ? o.malformed : 'refuse';
    if (malformed !== 'refuse' && malformed !== 'next')
        typeError(where, "malformed must be 'refuse' or 'next'");
    const checker = new Checker(configure(o, where));
    const cfg = checker.config;
    const getter = getEmail;
    /** The address as the options say; a getEmail that throws or rejects counts as none. */
    const read = async (request) => {
        if (!getter)
            return fieldOf(request, from, field);
        try {
            // awaited: getEmail may be async (a lookup); its rejection is handled here like a throw
            return await getter(request);
        }
        catch (err) {
            // only the error's name: its message may quote the request
            checker.warn(`email-validation: getEmail threw ${err instanceof Error ? err.name : typeof err}; no address was read.`);
            return undefined;
        }
    };
    const refuse = (h, code, refused) => {
        const body = { statusCode: code, error: STATUS_CODES[code] ?? 'Unknown', ...refused };
        return h.response(body).code(code).takeover();
    };
    return Object.freeze({
        assign,
        async method(request, h) {
            const value = await read(request);
            // There but not an address: an app that turns an array back into a string (a template literal, many database
            // drivers) would store an address that was never checked, so it is refused by default. Nothing is sent.
            if (malformed === 'refuse' && !isMissing(value) && addressOf(value) === null) {
                return refuse(h, statusCode, {
                    message: cfg.messages.not_an_address,
                    code: 'email_not_an_address',
                    status: null,
                    did_you_mean: null,
                });
            }
            const outcome = await checker.outcome(value);
            const refusal = refusalFor(cfg, outcome);
            if (refusal === null)
                return outcome;
            return refuse(h, refusal.code === 'email_unavailable' ? 503 : statusCode, {
                message: refusal.message,
                code: refusal.code,
                status: refusal.status,
                did_you_mean: refusal.didYouMean,
            });
        },
    });
}
/** The field of the parsed body or the query, when that is an object holding it as its own property. */
function fieldOf(request, from, field) {
    const source = from === 'query' ? request.query : request.payload;
    if (source === null || typeof source !== 'object' || Array.isArray(source))
        return undefined;
    return Object.hasOwn(source, field) ? source[field] : undefined;
}
