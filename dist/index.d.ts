export { DEFAULT_STOP_STATUSES, type EmailRefusal, type EmailRuleOptions, type EmailValidationOutcome, EU_BASE_URL, MEMO_ENTRIES, MEMO_TTL_S, MESSAGES, type MessageKind, type NotChecked, type NotCheckedReason, STATUSES, type Status, US_BASE_URL, USER_AGENT, type ValidationResult, type WarnLogger, } from './core.ts';
export { type DeliverableEmailContext, type DeliverableEmailExternal, deliverableEmail, type EmailValidationJoiExtension, emailValidationExtension, JOI_ERROR_TYPE, JOI_RULE_NAME, type JoiExternalHelpers, type JoiRootLike, type JoiSchemaLike, } from './joi.ts';
export { DEFAULT_ASSIGN, type EmailPre, type EmailPreOptions, type EmailRefusalBody, emailPre, type HapiRequestLike, type HapiResponseLike, type HapiToolkitLike, } from './pre.ts';
export { VERSION } from './version.ts';
