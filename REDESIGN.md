# LeadGen Folio Globe

## Start the project

Extract the ZIP and open the leaddd folder, where package.json lives. Use Node 22.17 or another version supported by your Next.js and Prisma packages. Keep the working copy of your old project intact. If you already run LeadGen, copy your own environment file into the new folder. For a new setup, follow README.md for the database and service configuration.

Run these commands from that folder.

```powershell
npm ci
npx prisma generate
npm run dev
```

Open the local URL printed by Next.js. This change needs no additional packages or database migrations. If you are starting with a blank database, complete the normal project setup in README.md first.

## Globe and tour

Drag horizontally to change the highlighted city. Vertical swipes scroll the page. Tap a city label to prefill a dashboard search. The search waits for your confirmation. Keyboard users can focus the globe and use the arrow keys and Enter.

Press and hold the hero or the tour control for 280 ms. Hold Space or Enter on the tour control to do the same with a keyboard. Five scenes run for 2.7 seconds each. They show the sample Lahore clinics on an illustrated map. Release to return to the previous location. The tour does not request location access, run live searches, send messages or download files.

## Chat navigation

LeadGen AI appears in the main navbar and the mobile menu. It opens the existing chat panel directly on dashboard pages. Outside the dashboard, the link opens the dashboard with the chat panel expanded. Signed-out visitors first go through sign-in. The dashboard consumes the chat request once, so a later refresh does not reopen the panel.

## What to try

1. Hold the hero to open the walkthrough. Scroll to the city map. Tap the city names or swipe horizontally on open map space. Keyboard users can use the arrow keys, Home or End while a city button is focused.
2. Select a pin and review the shortlist. Each sample city has three illustrative listings. Only selected records that match the filters go into the sample CSV. The city illustration and sample phone numbers are for demonstration only.
3. Choose Search any city and type your own city and business type. Open this search in dashboard carries the current sample query directly. Both routes open editable fields. The handoff does not run a search. For guests, sign in in the same tab within 30 minutes. This route uses session storage. Signed-in visits can also load the query string directly.
4. Try the four LeadGen AI scenarios. The preview uses all three sample listings for the current city. Choose a recipient under Draft opener to change the wording. It only copies text when requested and never contacts a business.
5. In the app, AI search runs a real search after a valid query is parsed. City & business lets you edit both fields before pressing Find leads. Running a live search can use credits. Switch between the modes without clearing an unfinished form. Use Saved leads and combine the two quick filters with existing filters.

## Design and motion

The midnight blue hero uses Fastelar for display type and Inter Tight for the controls. Its globe uses a local land mask, WebGL 2 with a Canvas fallback, and an overlay for routes and city markers. The street illustration is a locally stored WebP. The mobile renderer limits pixel dimensions, reduces resolution after repeated slow frames and pauses when the page is hidden or the hero is offscreen. Reduced motion keeps the scenes still between steps. The discovery and AI sections retain their own globe effects.

## Drafting an opener

1. Open a saved lead in the dashboard or Favorites, then choose **Draft opener**. Pick WhatsApp, Call or Email, choose a tone and language, and describe your offer in a short phrase such as “a mobile booking page”. You can also leave it blank.
2. Choose **Write opener**. Edit the message before copying. **Try another** gives a different version. In the lead drawer, **Switch to previous version** restores your prior text, including edits. Closing the lead discards unsaved edits.
3. In LeadGen AI, show saved leads, then try “Draft a friendly WhatsApp opener for the second lead offering a booking page.” Follow with “Make it shorter in Roman Urdu.” If more than one business matches a name, reply with the result number or choose a specific card. The chat stores each generated version in history. Changes made in the text box stay local unless you use them to request a revision.
4. Drafting never sends a message or spends lead credits. The existing chat rate limits apply. Generating an AI draft can incur your usual Gemini API costs.
5. The dashboard shows **With phone**. It counts nonblank phone fields across the workspace or the loaded matches while filters are active. The shortcut row has **Has phone** and **No website**. Email details and the advanced email filter are preserved.

## Configuration and checks

The writer uses the existing server-side GEMINI_API_KEY and optional GEMINI_CHAT_MODEL. Restart the dev server after changing environment settings. Keep credentials out of client code. The server checks workspace ownership, uses the saved name, city, category and website presence, and includes the offer and relevant draft or revision text. It excludes the lead's stored phone, email and notes from the writer request. Avoid entering private information in the offer or revision.

The editor labels fallback templates if Gemini is offline or a response fails validation. Always review drafts for accuracy. 

## Favorites

Test add → remove → add quickly in grid view, then switch to the table and open the drawer. Check the saved state after refreshing. On the Favorites page, remove a lead, choose Undo and verify it returns. The server accepts explicit save and remove requests and still supports older clients. When a save fails the app returns to its last confirmed state.

## Verification

Run `node --test --test-concurrency=3 tests/*.test.cjs` and `npm run build` to repeat the automated checks. The production build passed and all 211 tests passed. Browser checks included a local test account, opening chat after sign-in, preserving an unsent draft, opening a globe search, dragging between cities, and completing the tour. The phone checks used simulated viewport sizes. Frame pacing on physical phones has not been measured.
