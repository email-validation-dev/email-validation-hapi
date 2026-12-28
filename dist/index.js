// email-validation.org for hapi: a route pre-handler (`emailPre()`) and, for hapi's validator Joi, an external rule
// (`deliverableEmail()`) and the same rule as a Joi extension (`emailValidationExtension()`, `.deliverable()`).
export { DEFAULT_STOP_STATUSES, EU_BASE_URL, MEMO_ENTRIES, MEMO_TTL_S, MESSAGES, STATUSES, US_BASE_URL, USER_AGENT, } from './core.js';
export { deliverableEmail, emailValidationExtension, JOI_ERROR_TYPE, JOI_RULE_NAME, } from './joi.js';
export { DEFAULT_ASSIGN, emailPre, } from './pre.js';
export { VERSION } from './version.js';
