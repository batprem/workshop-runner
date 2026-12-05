---
name: notion-to-workshop
description: Create a workshop in the running Forward Deploy Learning app from a Notion page (or any written outline) by submitting the app's own forms over HTTP. Use when the user gives a Notion link or outline and asks to load, import or create it as a workshop.
---

# Notion page to workshop

Create the workshop through the running app. Do not write to MongoDB directly and do not edit app code: the user runs the dev server in another session.

## 1. Read the page

Fetch the Notion page with the Notion MCP `notion-fetch` tool (load it through ToolSearch if deferred). The page's `path` is usually the course name.

## 2. Map it to a workshop

| Workshop field | Source | Limit |
| --- | --- | --- |
| `title` | Notion page title | required |
| `description` | first heading or one-line summary | optional |
| `course` | course title, matched against the teacher's courses | optional |
| `steps[].title` | each numbered or actionable item | 120 chars |
| `steps[].hint` | link or hint that belongs to that step | 300 chars |

Skip sections whose body is only a placeholder such as "…". Tell the user which sections were left out.

Write the result to a JSON file in the scratchpad:

```json
{
  "title": "Workshop 1.1",
  "description": "Load raw data to database",
  "course": "FDE 101",
  "steps": [
    { "title": "Download dataset from the repo", "hint": "https://github.com/batprem/a-erp" },
    { "title": "Make it available on Supabase", "hint": "https://supabase.com/" }
  ]
}
```

## 3. Find the running server

```bash
lsof -iTCP -sTCP:LISTEN -P -n | grep node
lsof -a -p <pid> -d cwd -Fn   # keep the one whose cwd is this repo
```

If none is running, ask the user to start it. Do not start one yourself.

## 4. Create it

Run from the repo root so `.env` supplies `STAFF_PASSWORD`. Never print `.env`. If the teacher is not specified, ask the user first

```bash
set -a; . ./.env; set +a
node .claude/skills/notion-to-workshop/create-workshop.mjs <spec.json> --base http://localhost:3000 --teacher {TEACHER_NAME} --dry-run
node .claude/skills/notion-to-workshop/create-workshop.mjs <spec.json> --base http://localhost:3000 --teacher {TEACHER_NAME}
```

`--dry-run` signs in, resolves the course and prints the form fields without creating anything. The real run prints the workshop URL and join code.

The script signs in as the teacher through the login form, then posts the `/teacher/new` form, replaying the hidden `$ACTION_*` fields so the server actions `login` and `createWorkshop` run exactly as they do from the browser. Signing in with a teacher name that does not exist creates that teacher, so use the name of an existing one.

## 5. Report

Give the user the URL, join code, course, the steps created and the Notion sections that were skipped.
