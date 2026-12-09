# User guide

UMaT Exchange is a campus noticeboard for buying, selling and giving away useful
items. Buyers contact sellers on WhatsApp; the platform does not handle money or
delivery.

## 1. Creating an account

1. Open the site and choose **Create an account**.
2. Enter your name, email, institution and a password of at least 8 characters
   containing a letter and a number.
3. Optionally add a WhatsApp number and tick the consent box. This lets buyers
   start a WhatsApp chat about your listings. You can change or disable it later
   in **Profile & settings**.
4. Submit the form. Depending on the campus configuration you may need to verify
   your email before signing in. If verification is required, open the link in
   the email; unverified users can request a new link from the sign-in or profile
   page.

Your email address and phone number are never shown on public pages.

## 2. Browsing and searching

Use **Browse** in the navigation to see everything currently available.

- **Search** matches words in listing titles and descriptions.
- **Category**, **type** (for sale / free), **condition** and **price range**
  narrow the results.
- **Sort** by newest, oldest or price.
- Results are paginated; the page number appears in the URL so you can share or
  bookmark a search.

Sold and removed listings disappear from browse results. If you follow an old
link, you will still see the listing with a **Sold** badge and contact disabled,
so you know it is no longer available.

## 3. Viewing a listing

A listing page shows the photos, price or **FREE** label, condition, category,
description, collection location and the seller's name and institution. Use the
photo thumbnails to view every image.

- **Save this item** adds it to your saved items. Saving is per account and
  duplicates are ignored.
- **Share** copies a link to the listing.
- **Chat with seller on WhatsApp** is available when the seller has enabled
  contact and the listing is available or reserved.

### How WhatsApp contact protects privacy

The seller's number is not included in the page. When you click the contact
button while signed in, the server verifies the listing and returns a WhatsApp
link with a short pre-filled message containing the item title and link. The
number becomes visible to you inside WhatsApp when you open the chat, and only
when you actually send a message does the seller see your number.

Contact is automatically disabled for sold or removed listings, suspended
sellers and sellers who have opted out. If you are not signed in, the site asks
you to sign in first.

## 4. Creating a listing

1. Choose **Sell an item** or **New listing**.
2. Pick **For sale** and enter a price greater than zero, or **Free giveaway**.
   A sale listing cannot have a zero price — use Free instead.
3. Add a clear title and an honest description. Mention model, size, age, defects
   and what is included.
4. Choose a category and condition, and add up to five photos (JPEG, PNG or WebP,
   up to 5 MB each).
5. Enter a collection location — a campus landmark is safer than a room number.
6. Publish. You can edit the listing or change its status at any time from your
   seller dashboard.

Listings are limited per day to keep the marketplace useful and prevent spam.
Photos are checked server-side; renaming a file to `.jpg` does not make it an
image.

## 5. Managing your listings

Open **My listings** from the account menu.

- **Available** — visible and contactable.
- **Reserved** — still visible, but signals that a deal is in progress.
- **Sold** — hidden from browse; the detail page remains reachable but contact is
  disabled.
- **Delete** — removes the listing from the marketplace and closes any open
  reports. The record is kept internally for moderation history.

Keep statuses accurate: mark an item reserved when you agree with a buyer and
sold once it is gone. Relist an item if a sale falls through.

## 6. Saved items and dashboard

The buyer dashboard shows your saved items and recent activity. Open **Saved
items** to revisit anything you bookmarked. Removing a saved item does not affect
the listing itself.

## 7. Profile and settings

From **Profile & settings** you can:

- change your display name, institution and avatar;
- set or update your WhatsApp number and contact preference;
- change your password (this signs out your other devices);
- resend an email verification link if your address is unverified.

Your public profile shows only your name, institution and avatar. To request
account deletion or a copy of your data, contact the address shown on the page.

## 8. Reporting a listing

If a listing looks misleading, inappropriate, fraudulent or prohibited:

1. Open the listing and choose **Report listing**.
2. Pick a reason. For **Other concern**, describe the problem in at least a short
   sentence.
3. Submit. You can have one open report per listing; you can report again after
   the previous report is resolved.

Reports are private. The seller is not told who reported them. Moderators review
reports and either dismiss them or remove the listing. Abuse of the report flow
can lead to account suspension.

## 9. Staying safe

- Meet in a public place on campus, ideally during the day.
- Inspect electronics before paying and test that they power on.
- Do not pay deposits to someone you have not met or verified.
- Keep conversations in WhatsApp so there is a record.
- Never share bank PINs, one-time codes or your account password.
- If a deal feels wrong, stop and report the listing.

The marketplace does not process payments and cannot recover money sent outside
the platform.

## 10. Administrator guide

Administrators sign in normally and open **Administration** from the account
menu. The console is not linked for regular students, and non-admins receive a
404 if they try the URL directly.

### Overview

The overview shows open reports, live listings, student accounts and recent audit
activity. Use it as a daily triage screen.

### Reports

1. Open **Reports** and filter by status. **Open** reports need attention.
2. Open a report to see the reason, description, reporter, listing and seller.
3. Add a short moderator note and choose:
   - **Dismiss report** — the listing stays live and the report is closed.
   - **Remove listing** — the listing is removed from the marketplace and all
     other open reports for it are closed.
4. The action is recorded in the audit log with your account and the note.

Remove listings that are illegal, unsafe, fraudulent or clearly prohibited.
Dismiss reports that are mistaken or malicious after checking the evidence.

### Listings

Search by title, seller name or email, filter by status, open a listing, view the
seller account or remove the listing. Removed listings remain visible to
administrators with a **Removed** badge so moderation history is preserved.

### Users

Search students by name or email and filter by account status. Open an account to
see its listings, reports, verification state and session count.

- **Suspend** — signs the user out immediately and prevents sign-in and
  publishing. Use for confirmed abuse or fraud.
- **Deactivate** — signs the user out, hides their listings and blocks sign-in.
  Use when an account should be retired.
- **Reactivate** — restores an active account.

Administrators cannot suspend or deactivate their own account or another
administrator from the console. Create and manage administrator accounts with the
`npm run create-admin` CLI so every elevation is deliberate and logged outside
the web UI.

### Account and data requests

Use the seller's listings and reports to understand context. For account deletion
or data export, follow your institution's data-protection process; the database
uses cascading deletes for sessions, favourites and tokens, and soft deletes for
listings to preserve report history.

## 11. Frequently asked questions

**Why can't I see the seller's number?**
Numbers are revealed through WhatsApp only, to reduce scraping and spam. Sign in
and use the contact button.

**Why is contact disabled?**
The item may be sold or reserved, the seller may have turned off WhatsApp
contact, their account may be suspended, or the listing may have been removed.

**Can I edit a listing after publishing?**
Yes. Open **My listings → Edit**. You can change the title, description, price,
category, photos and collection location.

**What happens when I delete a listing?**
It disappears from the marketplace and from your active list. The record is kept
internally so moderators can still review reports.

**Does the platform take a commission?**
No. Money changes hands directly between buyer and seller, outside the platform.
