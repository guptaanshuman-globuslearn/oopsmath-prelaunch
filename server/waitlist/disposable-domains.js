// Common disposable / throwaway email domains. Subdomains of these are blocked too.
// Not exhaustive on purpose: it catches the usual suspects without a network lookup.
export const DISPOSABLE_DOMAINS = new Set([
  "10minutemail.com", "10minutemail.net", "20minutemail.com", "33mail.com", "anonbox.net",
  "anonymbox.com", "burnermail.io", "byom.de", "dayrep.com", "deadaddress.com",
  "discard.email", "discardmail.com", "dispostable.com", "dodgit.com", "dropmail.me",
  "e4ward.com", "emailfake.com", "emailondeck.com", "emailtemporanea.com", "fakeinbox.com",
  "fakemail.net", "fakemailgenerator.com", "filzmail.com", "getairmail.com",
  "getnada.com", "guerrillamail.biz", "guerrillamail.com", "guerrillamail.de", "guerrillamail.info",
  "guerrillamail.net", "guerrillamail.org", "guerrillamailblock.com", "harakirimail.com", "incognitomail.org",
  "inboxbear.com", "inboxkitten.com", "jetable.org", "kasmail.com", "mail-temp.com",
  "mail.tm", "mailcatch.com", "maildrop.cc", "mailexpire.com", "mailforspam.com",
  "mailinator.com", "mailinator.net", "mailinator2.com", "mailnesia.com", "mailnull.com",
  "mailpoof.com", "mailsac.com", "mailtemp.net", "mintemail.com", "mohmal.com",
  "moakt.com", "mt2015.com", "mytemp.email", "mytrashmail.com", "nada.email",
  "neverbox.com", "no-spam.ws", "nowmymail.com", "objectmail.com", "one-time.email",
  "owlymail.com", "pokemail.net", "proxymail.eu", "rcpt.at", "sharklasers.com",
  "shieldemail.com", "spam4.me", "spamavert.com", "spambog.com", "spambox.us",
  "spamex.com", "spamfree24.org", "spamgourmet.com", "spamherelots.com", "spaml.com",
  "superrito.com", "teleworm.us", "temp-mail.io", "temp-mail.org", "tempail.com",
  "tempemail.net", "tempinbox.com", "tempmail.com", "tempmail.dev", "tempmail.net",
  "tempmail.plus", "tempmailaddress.com", "tempmailo.com", "tempr.email", "temporaryemail.net",
  "thankyou2010.com", "throwam.com", "throwawaymail.com", "tmail.ws", "tmpmail.net",
  "tmpmail.org", "trash-mail.com", "trashmail.com", "trashmail.de", "trashmail.net",
  "trashmail.ws", "trbvm.com", "wegwerfmail.de", "wegwerfmail.net", "yopmail.com",
  "yopmail.fr", "yopmail.net", "zetmail.com", "emailnax.com", "minuteinbox.com",
]);

export function isDisposableDomain(domain) {
  const parts = String(domain).toLowerCase().split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    if (DISPOSABLE_DOMAINS.has(parts.slice(i).join("."))) return true;
  }
  return false;
}
