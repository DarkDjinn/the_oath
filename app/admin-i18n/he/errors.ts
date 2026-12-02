/**
 * Messages the server answers with. The key is the English message as the server writes it,
 * with each `${…}` value as {0}, {1}… in order of appearance.
 *
 * Two lists:
 *   default       one entry for every message the admin API throws (checked by adminI18n.test.ts)
 *   dataMessages  text that reaches the page as data (import preview, sending progress, history),
 *                 and the same thrown messages written out for each field, so that no English
 *                 field name ends up inside a Hebrew sentence. These are more specific than the
 *                 entries in `default` and must be tried first.
 */
export default {
  // budget
  'Enter a {0}.': 'יש למלא: {0}.',
  'Enter the {0}.': 'יש למלא: {0}.',
  'The {0} can be at most {1} characters.': 'בשדה {0} אפשר להקליד עד {1} תווים.',
  'The {0} must be a whole number from 0 to {1}.': 'בשדה {0} צריך להיות מספר שלם בין 0 ל־{1}.',
  '{0} not found.': '{0}: לא נמצא.',
  'Budget line not found.': 'השורה בתקציב לא נמצאה.',
  'Quote not found.': 'האפשרות לא נמצאה.',
  'The costs this supplier changes must be a list.': 'רשימת ההוצאות שהספק הזה משנה לא התקבלה כמו שצריך. נסו שוב.',
  'A quote can change at most {0} other costs.': 'אפשרות אחת יכולה לשנות עד {0} הוצאות אחרות.',
  'A supplier can only change the cost of other expenses.': 'ספק יכול לשנות רק את המחיר של הוצאות אחרות.',
  '{0} is listed twice.': 'ההוצאה {0} מופיעה פעמיים.',
  'The most you would add cannot be less than what you would add gladly.': 'הסכום הגבוה ביותר שתסכימו להוסיף לא יכול להיות נמוך מהסכום שתוסיפו בשמחה.',
  'A budget can have at most {0} lines.': 'בתקציב אפשר להחזיק עד {0} שורות.',
  'Only an expense can have quotes.': 'רק להוצאה אפשר להוסיף אפשרויות.',
  'A line can have at most {0} quotes.': 'לכל הוצאה אפשר להוסיף עד {0} אפשרויות.',

  // the event: address, details, messages, design, status, password
  'The address may use lowercase letters, digits and single hyphens, 3 to 40 characters, and must start and end with a letter or digit.': 'הכתובת יכולה להכיל אותיות קטנות באנגלית, ספרות ומקפים בודדים, באורך של 3 עד 40 תווים, ועליה להתחיל ולהסתיים באות או בספרה.',
  '"{0}" is reserved. Choose another address.': 'הכתובת ”{0}“ שמורה. בחרו כתובת אחרת.',
  'The address "{0}" is already used by another campaign.': 'הכתובת ”{0}“ כבר בשימוש באירוע אחר.',
  '{0} is limited to {1} characters.': '{0}: אפשר להקליד עד {1} תווים.',
  '{0} must be a date like 2027-05-20.': '{0}: צריך לכתוב תאריך בצורה 2027-05-20.',
  '{0} must be a time like 19:00.': '{0}: צריך לכתוב שעה בצורה 19:00.',
  '{0} must be a full link starting with https://': '{0}: צריך להיות קישור מלא שמתחיל ב־https://',
  '{0} must be a link starting with https://': '{0}: צריך להיות קישור שמתחיל ב־https://',
  'Choose at least one language.': 'בחרו לפחות שפה אחת.',
  'The guest limit must be between 1 and {0}.': 'מגבלת המלווים צריכה להיות בין 1 ל־{0}.',
  'Each message needs some text, up to 2000 characters.': 'כל הודעה צריכה להכיל טקסט, עד 2000 תווים.',
  'Each message must contain {link} so the guest receives their invitation.': 'כל הודעה חייבת לכלול את {link}, כדי שהאורח יקבל את ההזמנה שלו.',
  'Campaign not found.': 'האירוע לא נמצא.',
  'Custom CSS is limited to 20,000 characters.': 'קוד ה־CSS המותאם אישית מוגבל ל־20,000 תווים.',
  '{0} would be hard to read (contrast {1}, needs {2}). Pick colours that are further apart.': '{0}: יהיה קשה לקרוא (ניגודיות {1}, נדרשת {2}). בחרו צבעים רחוקים יותר זה מזה.',
  'That earlier design no longer exists.': 'העיצוב הקודם הזה כבר לא קיים.',
  'Unknown campaign status.': 'מצב האירוע שנבחר אינו מוכר.',
  'The password must be at least 10 characters.': 'הסיסמה צריכה להכיל לפחות 10 תווים.',
  'Type the campaign address to confirm.': 'הקלידו את כתובת האירוע כדי לאשר.',

  // import
  'Row {0}: {1} Fix or untick {2} and try again.': 'שורה {0}: {1} תקנו את השורות שיש בהן שגיאות או בטלו את הסימון שלהן, ונסו שוב.',
  'No rows are selected for import.': 'לא נבחרו שורות לייבוא.',
  'No CSV content received.': 'הקובץ לא התקבל. נסו להעלות אותו שוב.',

  // guests and their replies
  'Additional guests must be a list of names.': 'המלווים צריכים להיות רשימה של שמות.',
  'This invitation does not include additional guests.': 'ההזמנה הזאת לא כוללת מלווים.',
  'At most {0} additional {1} can be added.': 'אפשר להוסיף עד {0} מלווים.',
  'A guest limit must be between 0 and {0}, or empty to use your usual limit.': 'מגבלת המלווים צריכה להיות בין 0 ל־{0}, או ריקה כדי להשתמש במגבלה הרגילה שלכם.',
  'Invitation not found.': 'ההזמנה לא נמצאה.',
  'This invitation is not accepting replies.': 'ההזמנה הזאת לא מקבלת תשובות כרגע.',
  'Replies are closed. Please contact the couple directly.': 'קבלת התשובות נסגרה. פנו ישירות אל בני הזוג.',
  'Please choose whether you are attending.': 'בחרו אם אתם מגיעים.',
  'Unknown RSVP status.': 'התשובה שנבחרה אינה מוכרת.',
  'That phone number is not valid.': 'מספר הטלפון אינו תקין.',
  '"{0}" is not a phone number.': '”{0}“ אינו מספר טלפון.',
  '"{0}" does not look like a complete phone number.': '”{0}“ לא נראה כמו מספר טלפון מלא.',

  // photos
  'Choose one of your recent photos.': 'בחרו אחת מהתמונות האחרונות שלכם.',
  'That photo is no longer in your recent photos.': 'התמונה הזאת כבר לא נמצאת בתמונות האחרונות שלכם.',
  'No image received.': 'התמונה לא התקבלה. נסו שוב.',
  'The photo is larger than 12 MB.': 'התמונה גדולה מ־12 מ״ב.',
  'That file is not an image we can read. Use JPEG, PNG, WebP or AVIF.': 'לא הצלחנו לקרוא את הקובץ כתמונה. השתמשו בקובץ JPEG, PNG, WebP או AVIF.',

  // sending by WhatsApp
  'The invitation must be open to guests before it is sent, or they would open a link that does not work yet.': 'צריך לפתוח את ההזמנה לאורחים לפני השליחה, אחרת הם יפתחו קישור שעדיין לא עובד.',
  'That WhatsApp account is not linked.': 'חשבון הוואטסאפ הזה לא מקושר.',
  'There is nobody to send to: every guest with a phone number already has their invitation.': 'אין למי לשלוח: כל האורחים שיש להם מספר טלפון כבר קיבלו את ההזמנה.',

  // sign-in and general
  'Too many sign-in attempts. Try again in a few minutes.': 'יותר מדי ניסיונות כניסה. נסו שוב בעוד כמה דקות.',
  'Wrong name or password.': 'שם הכניסה או הסיסמה שגויים.',
  'Only the owner can do this.': 'רק בעל השירות יכול לעשות את זה.',
  'Not found.': 'לא נמצא.',
  'Something went wrong. Please try again.': 'משהו השתבש. נסו שוב.',
} satisfies Record<string, string> as Record<string, string>

/**
 * Text that arrives as data, and thrown messages written out per field. Not found by the test's
 * scan of thrown messages, so it is kept apart. Order matters among the entries with values:
 * the more specific sentence comes first.
 */
export const dataMessages = {
  // thrown, but with a code the scan cannot read (server/core/invitations.ts)
  'A name is required.': 'צריך להקליד שם.',
  'Names are limited to {0} characters.': 'שם יכול להכיל עד {0} תווים.',
  'This field is limited to {0} characters.': 'בשדה הזה אפשר להקליד עד {0} תווים.',
  'At most 1 additional guest can be added.': 'אפשר להוסיף מלווה אחד לכל היותר.',

  // thrown before a request reaches the admin API (server/middleware/security.ts)
  'Sign in required.': 'צריך להיכנס מחדש.',
  'Too many requests. Please try again in a few minutes.': 'יותר מדי בקשות. נסו שוב בעוד כמה דקות.',
  'Request too large.': 'הבקשה גדולה מדי.',
  'Cross-origin request refused.': 'הבקשה נדחתה כי היא הגיעה מאתר אחר.',

  // budget, field by field
  'Enter a name.': 'הקלידו שם.',
  'Enter a supplier name.': 'הקלידו את שם הספק או המקום.',
  'The name can be at most {0} characters.': 'השם יכול להכיל עד {0} תווים.',
  'The supplier name can be at most {0} characters.': 'שם הספק יכול להכיל עד {0} תווים.',
  'The note can be at most {0} characters.': 'ההערה יכולה להכיל עד {0} תווים.',
  'Enter the number of guests.': 'הקלידו את מספר האורחים.',
  'Enter the average gift.': 'הקלידו את המתנה הממוצעת.',
  'Enter the cost of {0} with this supplier.': 'הקלידו כמה תעלה ההוצאה {0} עם הספק הזה.',
  'The number of guests must be a whole number from 0 to {0}.': 'מספר האורחים צריך להיות מספר שלם בין 0 ל־{0}.',
  'The average gift must be a whole number from 0 to {0}.': 'המתנה הממוצעת צריכה להיות מספר שלם בין 0 ל־{0}.',
  'The amount you would add gladly must be a whole number from 0 to {0}.': 'הסכום שתוסיפו בשמחה צריך להיות מספר שלם בין 0 ל־{0}.',
  'The most you would add must be a whole number from 0 to {0}.': 'הסכום הגבוה ביותר שתסכימו להוסיף צריך להיות מספר שלם בין 0 ל־{0}.',
  'The original price must be a whole number from 0 to {0}.': 'המחיר הראשון של הספק צריך להיות מספר שלם בין 0 ל־{0}.',
  'The amount paid must be a whole number from 0 to {0}.': 'הסכום ששולם צריך להיות מספר שלם בין 0 ל־{0}.',
  'The amount must be a whole number from 0 to {0}.': 'הסכום צריך להיות מספר שלם בין 0 ל־{0}.',
  'The fixed price must be a whole number from 0 to {0}.': 'המחיר הקבוע צריך להיות מספר שלם בין 0 ל־{0}.',
  'The price per guest must be a whole number from 0 to {0}.': 'המחיר לאורח צריך להיות מספר שלם בין 0 ל־{0}.',
  'The cost of {0} with this supplier must be a whole number from 0 to {1}.': 'המחיר של ההוצאה {0} עם הספק הזה צריך להיות מספר שלם בין 0 ל־{1}.',

  // the event's details, field by field
  'A name is limited to {0} characters.': 'שם יכול להכיל עד {0} תווים.',
  'The venue name is limited to {0} characters.': 'שם מקום האירוע יכול להכיל עד {0} תווים.',
  'The address is limited to {0} characters.': 'הכתובת יכולה להכיל עד {0} תווים.',
  'The dress code is limited to {0} characters.': 'קוד הלבוש יכול להכיל עד {0} תווים.',
  'The notes is limited to {0} characters.': 'ההערות יכולות להכיל עד {0} תווים.',
  'The invitation line is limited to {0} characters.': 'שורת ההזמנה יכולה להכיל עד {0} תווים.',
  'The opening paragraph is limited to {0} characters.': 'פסקת הפתיחה יכולה להכיל עד {0} תווים.',
  'The closing line is limited to {0} characters.': 'שורת הסיום יכולה להכיל עד {0} תווים.',
  'The headline is limited to {0} characters.': 'הכותרת יכולה להכיל עד {0} תווים.',
  'The Google Maps link is limited to {0} characters.': 'הקישור לגוגל מפות יכול להכיל עד {0} תווים.',
  'The Waze link is limited to {0} characters.': 'הקישור לווייז יכול להכיל עד {0} תווים.',
  'The wedding date must be a date like 2027-05-20.': 'את תאריך החתונה צריך לכתוב בצורה 2027-05-20.',
  'The reply-by date must be a date like 2027-05-20.': 'את התאריך האחרון לתשובה צריך לכתוב בצורה 2027-05-20.',
  'The reception time must be a time like 19:00.': 'את שעת קבלת הפנים צריך לכתוב בצורה 19:00.',
  'The ceremony time must be a time like 19:00.': 'את שעת החופה צריך לכתוב בצורה 19:00.',
  'The Google Maps link must be a full link starting with https://': 'הקישור לגוגל מפות צריך להיות קישור מלא שמתחיל ב־https://',
  'The Waze link must be a full link starting with https://': 'הקישור לווייז צריך להיות קישור מלא שמתחיל ב־https://',
  'The Google Maps link must be a link starting with https://': 'הקישור לגוגל מפות צריך להתחיל ב־https://',
  'The Waze link must be a link starting with https://': 'הקישור לווייז צריך להתחיל ב־https://',

  // colours that are too close, by what would be hard to read
  'Text on the background would be hard to read (contrast {0}, needs {1}). Pick colours that are further apart.': 'יהיה קשה לקרוא את הטקסט על הרקע (ניגודיות {0}, נדרשת {1}). בחרו צבעים רחוקים יותר זה מזה.',
  'Quiet text on the background would be hard to read (contrast {0}, needs {1}). Pick colours that are further apart.': 'יהיה קשה לקרוא את הטקסט המשני על הרקע (ניגודיות {0}, נדרשת {1}). בחרו צבעים רחוקים יותר זה מזה.',
  'Text inside form fields would be hard to read (contrast {0}, needs {1}). Pick colours that are further apart.': 'יהיה קשה לקרוא את הטקסט בתוך שדות הטופס (ניגודיות {0}, נדרשת {1}). בחרו צבעים רחוקים יותר זה מזה.',
  'Headings and lines on the background would be hard to read (contrast {0}, needs {1}). Pick colours that are further apart.': 'יהיה קשה לראות את הכותרות והקווים על הרקע (ניגודיות {0}, נדרשת {1}). בחרו צבעים רחוקים יותר זה מזה.',
  'Button and ribbon text on the second accent would be hard to read (contrast {0}, needs {1}). Pick colours that are further apart.': 'יהיה קשה לקרוא את הטקסט שעל הכפתורים והסרט בצבע ההדגשה השני (ניגודיות {0}, נדרשת {1}). בחרו צבעים רחוקים יותר זה מזה.',

  // import preview: the file
  'The file is empty.': 'הקובץ ריק.',
  'The first row must hold the column names, and one of them must be "name". Download the template to see how.': 'השורה הראשונה צריכה להכיל את שמות העמודות, ואחת מהן חייבת להיות name. הורידו את התבנית כדי לראות דוגמה.',
  'The file has more than {0} rows.': 'בקובץ יש יותר מ־{0} שורות.',
  'The file has the column names but no guests under them.': 'בקובץ יש שמות עמודות, אבל אין אורחים מתחתיהם.',

  // import preview: one row
  'The name is empty.': 'השם ריק.',
  'The name is longer than {0} characters.': 'השם ארוך מ־{0} תווים.',
  'The plus_one_allowed column can be at most {0}, but this row says {1}.': 'בעמודה plus_one_allowed אפשר לכתוב {0} לכל היותר, אבל בשורה הזאת כתוב {1}.',
  'The plus_one_allowed column must be a number, true or false, but this row says "{0}".': 'בעמודה plus_one_allowed צריך לכתוב מספר, true או false, אבל בשורה הזאת כתוב ”{0}“.',
  'The language column must be he, en or ru, but this row says "{0}".': 'בעמודה language צריך לכתוב he, en או ru, אבל בשורה הזאת כתוב ”{0}“.',
  'Same name as row {0}. Both will be added as separate guests unless you untick one.': 'אותו שם כמו בשורה {0}. שתי השורות יתווספו כאורחים נפרדים, אלא אם תבטלו את הסימון של אחת מהן.',
  'You already have a guest with this name. Adding this row makes a second, separate guest.': 'כבר יש לכם אורח בשם הזה. הוספת השורה תיצור אורח שני, נפרד.',

  // import: the first row that stops it, written out so the row's own message is in Hebrew too
  'Row {0}: The name is empty. Fix or untick this row and try again.': 'שורה {0}: השם ריק. תקנו את השורה או בטלו את הסימון שלה, ונסו שוב.',
  'Row {0}: The name is empty. Fix or untick the {1} rows with errors and try again.': 'שורה {0}: השם ריק. תקנו את {1} השורות שיש בהן שגיאות או בטלו את הסימון שלהן, ונסו שוב.',
  'Row {0}: The name is longer than {1} characters. Fix or untick this row and try again.': 'שורה {0}: השם ארוך מ־{1} תווים. תקנו את השורה או בטלו את הסימון שלה, ונסו שוב.',
  'Row {0}: The name is longer than {1} characters. Fix or untick the {2} rows with errors and try again.': 'שורה {0}: השם ארוך מ־{1} תווים. תקנו את {2} השורות שיש בהן שגיאות או בטלו את הסימון שלהן, ונסו שוב.',
  'Row {0}: The plus_one_allowed column can be at most {1}, but this row says {2}. Fix or untick this row and try again.': 'שורה {0}: בעמודה plus_one_allowed אפשר לכתוב {1} לכל היותר, אבל בשורה הזאת כתוב {2}. תקנו את השורה או בטלו את הסימון שלה, ונסו שוב.',
  'Row {0}: The plus_one_allowed column can be at most {1}, but this row says {2}. Fix or untick the {3} rows with errors and try again.': 'שורה {0}: בעמודה plus_one_allowed אפשר לכתוב {1} לכל היותר, אבל בשורה הזאת כתוב {2}. תקנו את {3} השורות שיש בהן שגיאות או בטלו את הסימון שלהן, ונסו שוב.',
  'Row {0}: The plus_one_allowed column must be a number, true or false, but this row says "{1}". Fix or untick this row and try again.': 'שורה {0}: בעמודה plus_one_allowed צריך לכתוב מספר, true או false, אבל בשורה הזאת כתוב ”{1}“. תקנו את השורה או בטלו את הסימון שלה, ונסו שוב.',
  'Row {0}: The plus_one_allowed column must be a number, true or false, but this row says "{1}". Fix or untick the {2} rows with errors and try again.': 'שורה {0}: בעמודה plus_one_allowed צריך לכתוב מספר, true או false, אבל בשורה הזאת כתוב ”{1}“. תקנו את {2} השורות שיש בהן שגיאות או בטלו את הסימון שלהן, ונסו שוב.',
  'Row {0}: The language column must be he, en or ru, but this row says "{1}". Fix or untick this row and try again.': 'שורה {0}: בעמודה language צריך לכתוב he, en או ru, אבל בשורה הזאת כתוב ”{1}“. תקנו את השורה או בטלו את הסימון שלה, ונסו שוב.',
  'Row {0}: The language column must be he, en or ru, but this row says "{1}". Fix or untick the {2} rows with errors and try again.': 'שורה {0}: בעמודה language צריך לכתוב he, en או ru, אבל בשורה הזאת כתוב ”{1}“. תקנו את {2} השורות שיש בהן שגיאות או בטלו את הסימון שלהן, ונסו שוב.',
  'Row {0}: "{1}" is not a phone number. Fix or untick this row and try again.': 'שורה {0}: ”{1}“ אינו מספר טלפון. תקנו את השורה או בטלו את הסימון שלה, ונסו שוב.',
  'Row {0}: "{1}" is not a phone number. Fix or untick the {2} rows with errors and try again.': 'שורה {0}: ”{1}“ אינו מספר טלפון. תקנו את {2} השורות שיש בהן שגיאות או בטלו את הסימון שלהן, ונסו שוב.',
  'Row {0}: "{1}" does not look like a complete phone number. Fix or untick this row and try again.': 'שורה {0}: ”{1}“ לא נראה כמו מספר טלפון מלא. תקנו את השורה או בטלו את הסימון שלה, ונסו שוב.',
  'Row {0}: "{1}" does not look like a complete phone number. Fix or untick the {2} rows with errors and try again.': 'שורה {0}: ”{1}“ לא נראה כמו מספר טלפון מלא. תקנו את {2} השורות שיש בהן שגיאות או בטלו את הסימון שלהן, ונסו שוב.',

  // linking a WhatsApp account
  'WhatsApp did not let us connect. Try again in a few minutes.': 'וואטסאפ לא אפשרה לנו להתחבר. נסו שוב בעוד כמה דקות.',

  // sending by WhatsApp: why a run stopped
  'Stopped by you.': 'עצרתם את השליחה.',
  'Sending stopped unexpectedly. Check the guest list and start again.': 'השליחה נעצרה באופן לא צפוי. בדקו את רשימת האורחים והתחילו שוב.',
  'This WhatsApp account reached its limit of {0} messages for today. Send the rest tomorrow.': 'חשבון הוואטסאפ הזה הגיע למגבלה של {0} הודעות להיום. שלחו את השאר מחר.',
  'The WhatsApp account is no longer linked. Link it again and send the rest.': 'חשבון הוואטסאפ כבר לא מקושר. קשרו אותו מחדש ושלחו את השאר.',
  'The WhatsApp account is not connected. Link it again and send the rest.': 'חשבון הוואטסאפ לא מחובר. קשרו אותו מחדש ושלחו את השאר.',
  'WhatsApp did not answer. Check the linked phone is online and send the rest.': 'וואטסאפ לא ענה. בדקו שהטלפון המקושר מחובר לאינטרנט ושלחו את השאר.',

  // sending by WhatsApp: why one guest's message failed
  'This number is not on WhatsApp.': 'המספר הזה לא רשום בוואטסאפ.',
  'Could not be sent.': 'השליחה נכשלה.',

  // a guest's history
  'Sent automatically from the service\'s WhatsApp': 'נשלח אוטומטית מהוואטסאפ של השירות',
  'Sent automatically from the couple\'s own WhatsApp': 'נשלח אוטומטית מהוואטסאפ של בני הזוג',
  'Sent automatically from {0}': 'נשלח אוטומטית מתוך {0}',
  'This number is not on WhatsApp. (from the service\'s WhatsApp)': 'המספר הזה לא רשום בוואטסאפ (מהוואטסאפ של השירות)',
  'This number is not on WhatsApp. (from the couple\'s own WhatsApp)': 'המספר הזה לא רשום בוואטסאפ (מהוואטסאפ של בני הזוג)',
  'Could not be sent. (from the service\'s WhatsApp)': 'השליחה נכשלה (מהוואטסאפ של השירות)',
  'Could not be sent. (from the couple\'s own WhatsApp)': 'השליחה נכשלה (מהוואטסאפ של בני הזוג)',
  '{0} (from the service\'s WhatsApp)': '{0} (מהוואטסאפ של השירות)',
  '{0} (from the couple\'s own WhatsApp)': '{0} (מהוואטסאפ של בני הזוג)',
  'Marked as sent by hand': 'סומן כנשלח באופן ידני',
  'New link issued; the old one stopped working': 'נוצר קישור חדש; הקישור הישן הפסיק לעבוד',
  'Not attending': 'לא מגיעים',
  'Attending, bringing {0}: {1}': 'מגיעים, עם {0} מלווים: {1}',

  // a guest's history: what was edited. One change is written out; several fall to the last entry.
  'Changed name to "{0}"': 'שונה: השם ל־”{0}“',
  'Changed phone number': 'שונה: מספר הטלפון',
  'Changed phone number removed': 'מספר הטלפון הוסר',
  'Changed language to he': 'שונה: השפה לעברית',
  'Changed language to en': 'שונה: השפה לאנגלית',
  'Changed language to ru': 'שונה: השפה לרוסית',
  'Changed answer to attending': 'שונה: התשובה ל”מגיעים“',
  'Changed answer to declined': 'שונה: התשובה ל”לא מגיעים“',
  'Changed answer to pending': 'שונה: התשובה ל”אין תשובה“',
  'Changed guests they bring ({0})': 'שונה: המלווים ({0})',
  'Changed guest limit to the campaign default': 'שונה: מגבלת המלווים למגבלה הרגילה שלכם',
  'Changed guest limit to {0}': 'שונה: מגבלת המלווים ל־{0}',
  'Changed dietary notes': 'שונה: הערות התזונה',
  'Changed {0}': 'שונה: {0}',
} satisfies Record<string, string> as Record<string, string>
