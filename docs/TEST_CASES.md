# Test cases

Manual cases for the running app. Start each group with **Reset sample data**. Automated tests for the format, comparison, merge and repository run with `npm test`.

| ID | Steps | Expected |
| --- | --- | --- |
| TC01 | Open the site root | The case study page opens with a button into the prototype |
| TC02 | Press "Open the prototype", then the "Case study" tab | Both pages switch without a reload |
| TC03 | Open the prototype | Six requests; status says you are working on the team's copy |
| TC04 | On the team's copy, select any request | Fields are read only |
| TC05 | Start a change, type "login test", press Enter | Status shows `change-login-test`, 0 saved versions, not shared |
| TC06 | Change the Log in URL | "unsaved" marker appears and a version description is suggested |
| TC07 | Clear the URL | "Save a version" is disabled and the reason is shown |
| TC08 | Edit, visit the case study, come back | The unsaved edit is still there |
| TC09 | Edit and save a version | Status shows 1 saved version |
| TC10 | Turn on "Show Git" | Commands and a log with your commit on your branch |
| TC11 | Press "Share for review" before saving anything | The button is disabled with a reason |
| TC12 | Save a version, press "Share for review" | Draft lists each changed field and only those |
| TC13 | Share (simulated) | Status says shared for review; nothing is sent |
| TC14 | After a saved change, press the teammate demo button | Status says Sam has newer changes; sharing is blocked |
| TC15 | Press "Get Sam's changes" | Yours and Sam's values side by side; no merge markers |
| TC16 | Leave a field unchosen | "Finish combining" stays disabled |
| TC17 | Choose "Yours" and finish | Plain confirmation; your value kept; Sam's extra header added |
| TC18 | Press "Not now" on the conflict screen | Nothing changes and you can return later |
| TC19 | Switch "Work on" to the team's copy and back | Each shows its own content |
| TC20 | Reset with work in progress, then cancel, then accept | Cancel keeps everything; accept restores the sample data |
| TC21 | Use only Tab, arrows, Space and Enter for TC05 to TC17 | Every control is reachable with a visible focus ring |
| TC22 | Watch the network panel during the whole flow | No requests after the page loads |

## Last run, 21 December 2026

* Live site, Chrome: TC01 to TC20 and TC22 passed, driven by a script that clicks and types in the page.
* TC21, partly run: with real key presses on a local production build, starting a change, saving, the teammate demo and choosing a value worked. Focus was placed by script for some steps, so a full Tab order pass by a person is still needed.
* Automated: 33 tests pass with `npm test`.
* Not run: Firefox, Safari and phone screens.
