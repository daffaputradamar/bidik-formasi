/**
 * pg 8 already treats sslmode=prefer/require/verify-ca as verify-full and warns that pg 9 will not.
 * Spelling out verify-full keeps today's certificate check after that upgrade and silences the warning.
 */
export const urlDatabase = (url: string) => url.replace(/\bsslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full")
