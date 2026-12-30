# Release checklist for an API

| Check | How | Result |
| --- | --- | --- |
| The main journey works | Folder "Delivery journey" | |
| Wrong input is a 4xx, never a 500 | Data file, "Bug checks" | |
| Limits: just below, exactly on, just above | Data file | |
| No token, wrong token, wrong role, wrong owner | Folder "Access checks" | |
| No personal data where it does not belong | Response bodies and schema | |
| Lists: pages, filters, empty list | "Bug checks", exploration | |
| The contract is true | Contract collection | |
| Fast enough under normal load | Performance run | |
| Known problems are written down | Release note | |

**Decision:** go / no go
**Reason in one sentence:**
