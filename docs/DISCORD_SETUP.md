# Connect Discord setup

Gives people registered for Zura Hack: Beta Edition the Builder role in the Discord server.
The button stays hidden until every variable in step 5 is set.

## 1. Create the database table

Supabase dashboard > SQL Editor > New query. Paste all of `supabase/migrations/018_discord_links.sql` and run it.

## 2. Create the Discord app

1. Open https://discord.com/developers/applications and choose **New Application**. Name it `Zura Hack`.
2. Open **OAuth2**. Copy the **Client ID**. Choose **Reset Secret** and copy the **Client Secret**.
3. Under **Redirects**, add this exact address and save:
   `https://www.zura.com.ng/api/discord/callback`

## 3. Create the bot

1. Open **Bot**. Choose **Reset Token** and copy the token. Discord shows it once.
2. Leave **Requires OAuth2 Code Grant** off. No privileged intents are needed.

## 4. Invite the bot and place its role

1. Open this address with your Client ID in place of `CLIENT_ID`. It asks only for Manage Roles and Create Instant Invite.
   `https://discord.com/oauth2/authorize?client_id=CLIENT_ID&scope=bot&permissions=268435457&guild_id=1581751342278647858`
2. In Discord, open **Server Settings > Roles**. Drag the bot's role (`Zura Hack`) above **Builder** and save.

## 5. Add the environment variables

Netlify > Project configuration > Environment variables. Scope must include Builds and Functions.

| Variable | Value | Secret |
| --- | --- | --- |
| `DISCORD_CLIENT_ID` | Client ID from step 2 | No |
| `DISCORD_CLIENT_SECRET` | Client Secret from step 2 | Yes |
| `DISCORD_BOT_TOKEN` | Bot token from step 3 | Yes |
| `DISCORD_GUILD_ID` | `1581751342278647858` | No |
| `DISCORD_BUILDER_ROLE_ID` | `1582161123774300211` | No |
| `DISCORD_REDIRECT_URI` | `https://www.zura.com.ng/api/discord/callback` | No |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Project Settings > API Keys > secret key | Yes |

`SUPABASE_SERVICE_ROLE_KEY` lets the server save a Discord account only after Discord has confirmed it.
It bypasses all database rules, so never put it in frontend code or give it a `NEXT_PUBLIC_` name.

Mark only the "Yes" rows as secret. Netlify stops the build if a value marked secret also appears in the repository.

Then go to **Deploys > Trigger deploy > Deploy project**.

## 6. Test

Open the Beta Edition page while signed in and registered, and choose **Connect Discord**. Check that:

- you land on "You're in. Check the Zura Hack Discord"
- you have the Builder role in Discord
- your Discord name shows in the console under Participants

If it says the bot is missing a permission, the bot's role is below Builder (step 4) or the bot token is wrong.
Details are in Netlify under **Logs > Functions**.

## 7. Make Discord required and email everyone

Only after step 6 works. In the Supabase SQL Editor, run all of `supabase/migrations/019_discord_required.sql`. It:

- requires everyone on a team to connect Discord before the team can submit (teams that already submitted can still edit)
- adds that rule to the Beta Edition rules and a Connect Discord step to the welcome email
- emails every registrant who hasn't connected yet. The result shows how many were queued.

The emails go out through the normal outbox. If the daily Resend limit is reached, the rest wait and send the next day.
