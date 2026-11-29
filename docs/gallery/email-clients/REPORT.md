# Email-client QA

Email: 15,261 bytes of HTML (Gmail clips above 104,448): within budget.
Previews: 22, problems flagged by the client models: 0. These are simulations by Hyper Elements' measured client models, not sends to real inboxes.

| Preview | Width | Status | Problems | What the client removed or changed |
|---|---:|---|---:|---|
| outlook | 820px | ok | 0 | border-radius ×2 |
| outlook-com | 820px | ok | 0 | overflow-wrap (inline) ×1 |
| outlook-com.mac | 820px | ok | 0 | overflow-wrap (inline) ×1 |
| gmail | 820px | ok | 0 | selectors Gmail doesn't support ×1; overflow-wrap (inline) ×1 |
| gmail.mac | 820px | ok | 0 | selectors Gmail doesn't support ×1; overflow-wrap (inline) ×1 |
| gmail-app | 380px | ok | 0 | selectors Gmail doesn't support ×1; overflow-wrap (inline) ×1 |
| gmail-app.iphone | 345px | ok | 0 | selectors Gmail doesn't support ×1; overflow-wrap (inline) ×1 |
| gmail-app-other | 380px | ok | 0 | <style> (no <style> with this account) ×1; overflow-wrap (inline) ×1 |
| apple-mail | 820px | ok | 0 | word-break: break-word as overflow-wrap (Mail keeps words whole when sizing) ×1 |
| apple-mail.iphone | 393px | ok | 0 | word-break: break-word as overflow-wrap (Mail keeps words whole when sizing) ×1 |
| apple-mail.dark | 820px | ok | 0 | word-break: break-word as overflow-wrap (Mail keeps words whole when sizing) ×1 |
| apple-mail.iphone.dark | 393px | ok | 0 | word-break: break-word as overflow-wrap (Mail keeps words whole when sizing) ×1 |
| yahoo | 758px | ok | 0 | selectors Yahoo doesn't support ×1; word-break (inline) ×2; overflow-wrap (inline) ×1; box-sizing (inline) ×3; <body>'s style and attributes ×1 |
| yahoo.mac | 758px | ok (drawn without Helvetica Neue, not installed on the build machine) | 0 | selectors Yahoo doesn't support ×1; word-break (inline) ×2; overflow-wrap (inline) ×1; box-sizing (inline) ×3; <body>'s style and attributes ×1 |
| yahoo.dark | 758px | ok | 0 | selectors Yahoo doesn't support ×1; word-break (inline) ×2; overflow-wrap (inline) ×1; box-sizing (inline) ×3; <body>'s style and attributes ×1; colours darkened for dark mode ×1 |
| yahoo.mac.dark | 758px | ok (drawn without Helvetica Neue, not installed on the build machine) | 0 | selectors Yahoo doesn't support ×1; word-break (inline) ×2; overflow-wrap (inline) ×1; box-sizing (inline) ×3; <body>'s style and attributes ×1; colours darkened for dark mode ×1 |
| aol | 869px | ok | 0 | selectors AOL doesn't support ×1; word-break (inline) ×2; overflow-wrap (inline) ×1; box-sizing (inline) ×3; <body>'s style and attributes ×1 |
| aol.mac | 869px | ok | 0 | selectors AOL doesn't support ×1; word-break (inline) ×2; overflow-wrap (inline) ×1; box-sizing (inline) ×3; <body>'s style and attributes ×1 |
| aol.dark | 869px | ok | 0 | selectors AOL doesn't support ×1; word-break (inline) ×2; overflow-wrap (inline) ×1; box-sizing (inline) ×3; <body>'s style and attributes ×1 |
| aol.mac.dark | 869px | ok | 0 | selectors AOL doesn't support ×1; word-break (inline) ×2; overflow-wrap (inline) ×1; box-sizing (inline) ×3; <body>'s style and attributes ×1 |
| outlook-mac | 820px | ok | 0 | selectors Outlook doesn't support ×1; word-break: break-word as overflow-wrap (Mail keeps words whole when sizing) ×1 |
| outlook-mac.dark | 820px | ok | 0 | selectors Outlook doesn't support ×1; word-break: break-word as overflow-wrap (Mail keeps words whole when sizing) ×1; colours moved for dark mode ×1 |

