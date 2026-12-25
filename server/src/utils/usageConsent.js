// What Sweety counts has a version. A yes counts only for the version that the person was shown, so
// someone who said yes to less is asked again. Raise it when more is counted, and change the texts
// in the client with it (its USAGE_VERSION must be the same number).
export const USAGE_VERSION = 2;

export const hasAgreed = ({ sharesUsage, usageVersion }) =>
  sharesUsage === true && usageVersion >= USAGE_VERSION;

// The same in SQL, for a row of users. table is its alias with a dot, or nothing.
export const agreedSql = (table = '') =>
  `(${table}shares_usage AND ${table}usage_version >= ${USAGE_VERSION})`;
