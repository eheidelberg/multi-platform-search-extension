# Multi-Platform Search

A Chrome extension for recruiters and sourcers. Select a name, handle or email on any web page and search it on LinkedIn, GitHub, GitLab, Substack, Behance, your own ATS and more in one click.

Runs locally in your browser. No account, no server, no tracking.

<img src="./docs/floating-toolbar.png" alt="Floating toolbar next to a selected name" width="75%" />

## What it does

- **Floating toolbar.** Select a name on any page and the search options appear right next to it. One click on **★ Check all** opens a set of searches in one tab group, named after the person.
- **Right-click menu.** Right-click selected text and choose *Search "Jane Doe"* to pick a bundle or a single platform.
- **Popup.** Click the extension icon (or press Alt+Shift+X). The selected text, or the name of the LinkedIn profile you have open, is already filled in. Press Enter to run the default search.
- **Email detection.** Select an email address and the main button changes to **@ Verify email** (Hunter).
- **ATS check.** Search the name in your own Applicant Tracking System, to see right away if someone is already in your database. Set it up once in the settings, see below.
- **Keyboard shortcuts.** Alt+Shift+X opens the popup, Alt+Shift+R runs Check all on the selected text, Alt+Shift+F turns the floating toolbar on or off.

<img src="./docs/popup.png" alt="Popup with all platforms" width="320" />&nbsp;&nbsp;<img src="./docs/floating-toolbar-all.png" alt="Floating toolbar with all platforms" width="55%" />

## Supported platforms

| Group | Platforms |
|---|---|
| People | LinkedIn, LinkedIn Recruiter, X, Medium, Substack |
| Code & Data | GitHub, GitLab, Bitbucket\*, Kaggle\* |
| Design & Portfolio | Behance, Dribbble\*, ArtStation |
| ATS | ATS check (your own ATS) |
| Other | Google + Games, Email verifier (Hunter) |

\* Bitbucket, Kaggle and Dribbble have no public people search, so these buttons run a Google search on that site (for example `site:kaggle.com "Jane Doe"`).

Some platforms only show results when you are logged in, for example LinkedIn Recruiter and GitLab.

**Check all** opens LinkedIn, LinkedIn Recruiter, your ATS (once set up), GitHub, ArtStation and Google + Games. You can change this in the settings.

## Setting up the ATS check

Until you connect your ATS, clicking **ATS check** shows what to do instead of opening an empty search.

<img src="./docs/ats-dialog.png" alt="ATS setup dialog in the popup" width="320" />&nbsp;&nbsp;<img src="./docs/floating-toolbar-ats.png" alt="ATS notice in the floating toolbar" width="55%" />

1. Open your ATS and search for any candidate, for example *Jane Doe*.
2. Copy the full URL from the address bar.
3. Open the extension settings (⚙ in the popup, or **Set up ATS**), paste the URL and replace the name with `{q}`.
4. Click **Test with "Jane Doe"** to check it, then **Save**.

```
https://your-ats.example.com/candidates?search={q}
```

Without `{q}`, the search term is added to the end of the URL. This works with any ATS that puts the search term in the URL. You need to be logged in to your ATS in the same browser. The URL is stored in your own Chrome profile only.

<img src="./docs/settings.png" alt="Settings page" width="60%" />

## Installation

1. Download this repository: **Code → Download ZIP**, and unzip it.
2. Open `chrome://extensions/` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped folder.
5. Pin the extension to your toolbar. Reload pages that were already open, so the floating toolbar works there too.

## Adding a platform

All searches live in `platforms.js`. Adding a platform is one line:

```js
{ id: 'stackoverflow', name: 'Stack Overflow', group: 'Code & Data', icon: 'SO', url: 'https://stackoverflow.com/users?tab=Reputation&search={q}' },
```

`{q}` is replaced by the search term. Reload the extension on `chrome://extensions/` and the new platform shows up in the popup, the floating toolbar and the right-click menu. To add it to **Check all**, add its `id` to `DEFAULT_BUNDLES`, or edit the bundles in the settings under *Advanced*.

## Privacy

The extension has no backend. It only opens search pages in new tabs. Your ATS URL and settings are stored with `chrome.storage.sync` in your own Chrome profile. The floating toolbar runs on every page so it can show up when you select text, but it does not read or send anything until you click a button.

## Version history

### Version 2.0
- Complete rebuild: floating toolbar on text selection, right-click menu, tab groups, keyboard shortcuts and a settings page
- All searches in one list (`platforms.js`)
- Added Substack, GitLab, Bitbucket, Kaggle, Behance and Dribbble
- Added ATS check: connect your own ATS once, with a setup guide when it is not connected yet
- Email addresses are detected automatically and go to Hunter
- Removed Steam and MobyGames

### Version 1.4 (not released separately)
- Added LinkedIn Recruiter, X, Medium, Steam and an email verifier (Hunter)
- Google search with a gaming Boolean: `"name" (game OR games OR gaming)`
- Removed Behance (back in 2.0)

### Version 1.3
- Improved design and layout
- Fixed the Behance search

### Version 1.2
- Google search with adjustable Boolean search queries
- Updated search URLs, layout and icon

### Version 1.0
- First version: search selected text on several platforms from the popup, also on LinkedIn Recruiter, where bookmarklets do not always work

---

Powered by [Aanwerven](https://aanwerven.nl)
