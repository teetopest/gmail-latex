# Google OAuth setup (for sending through the Gmail API)

The composer signs in with Google and sends mail as you, using the `gmail.send` scope. You need to create a Google Cloud OAuth client once. Menu names in the Google Cloud Console change from time to time, so search for the item if a label has moved.

## 1. Create a project

1. Go to https://console.cloud.google.com and sign in with the Gmail account you'll send from.
2. Create a project named `gmail-latex`.

## 2. Enable the Gmail API

1. In the project, open **APIs & Services > Library**.
2. Search for **Gmail API** and click **Enable**.

## 3. Set up the OAuth consent screen

1. Open **APIs & Services > OAuth consent screen**.
2. User type: **External** (for a personal Gmail account). Choose **Internal** only if you use a Google Workspace organization.
3. Fill in the app name (`gmail-latex`) and your email for support and developer contact.
4. Add the scope `https://www.googleapis.com/auth/gmail.send`.
5. Under **Test users**, add the Gmail address you'll send from.

Notes:
- `gmail.send` is a sensitive scope. While the app is in **Testing**, only the test users can sign in. Google shows an "unverified app" warning, which is expected for personal use.
- In Testing mode, Google may ask you to sign in again after about 7 days.

## 4. Create the OAuth client ID

1. Open **APIs & Services > Credentials > Create credentials > OAuth client ID**.
2. Application type: **Web application**.
3. Under **Authorized JavaScript origins**, add every address the composer will be opened from, for example:
   - `http://localhost:8000` (when testing locally with a server; see below)
   - `https://teetopest.github.io` (if you publish it with GitHub Pages)
   Origins must not include a path. Do not add a trailing slash.
4. Leave **Authorized redirect URIs** empty. The sign-in flow used here does not need it.
5. Click **Create** and copy the **Client ID**. It looks like `123456789-abc.apps.googleusercontent.com`.

The Client ID is not a secret and can be stored in the page. Do not share or store the client secret; this flow does not use it.

## 5. Run the composer locally

Sign-in will not work if you open `index.html` directly from a file (`file://`), because Google only accepts http or https origins. Serve the folder instead:

```bash
cd gmail-latex/web
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser. That address must match the origin you added in step 4.

## 6. Send me the Client ID

Paste the Client ID in the chat (it's public, so it's safe to share). I'll add it to the composer and test sign-in once the origin is set up.
