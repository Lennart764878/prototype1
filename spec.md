# Interface Specification

## Purpose

Define the Firebase connection for the interface project. The team will decide and implement the interface design, features, and behavior.

## Firebase configuration

Use the existing Firebase web app configuration:

```js
const firebaseConfig = {
  apiKey: "AIzaSyAhXSvFhoH6ClWxcdddmyHopnH-BtKCbak",
  authDomain: "prototype-1-7d7bb.firebaseapp.com",
  projectId: "prototype-1-7d7bb",
  storageBucket: "prototype-1-7d7bb.firebasestorage.app",
  messagingSenderId: "803640499468",
  appId: "1:803640499468:web:c028a1c7b76812d0b97d29",
  measurementId: "G-2844YF994X"
};
```

Initialize Firebase and Cloud Firestore with the Firebase JavaScript SDK, currently version `13.4.0`:

```js
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
```

The web configuration is client-side configuration, not an authorization mechanism. Firestore Security Rules must control database access.

## To be defined by the team

- Interface layout, visual design, and responsive behavior
- User flows, features, and application functions
- Firestore collections, document schema, and data lifecycle
- Authentication approach and access rules
- Validation, error handling, and loading states

## Scope boundary

This specification defines Firebase project configuration and Firestore initialization only. It does not prescribe or implement UI components, database operations, or application behavior.

## Running the interface

When opening the interface via the batch file, the console does not stay open.

## Structure

                                  [ Frontpage 1.0 ]
                                         |
            -----------------------------------------------------------
            |                                                         |
    [ Contacts Menu 2.0 ]                                     [ Orderlist Menu 3.0 ]
            |                                                         |
      -------------                                             ------------------------------------
      |           |                                             |               |                  |
 [ Clients 2.1 ] [ Farmers 2.2 ]                  [ Outgoing 3.1 ] [ All Orders 3.2 ] [ Incoming 3.3. ]
     (List)           (List)                                    |               |
      |                 |                                       |               |
[ Edit Contact ] [ Edit Farmer ]                       [ MasterListHistory ] [ Order Overview ]
[ 2.12 ]         [ 2.22 ]                                   [ 3.12 ]           [ 3.21 ]
                                                             (List)            [ Client History ]
                                                                               [ 3.22 ]
                                                                               [ Cycle Overview ]
                                                                               [ 3.23 ]
## global structure

1.Components:
1.1.General Page Overview:
```
+-----+----------------------------------------------------------+
| / \ |  Page Name      ← |
| | | |                   |
+-----+-------------------+
|  O  |                                                          |
| / \ |                                                          |
+-----+                                                          |
| [o-]|                   Content                                |
| [o-]|                                                          |
| [o-]|                                                          |
                
```
1.2.Sidebar:
  - Three icon buttons, stacked from the top:

| # | Icon | Meaning | Target |
| --- | --- | --- | --- |
| 1 | House | Home | Home screen |
| 2 | Person silhouette | Contacts) | Contacts menu 2.0 |
| 3 | Grid of small boxes | Orderlists | Orderlist 3.0 |

- The sidebar is shown on every screen.
- The icon of the current page is highlighted in green.

1.3.Page title
- A box with the title "PageName" at the top of the content area. Next to the home button.
- It is a label only and not clickable.

1.4.Back button
- A small bold arrow in the top-right corner of the title box, pointing left.
- Clicking it goes back to the previous screen the user was on.
- On the Home screen there may be no previous screen. In that case the
  button is hidden.

1.5.Ring menu 
Content in general page visual:
```
+----+------------------------------------+
| ⌂  | HOME                               |
|----+                                    |
| 👤 |    .--------.      .--------.      |
|----|   /          \    /          \     |
| ▦  |  |    Page    |  |    Page    |    |
|    |  |   Name A   |  |   Name B   |    |
|    |   \          /    \          /     |
|    |    '--------'      '--------'      |
+----+------------------------------------+
```
A circle for each Page, with the page name in the middle. it should have a nice clear contrast, a thin black border so it stricks out nicely.

| Segment | Position | Label | Target |
| --- | --- | --- | --- |
| A | Top half | "Page Name A" | Target A |
| B | Bottom half | "Page Name B" | Target B |

- Labels is centered in the middle of the circle, unless there is text below(might be added) in this case the label is adjusted to be a little above the center.

2.Behaviour
- Clicking a sidebar icon or a ring segment navigates to its target page.
- Hovering over an icon, a segment or the back arrow highlights it in green, so it
  is clear that it can be clicked.
- Keyboard: Tab moves through the sidebar icons first, then Contacts, then
  Order Lists. Enter activates the focused item.

3.Visual Style
3.1.Global Visual Style

These rules apply to every screen of the system. A screen spec only adds
what is specific to that screen.

In general I want the website to look biophilic and aesthetic that is satisfying to work with. Also add visual elements if they increase the overall beauty of the system. It needs to be easily navigable, readable and have a good overview. Any rules that we make if you deam it to be inferior to other choices for the aesthetics you can make changes. Make sure the functionality of the system does not change for aesthetic reasons. 

3.2.Colours
All screens use only these colours.

| Name | Hex | Used for |
| --- | --- | --- |
| White | #ffffff | Page background, the 5 px gap around each sidebar icon, and the gaps between ring segments |
| Panel green | #2c694d | Title box, sidebar icon tiles, and clickable menu shapes (not hovered) |
| Soft gray | #bfc7c3 | All text, all icons, the back arrow, all lines and all outlines |
| Hover green | #25523e | Background of a clickable element while hovered or focused (sidebar tiles, back arrow, ring segments) |

3.3.Font
- The font is Ubuntu, used for all text on every screen.
- Ubuntu is not installed on most computers, so the page must load it
  (for example from Google Fonts). If it fails to load, fall back to the
  system sans-serif font.

3.4.Text
- All text is Soft gray.
- Sizes are in points (pt).
- The text is large because older people use the software.

| Text | Size | Weight |
| --- | --- | --- |
| Page title (the title box) | 35 pt (about 47 px) | Bold |
| All other text (menu labels, etc.) | 20 pt (about 27 px) | Regular |

- 20 pt is the smallest text size allowed anywhere in the system.

3.5.Sidebar
- The sidebar is 50 px wide.
- It is made of square sections of 50 px by 50 px, stacked from the top.
- Each section has a 5 px white gap on every side. Inside the gap is a
  40 px by 40 px Panel green tile with a Soft gray icon, centered in the
  tile.
- Sections are separated by 2 px Soft gray lines.
- The sidebar is separated from the content area by one 2 px Soft gray line.
- The whole 50 px section is clickable. When it is hovered or focused, the
  40 px tile turns Hover green. The white gap stays white.

3.6.Title box
- Panel green background, 2 px Soft gray outline.
- It shows the page title (35 pt, bold, Soft gray).
- Padding: 10 px above and below the text, 20 px left and right.
- The box grows to fit the text plus the padding. It is never smaller
  than one sidebar section (50 px high).
- It is a label and is not clickable, so it does not react to hover.

3.7.Back arrow
- A bold Soft gray arrow pointing left, in the bottom corner of the
  title box.
- The arrow and its clickable area are both 30 px by 30 px.
- It turns Hover green while hovered or focused.
- It is hidden on any screen that has nothing to go back to (see the
  Home screen). When hidden it is not rendered, and the layout does
  not move.

3.8.Lines and outlines
- All lines and outlines are 2 px thick and Soft gray.

3.9.Hover and focus
- Every clickable element turns Hover green while the mouse is over it.
  The colour is removed when the mouse leaves.
- An element focused with Tab looks the same as when hovered.
- Elements that are not clickable never change on hover.

3.10.Ring menu style
- Two circles (Contacts, Order Lists), each Panel green with a 2 px
  Soft gray outline.
- circles are not touching
- Labels are 20 pt regular Soft gray, and must fit inside the segments
  without being cut off.
- A segment turns Hover green when hovered or focused.

4.Out of scope
- Mobile layout
- Animations
- Anything inside the center of the ring


## Homepage 1.0

Purpose: 
The home screen is the landing page of the system. A sidebar navigates
the whole system, and a ring menu in the middle links to the two main
sections: Order Lists and Contacts.

Page connections:
- Contact leads to Contact menu 2.0
- Orderlist leads to Orderlist menu 3.0

Layout: 
- Landscape page (desktop).
- A narrow vertical sidebar is fixed on the left, full height, separated
  from the content by a line.
- The title box "HOME" is at the top of the content area, directly to the
  right of the first sidebar icon.
- The circle menus are centered in the content area and are vertical to oneanother.
- Dont show the number on the buttons, just the text. The number is a reference for the page it leads to.
```
+----+------------------------------------+
| ⌂  | HOME                               |
|----+                                    |
| 👤 |    .--------.      .--------.      |
|----|   /          \    /          \     |
| ▦  |  |  CONTACTS  |  |  ORDERLIST |    |
|    |  |    2.0     |  |    3.0     |    |
|    |   \          /    \          /     |
|    |    '--------'      '--------'      |
+----+------------------------------------+
```
Styling; Back arrow on Home:
- The back arrow is hidden on Home. It is not part of the Tab order.

### Contacts menu 2.0

 - Layout & Behavior: Follows the exact same UI components, and interaction behavior as the homescreen 1.0, with the following title and menu adjustments:
  - Page Title: Contacts
  - circle menu: Now has Buttons Clients and Farmers. Dont show the number on the buttons, just the text. The number is a reference for the page it leads to.
- The two circles have to be HORIZONTAL from each other. We do this to show that you are in a different menu then the home page. 

Page connections:
- Clients leads to Client list 2.1
- Farmers leads to farmer list 2.2

```
+----+------------------------------------+
| ⌂  | HOME                               |
|----+                                    |
| 👤 |    .--------.      .--------.      |
|----|   /          \    /          \     |
| ▦  |  |  Clients   |  |  Farmers   |    |
|    |  |    2.1     |  |    2.2     |    |
|    |   \          /    \          /     |
|    |    '--------'      '--------'      |
+----+------------------------------------+
```

#### Clients (list) 2.1

Page title: Contact list

Structure: 
Displays a repeating row layout for each client containing:
- Name (database should have 1 name, not name and fullname)
- Phone number (insert +45 in the text box as standard, but allow the user to edit it to any other country code)
- email
- History button
- edit button
- add button

Function:
We read all Contacts from the database and list them like explained above.

On the top right of the window we have 2 buttons:
Select all:
Copy all:
On the left of each entry, we have a box we can check which is 

In the middle of the top we have a "plus" icon which allowes us to create a new contact.

Page connections:
 when clicking edit contact, i want to go to 2.11 and edit the chosen contact.
 when clicking add contact, i also want to go to 2.11, but with every field empty that allows me to add a new contact to the database.
 When clicking the history button, it takes us to client history 3.22, where we get an overview of the orders from the selected client.


##### Edit contact 2.11

Here we have the page title: "Edit Contact"
Then have a menu in the middle that allowes me to update a client from the database.
I want to be able to change:
- name
- phone
- email

In case i got here by the "add" button, i want to be able to add every info myself and then add it to the database.

#### Farmers (list) 2.2

Farmer list is similar to the client list, with the exception that we have one more tab to the left that hold the company name.
We also have a edit button for each entry.

##### edit Farmer 2.21

Similar to client, but with the new features.


### Orderlist 3.0

 - Layout & Behavior: Follows the exact same layout, UI components, and interaction behavior as the homescreen 1.0, with the following title and menu adjustments:
  - Page Title: Orderlists
  - circle menu: Now has Buttons Outgoing, All orders and Incoming
  - Dont show the number on the buttons, just the text. The number is a reference for the page it leads to.

Page connections:
- Outgoing leads to Outgoing 3.1
- All orders leads to all order list 3.2
- Incoming leads to incoming 3.3

```
+----+----------------------------------------------------+
| ⌂  | HOME                                               |
|----+                                                    |
| 👤 |                      .------.                      |
|----|                     /        \                     |
| ▦  |                    |All Orders|                    |
|    |                    |   3.2    |                    |
|    |                     \        /                     |
|    |                      '------'                      |
|    |                                                    |
|    |              .------.        .------.              |
|    |             /        \      /        \             |
|    |            | Outgoing |    | Incoming |            |
|    |            |   3.1    |    |   3.3    |            |
|    |             \        /      \        /             |
|    |              '------'        '------'              |
+----+----------------------------------------------------+
```

#### Outgoing 3.1

Make sure this page does not have too much information coming at you at once and makes it nice to view. 

One cycles total outgoing list is sometimes referred to as a master list. A masterlist is a combined list from all farmers. Lets say a new cycle starts and then 3 farmers send a list to the system, then we can combine them into one masterlist.

Pressing the outgoing button in the orderlists menu opens this page (current cycle, meaning current month and year). Or edditing one specific master list or adding a new one in the MasterListHistory opens this page. The name of the page is: "Outgoing lis; (number of which master list it is) overview". 

Purpose: The masterlist overview shows an overview of two columns. One column allows you to select a farmer and upload all the products that they have for this month and the other column shows a viewer of the master list that is comprised of the different farmer lists. 

Overall page:
In the top left you will have the title of the page, back button and left column with naviagation like all the other pages in the system. To the right of the title the master list month(m), and year(y) are shown that this outgoing cycle represents. Next to this information a history button is present shown by a 0 in the layout but is a history symbol in the application. This button takes you to MasterListHistory 3.12.  
Below the title the two columns (to the left and right of each other, see contents reference) will be shown both columns having an outline around them and some padding (around 20px see what fits so it is a sleek design) to the elements around them. Take the following visual overview of the contents as reference. 
In the bottom right corner there is a done button that allows you to finish edditing this cycles master list and brings you to the cycle overview. If you press back on the cycle overview you go to the orderlist menu. 

```
+----+--------------------------+
| ⌂  | Outgoing          m y  0 |
|----+                          |
| 👤 |  |     |      |     |   |
|----|   |     |      |     |   |
| ▦  |  |     |  ->  |     |   |
|    |   |     |      |     |   |
|    |   |     |      |     |   |
+----+--------------------------+
```

Farmercolumn:
you have a new widget per farmer always needing a minimum of one. Inside the widget in the top left there is a drop down menu that first states 'select farmer' after clicking it shows all the farmer names that are located in contacts->farmers. When you click on a name in the drop-dwon menu the menu disapears and updates 'select farmer' to the selected farmers name. 
Then under that a list of entries is shown, comprised of product name, category, unit (p/kg, or per piece (pc)) and price (Danish kroner). The product name is a text box that can be typed in. The category is a drop down menu of categories that the user can add or remove themselves by having a delete trashcan emblem to the right of each option and having an empty choice at the bottom that if written in and pressed enter becomes a new entry to the categories. The unit is a similar drop down menu as the categories in functionality, it always has two options being per kg (p/kg) and per piece (p/pc) these can not be removed, after these two extra ones can be added and removed. The price is a text box that can be filled in by clicking it and typing in the amount. 
In the bottom of the column there is a + symbol with a sphere around it that is a button to make a new farmer list widget to add another farmer. 

From Farmer column to masterlist viewer:
In the middle between the farmer column and the masterlist viewer column there is a round button with an arrow to the right that has the text under it stating 'merge' This is a button that when clicked updates the masterlist viewer to show the newest version of the master list with all the entries of the farmerlists up to that point. 

Masterlist viewer:
this column has a table inside that has 4 columns. The first is the product category. the second is the product name. the third is the price (in danish kroner).the fourth is the farmer name that the product hails from.
Per category you have a thick black line to indicate the seperate categories. 
In the bottom right corner of the master list viewer there is a round button with a download symbol. When you click this button it automatically lets the user download the newest version of the masterlist in an interactive pdf file. 

Interactive PDF file of master orderlist:
When downloading the interactive pdf file of the master orderlist some changes happen compared to the viewer. A fifth column is added which will be a text box where the clients when receiving this list in the mail an fill it in can put in the amount that they want of one product. Another change will be that in the top of the file 3 new text boxes appear that look like this: 
Full Name: (insert full name)
Phone Number: (insert phone number)
E-mail adress: (insert E-mail adress)
This information will be in the top left of the pdf. In the top right the month and year data will be shown in text. There will NOT be a NUMBER of which cycle this pdf is a part of.  
Make sure that the clients can only fill in a number (1,2,3, etc.) to show how many things they want to order. 

##### MasterlistHistory 3.12
The title of the page will be cycle overview not masterlisthistory. 

purpose:
Overview of the cycles. A visual representation of each cycle (month in the year) from which you can navigate to eddit the outgoing list (the order list that goes to the clients 3.1) and the incoming list (the order list per farmer that is comprised of all the filled in order lists from the clients 3.3).

Layout and functionality:
There should be a list of entries that shows the month, year, outgoing, incoming of a cycle. The outgoing and the incoming are buttons that can be pressed to navigate that cycles Outgoing 3.1 or incoming 3.3. There is a + button next to the title that allows a new cycle to be made and directly refers to the making of a master list for that cycle so page outgoing 3.1 for a new cycle. 

#### All Orders 3.2
Purpose: to get an overview all the orders that have been made.

we want a list of all orders that have been made. In the first column we want the persons full name to be written, in the second column we want the date of the order.

one can filter the list by searching in the top right corner of the list, selecting a date or multiple dates, like a time frame, or a name, and only orders matching the search will be viewable, this should have an easy reset button next to the search button, this should be in a drop down menu. in the top of each column, where the information about what the column contains, you should be able to select what order the orders are put in, either by name or by date, where date should be default. this is done by clicking a little the top box in the column, and in the top right of the columns top box, a little arrow tip will indicate if the latest date is shown first or last, and the same for name, if the first letter is shown first or last. this feature should be visible by having a grey box around the column names.

a date here is displayed month and year and a full name might be cut down to first name, last name and then the middle name is just the first initial of the middle name(s).

Every order has a delete button at the end, this way a single order can always be deleted from the database regardless of which cycle it is a part. 


##### Order Overview 3.21

Purpose: Get a overview over one specific order from one preson.

Title: "order overview"

On the top we have information about:
- Month
- Year
- name

Then in the content area a list with 3 cols:
- Product name
- producer
- amount

Here do we list all the products what the specific person ordered in a specific order.

##### Client history 3.22
Purpose: to get an overview of a persons order history, focusing on a single person at a time.

we get to this page by either going into clients and pressing the history button, or by going into All orders and the searching up the name of the person whos history you want. this distinction is important, since the back button should put you back to where you came from before.

The general layout of the client history page will be with a bar on the top, where full name, phone number and email is written in a box each for themselves in this bar. 
underneath i want the list of all orders the person has made, called "orders from this client". In the first column the month of the order should be written, second column the year and the third is notes that you can write or has been written about this order.


##### Cycle Overview 3.23

Cycle overview is a page where we can see one cycle (month year) and then each name that has ordered.

By clicking an entry we access an order overview from that specific user.

#### Incoming 3.3
purpose: 
The Incoming page is the place where all the filled in interactive pdfs of the clients can be reuploaded into the system. This page shows an overview of all orders uploaded. a button to split the orders again to the different farmers. A second overview that shows the name of the farmer and a download button to download the split out pdf onto the users device.

Layout:
```
+----+--------------------------+
| ⌂  | Incoming         m y  0  |
|----+  ↑ upload files          |
| 👤 |   ______       ______   | 
|----|   |     |      |     |   |
| ▦  |  |     |  ->  |     |   |
|    |   |     |      |     |   |
|    |   |_____|      |_____|   |
+----+--------------------------+
```
Top left shows the page name being Incoming. Underneath it there is a upload button that allows the user to upload several interactive pdf files that were downloaded from their email after being filled in by the clients. Once uploaded only the name of the client is shown in the left column to show that their order has been sucessfully uploaded. There is also a total counter in the top right of the column to show how many files have been uploaded. Then there is a button in between the two columns in the middle of the screen with an arrow to the right. Underneath it says "create farmer specific lists". the right column shows a list of entries showing the farmer name and a download button. The Top the right of the title the master list month(m), and year(y) are shown that this cycles incoming represents. Next to this information a history button is present shown by a 0 in the layout but is a history symbol in the application. This button takes you to MasterListHistory 3.12.  

Functionality:
The upload button opens the file explorer of the user so they can select all interactive pdfs that were downloaded to their device. Show next to the name of the client if the email and the name matches to a contact already in the system if it does not then the user should be able to click on the mismatch and select the contact that fits. If there is no contact that fits there should be an add contact button that allows a new persons order to be added to the contact list. 
The split button referred to as the 'create farmer specific lists' button before takes all the interactive pdfs of the clients that have the same template as the master list and splits them based on the different farmers. This creates a new pdf that shows per farmer every client that has ordered from them. The right column shows a list of entries where the name of the farmer is shown with a download button next to it. When the user presses this it automatically opens the file explorer so they can save it to their device.

Farmer pdf:
A pdf file that shows the name of the farmer in the top and the cycle this farmer list is a part of. Then it shows per client name all the products they ordered from this farmer. leaving out any items that were not filled out by the client. This way when the user send the pdf to one farmer they have a clear overview in one go what they need to prepare per client. When the pdf is downloaded it automatically has in its name: 'FarmerName_Cyclemonth_CycleYear'. 








