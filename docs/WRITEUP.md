# Team changes without a terminal

A concept case study for a Git-native, local-first API client.

## 1. The problem and who it is for

API collections kept as plain files in Git give a team history, review and ownership. The cost falls on people who do not live in Git. In-app Git UIs already exist. This concept asks a narrower question: what if that flow spoke plain words and compared requests field by field?

* **Meera, QA engineer.** Login now needs a client header. She wants the fix up for review this morning.
* **Daniel, PM.** A new query parameter shipped. He wants to update the example and see exactly what he is sharing.
* **Sofia, new developer.** She and a teammate both changed "Create pet". She wants to know nothing was lost.

This is a hypothesis. I have not interviewed users.

## 2. Three decisions and their trade-offs

**Plain words by default, Git on request.** "Start a change" and "Save a version" replace branch and commit, and "Show Git" reveals both. The cost: two vocabularies to maintain, and people may still need Git words to talk to developers.

**Conflicts per request field.** People choose a URL or a header, never merge markers. The cost: the app must understand the file format, the whole body is one choice, and files it cannot parse need a fallback.

**One path, no staging.** "Save a version" takes every edit, and every change starts from the team's copy. The cost: no partial commits and no stacked branches. Developers keep their terminal for those.

## 3. What I would build, in order

1. Field-level comparison of a change against the team's copy. It is useful alone and risks nothing.
2. Start a change and save a version on real repositories.
3. Share for review on GitHub, then GitLab and Bitbucket.
4. Field-level conflict resolution, including deleted and renamed requests, with a raw file fallback.

I would **not** build rebase or stash screens, a hosted sync service, an in-app code review tool, or anything that pushes without a clear click.

## 4. Success metrics

* Share of non-developer users who get from change to review without a terminal.
* Median time from opening a collection to the first pull request.
* Share of conflict resolutions started and then abandoned.
* **Guardrail:** nothing leaves the machine without an explicit action.

Measurement would be opt-in. This prototype collects nothing.

## 5. Provider integration notes

These are assumptions to verify against current documentation.

| Provider | Sign-in | To open a review |
| --- | --- | --- |
| GitHub | OAuth device flow, GitHub App or fine-grained token with pull request write | `POST /repos/{owner}/{repo}/pulls` |
| GitLab | OAuth with PKCE or a token with `api` scope | `POST /projects/{id}/merge_requests` |
| Bitbucket Cloud | OAuth 2.0 or an API token with pull request write | `POST /repositories/{workspace}/{repo}/pullrequests` |

Each also needs a push over HTTPS or SSH, a secure place for tokens (the operating system keychain) and custom host addresses. Bitbucket Data Center has a different API from Cloud.

## 6. Open questions, as a draft GitHub Discussion

> **Title:** Should Git in an API client have a plain-language mode?
>
> I am exploring a flow for teammates who never open a terminal. I would like to hear from teams where QA engineers or PMs work on a shared API collection.
>
> 1. Where do non-developers get stuck today?
> 2. Do "change" and "version" help, or hide things you need to know?
> 3. Is field by field enough for conflicts, or do you need line-level merge inside bodies?
> 4. Should a change always start from the main branch?
> 5. Which provider matters most to your team?

## 7. How I built it, and its limits

I built this with Claude Code, PRD first, one milestone at a time, with tests on the file format and the merge.

The limits: requests are never sent. Sharing is simulated. The teammate, "Sam", is a script. The file format is my own and much smaller than a real one. Deleted or renamed requests are not handled. It has not been tested with users or large collections.
