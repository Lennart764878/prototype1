# Interface – order system prototype

An app built from `spec.md`: contacts (clients and farmers), per-cycle outgoing lists (master lists) made from the farmers' product lists, a fillable PDF of the master order list, uploading the filled-in PDFs again and merging them into one PDF per farmer, and order history.

It has two parts:

- **Client** (`client/`): plain HTML, CSS and JavaScript (ES modules), no build step. It stores contacts, master lists and orders in Cloud Firestore through the Firebase JS SDK 13.4.0, directly from the browser.
- **Server** (`src/main/java/`): a Java server built with [Spark](https://web.archive.org/web/20230603211742/http://sparkjava.com/documentation) and Gradle (main class `OrderApp`, port 8080). It serves the client and provides the REST endpoints that read the uploaded order files and merge them into one file per farmer. PDFs are read and written with [Apache PDFBox](https://pdfbox.apache.org/).

Tested with Java 21, Gradle 9.0 and Spark 2.9.3.

```
build.gradle                       dependencies and the 'order' run task
src/main/java/OrderApp.java        the server: static files and REST routes
src/main/java/OrderPdfReader.java  reads one uploaded, filled-in order PDF
src/main/java/Merge.java           merges a cycle's orders into one list per farmer
src/main/java/FarmerPdf.java       writes a merged farmer list as a PDF
client/index.html                  the page, served at "/"
client/public/                     css/, js/ and seed.html, served as static files
Dockerfile                         builds and runs the server in a container
```

## Run it

**Windows:** double-click `start.bat`. It builds the server, starts it in the background (no window stays open) and opens http://localhost:8080. Run `stop.bat` to stop it.

**By hand** (any system), from the project folder:

```sh
gradle order
```

Then go to http://localhost:8080. The server must be started from the project folder, because it serves `client/` from there.

- **Demo mode:** http://localhost:8080/?demo runs the same app on sample data stored in this browser's localStorage, so you can test every screen without database access. To reset the demo data, run `localStorage.removeItem("interfaceDemoDb")` in the console.
- **Docker:** `docker build -t orderapp .` and `docker run -p 8080:8080 orderapp`.
- **Render:** deploy the Docker image as a Render Web Service. The server uses Render's `PORT` environment variable; open the service URL with `?demo` (for example, `https://your-service.onrender.com/?demo`) to use sample data without Firestore access. Demo data is stored in each visitor's browser.

After you change a client file, press Ctrl+Shift+R in the browser (the page itself is re-read on every request). After you change a Java file, stop the server and start it again.

## The REST API

The server keeps merge results in memory (the newest 50), so they are lost when it stops; pressing the merge arrow again recreates them. Errors are answered with a JSON body of the form `{"error": "<message>"}`.

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| GET | `/` | – | `client/index.html` |
| POST | `/api/orders/upload` | `multipart/form-data`: `files` (one or more PDFs) and `masterlist` (JSON, see below) | 200 `{"orders": [...], "problems": [...]}` |
| POST | `/api/merge` | JSON `{"month", "year", "orders"}` | 201 `{"id", "month", "year", "farmers": [...]}` |
| GET | `/api/merge/:id/:index` | – | 200 `application/pdf`, named `FarmerName_Month_Year.pdf` |

**POST /api/orders/upload** reads the master order list PDFs that clients filled in. `masterlist` is `{"id": "<masterlistId>", "versions": {"<version>": [product, ...]}}`, the cycle's master list id and the products of each PDF version that was downloaded (as stored in Firestore). For each file the server checks that it belongs to this master list, that a name is filled in, and that every amount is a whole number; empty and 0 amounts are left out. Usable files come back in `orders` as `{"fileName", "fullName", "phone", "email", "items": [{"productName", "category", "producer", "farmerId", "unit", "price", "amount"}]}`; the others come back in `problems` as `{"fileName", "error"}`, and the rest of the files are still read. Status 400 if the request is not multipart, `masterlist` is missing or there are no files; 413 if the files are too large (20 MB each, 100 MB in total).

**POST /api/merge** merges the orders of one cycle into one list per farmer. Each order is `{"clientName", "phone", "email", "items": [{"productName", "producer", "farmerId", "unit", "amount"}]}`, and `amount` must be a whole number of 1 or more. Farmers are told apart by `farmerId` (or by name when it is empty), and farmers and clients are sorted alphabetically. Each farmer in the answer is `{"index", "farmerName", "clients", "fileName", "url"}`. Status 400 if the body is not valid; nothing is stored then.

**GET /api/merge/:id/:index** returns one farmer's merged list as a PDF: the farmer and the cycle at the top, then per client the products they ordered and the amounts. Status 400 if `:id` or `:index` is not a number, 404 if it does not exist (for example after a server restart).

The client calls these from `client/public/js/api.js`, used by the Incoming page (`js/pages/incoming.js`). The master order list PDF itself is still made in the browser (`js/pdf.js`), because it is downloaded right after merging on Outgoing.

## Database access (read this first)

At the moment the Firebase project **rejects all reads and writes** (`permission-denied`). That is Firestore's default locked mode, and the app shows a message saying so. The spec leaves "Authentication approach and access rules" to the team, so nothing has been deployed.

`firestore.rules` contains **development-only** rules. They allow only the app's 5 collections, apply basic field checks, and stop working on 31 Jan 2027. To use them:

```sh
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules --project prototype-1-7d7bb
```

Replace them with rules based on authentication before any real customer data goes in. Once the database is open, http://localhost:8080/seed.html can write the demo clients, farmers, categories and orders to the real database.

## Screens

| Spec | Route | File |
| --- | --- | --- |
| 1.0 Home | `#/` | `js/pages/home.js` |
| 2.0 Contacts menu | `#/contacts` | `js/pages/contactsMenu.js` |
| 2.1 Clients list | `#/clients` | `js/pages/clientList.js` |
| 2.11 Edit / add contact | `#/clients/:id/edit`, `#/clients/new` | `js/pages/editClient.js` |
| 2.2 Farmers list | `#/farmers` | `js/pages/farmerList.js` |
| 2.21 Edit / add farmer | `#/farmers/:id/edit`, `#/farmers/new` | `js/pages/editFarmer.js` |
| 3.0 Orderlist menu | `#/orderlists` | `js/pages/orderlistMenu.js` |
| 3.1 Outgoing (current cycle) | `#/outgoing` → `#/masterlists/:id` | `js/pages/currentCycle.js`, `js/pages/masterlistOverview.js` |
| 3.12 MasterListHistory (titled "Cycle overview") | `#/history` | `js/pages/masterlists.js` |
| 3.3 Incoming (current cycle) | `#/incoming` → `#/masterlists/:id/incoming` | `js/pages/currentCycle.js`, `js/pages/incoming.js` |
| 3.2 All orders | `#/orders` | `js/pages/allOrders.js` |
| 3.21 Order overview | `#/orders/:id` | `js/pages/orderOverview.js` |
| 3.22 Client history | `#/clients/:id/history` | `js/pages/clientHistory.js` |
| 3.23 Cycle overview | `#/cycles/:year/:month` | `js/pages/cycleOverview.js` |

All client files are in `client/public/`. Other files:

- `js/app.js` holds the sidebar, title box, back arrow and router.
- `js/ui.js` holds the circle menu, dropdown, icons and formatting helpers.
- `js/pdf.js` builds the fillable master order list with pdf-lib.
- `js/api.js` calls the Java server's REST endpoints.
- `js/data.js` switches between `firestoreData.js` (real database) and `mockData.js` (demo mode).

## Firestore schema (our choice; the spec leaves it to the team)

```
clients     { name, phone, email, createdAt }
farmers     { company, name, phone, email, createdAt }
categories  { name }
units       { name }        (only extra units; p/kg and p/pc are built in)
masterlists { number, month (1-12), year,
              farmerLists: [{ farmerId, farmerName, products: [{ name, category, unit, price }] }],
              merged:      [{ category, name, unit, price, farmerId, farmerName }],
              mergedAt, mergeVersion,
              pdfVersions: { [version]: merged },
              createdAt, updatedAt }
orders      { clientId, clientName, phone, email, month (1-12), year, masterlistId, notes,
              items: [{ productName, category, producer, farmerId, unit, price, amount }], createdAt }
```

A person's name is stored once, as `name` (spec 2.1). Older documents that still have `fullName` are read correctly, and the old field is removed the next time the contact is saved.

A *cycle* is one month and year. Each cycle has one master list (its outgoing list), and the orders uploaded on Incoming belong to it. "Outgoing" and "Incoming" in the Orderlist menu open the current month's cycle. Outgoing creates the cycle if it does not exist yet. The + on MasterListHistory starts the next cycle.

### How Incoming reads the PDFs

Every downloaded master order list has a hidden, read-only field holding `<masterlistId>|<version>`. When the PDF is downloaded, the master list stores which products that version contained (`pdfVersions`). The client sends these versions with the uploaded files, and the server (`OrderPdfReader.java`) uses them to match each `amount_N` box to its product, even if the list was merged again afterwards. Files from another cycle, or PDFs not made by this system, are rejected with a message. Each usable file becomes an order in Firestore. Uploading a client's file again replaces their order for that cycle. Products the client left empty (or set to 0) are left out.

## Interpretations and deviations from the spec

- **Circle menus (1.5):** 1.5 asks for a thin black border for clear contrast, while 3.10 says Soft gray. The circles use a 2 px black border.
- **Farmer PDFs (3.3):** made by the Java server. In Chrome and Edge the download button opens the "Save as" window. Other browsers save to the normal download folder. The file is named `FarmerName_Month_Year.pdf`.
- **Look (3.1):** the page is shown at normal (100 %) size; on short or narrow screens such as 1366 × 768 laptops the menu circles get smaller so they fit. The style is biophilic: a soft sage background with faint leaf branches, rounded cards with gentle shadows, a leaf before each page title, and an icon plus a short description in each menu circle. Text uses a lighter tint of Soft gray (`#e6ece8`) so it stays readable on green at the smaller size. Functionality is unchanged.
- **Amounts in the PDF (3.1):** the amount boxes only accept whole numbers (1, 2, 3 …, no halves): only the digits 0-9 can be typed, and the value is checked when the client leaves the box (form scripts run by Adobe Reader, Chrome/Edge and most PDF readers). The server checks again on upload: a file with an amount that is not a whole number is refused with the product named.
- **Contact matching on Incoming (3.3):** an upload is linked to a contact only when both the name and the e-mail match; it then shows "✓ Contact". Otherwise it shows "⚠ No matching contact – choose": pick the right contact (similar names/e-mails are listed first), or press *Add contact* to save the client from the PDF as a new contact.
- **Text on white:** Soft gray text (`#bfc7c3`) can hardly be read on the white page. All text therefore sits on Panel green or Hover green surfaces, and white is used only for the background and gaps. No other colours are used, with two exceptions that the spec asks for explicitly: the black lines between categories in the master list viewer, and the black circle borders.
- **Current page in the sidebar:** all tiles are already green, so the current page's tile uses Hover green plus a thin gray inner outline.
- **Back arrow:** 1.4 says the top-right corner and 3.7 says the bottom corner. It is placed at the right end of the title box, aligned to the bottom. It returns to the screen you came from. If there is none, for example when you open a link directly, it goes to the parent page.
- **Copy all (2.1):** this is not defined in the spec. It copies the e-mail addresses of the selected contacts, or of everyone when none are selected, ready to paste into a mail with the PDF.
- **Per-row "add" button (2.1):** left out. The + at the top adds a contact. Delete is on the edit page and asks for a second press to confirm.
- **Outgoing (3.1), calm layout:** the farmer lists work like an accordion: only one farmer's products are open at a time, the others fold to one line ("Bakkely Frugt · 1 product"); click the arrow or the summary to open one. Each product takes two short lines (name + price, then category + unit), and in the master list the unit sits under the price, so nothing is squeezed or split mid-word.
- **Outgoing (3.1):** changes are saved automatically. The month and year are shown next to the title (no number), and you can change them there. **Done** (bottom right) saves and opens the cycle overview (3.12). Back on the cycle overview always goes to the Orderlist menu. The title is "Outgoing list overview". No list number is shown anywhere (title, header, cycle overview or PDF). The price in the viewer and the PDF includes the unit, e.g. "12,50 kr. p/kg". The farmer column, merge button and master list viewer stay side by side down to 1200 px wide. Below 1900 px each product uses the two-line layout described above so the 20 pt text fits. Only below 1200 px do the columns stack vertically.
- **Menus:** Home stacks its two circles vertically; Contacts shows them side by side, so you can see you're in a different menu. Orderlists keeps the triangle from its diagram.
- **Two "Cycle overview" pages:** 3.12 is now titled "Cycle overview" (the list of cycles), and 3.23 is also called Cycle overview (who ordered in one cycle). Both exist; 3.23 is reached from the *Cycle* button in All orders.
- **Phone (2.1):** new contacts start with "+45 " in the phone box. A box that holds only a country code is saved as empty.
- **All orders (3.2):** the search, time frame, Search and Reset sit in a "Filter" drop-down in the top right. Each row has *Open* (3.21), *History* (3.22), *Cycle* (3.23) and *Delete* buttons. Delete removes that one order from the database (press twice to confirm). When a name search matches exactly one client, a "Show order history" button appears. Filters are kept in the URL, so going back restores the search.
- **Text size:** no text is below 20 pt, and form inputs use 20 pt too.

## Not covered yet / questions for the team

- Authentication and production security rules.
- The spec's own TODO list: "list price?", "explain what a cycle is".
- Mobile layout and animations are out of scope, as the spec states.
