# Gigi's Guestbook Security Specification

## 1. Data Invariants
1. **Direct Public Posting**: Every visitor-submitted document in `/guestbook_entries/{entryId}` MUST be created with `status == 'approved'` and `moderatedAt` absent so notes appear immediately in the diary without requiring owner pre-approval.
2. **Public Read Visibility**: Public `get` and `list` operations on `/guestbook_entries` allow `resource.data.status in ['approved', 'pending']` (preserving any earlier pending notes alongside newly posted approved notes) or `isAdmin()`. Any `rejected` entries remain hidden unless `isAdmin()` is true.
3. **Immutable Creation Payload & Server Timestamps**: `createdAt` MUST equal `request.time` on creation and MUST remain immutable forever. Client updates to existing notes are disabled (`allow update: if false;`) so no visitor can tamper with or deface another visitor's note.
4. **Strict Size & Format Bounds**: `authorName` (1..50 chars), `message` (3..500 chars), `doodleDataUrl` (`""` or valid PNG/WebP/JPEG base64 data URL `<= 85,000` chars), `sticker` (`none|heart|star|sparkle|flower|ribbon`), `entryId` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars), and strict `keys().hasAll(...) && keys().hasOnly(...)` to block shadow fields.
5. **Verified Owner Delete Only**: `delete` on `/guestbook_entries/{entryId}` is permitted ONLY when `isAdmin()` is true (`request.auth.token.email == 'k.geethareddy13@gmail.com' && request.auth.token.email_verified == true`, or an existing `/admins/$(request.auth.uid)` record for a signed-in verified user).

## 2. Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Invalid Status on Create**: `{ authorName: "Mallory", message: "Bad status", doodleDataUrl: "", sticker: "heart", status: "rejected", createdAt: serverTime }`
2. **Ghost/Shadow Field Injection**: `{ authorName: "Eve", message: "Shadow key test", doodleDataUrl: "", sticker: "none", status: "approved", createdAt: serverTime, isVerified: true }`
3. **Forged Client Timestamp**: `{ authorName: "Bob", message: "Backdated note", doodleDataUrl: "", sticker: "star", status: "approved", createdAt: "2020-01-01T00:00:00Z" }`
4. **Oversized Doodle Blob (> 85KB / DoW Attack)**: `{ authorName: "Spam", message: "Huge payload", doodleDataUrl: "data:image/png;base64," + "A".repeat(120000), sticker: "none", status: "approved", createdAt: serverTime }`
5. **Malicious Non-Image Data URL (XSS/HTML attempt)**: `{ authorName: "XSS", message: "Script doodle", doodleDataUrl: "data:text/html;base64,PHNjcmlwdD4=", sticker: "none", status: "approved", createdAt: serverTime }`
6. **Invalid Document ID Poisoning**: Document path `/guestbook_entries/invalid..id/with$chars` or 200-char ID.
7. **Unfiltered Public List Query Scraping Rejected Entries**: `getDocs(collection(db, 'guestbook_entries'))` or `where('status', '==', 'rejected')` as an unauthenticated visitor.
8. **Direct Public Get on Rejected Entry**: `getDoc(doc(db, 'guestbook_entries', rejectedEntryId))` as an unauthenticated visitor.
9. **Visitor Attempts Update**: Any user calls `updateDoc(doc(db, 'guestbook_entries', id), { message: 'Tampered' })`.
10. **Visitor Attempts Delete**: Non-admin user calls `deleteDoc(doc(db, 'guestbook_entries', id))`.
11. **Unverified Admin Email Spoof**: Signed-in user with `email: 'k.geethareddy13@gmail.com'` and `email_verified: false` tries to delete an entry.
12. **Admin Record Self-Grant**: Non-admin signed-in user tries `setDoc(doc(db, 'admins', myUid), { email: 'attacker@example.com', role: 'admin', createdAt: serverTime })`.
