# Notes for Claude

This is a family arcade of web games, made by kids (Gracie, Isabel and Ellie) with Claude.
Read README.md for how the folders and the multiplayer kit work.

## Rules from Dad (Kevin)

- **Every game belongs to one person.** Each entry in `games.js` has an `owner`
  (`gracie`, `isabel` or `ellie`, from `PEOPLE`). The home page shows each person's games
  behind their button.
- **When someone asks for a new game, ask which person it's for before building it**
  (Gracie, Isabel or Ellie), then set `owner` to match. Don't guess from who seems to be typing.
- Keep the safety choices in README.md: private room codes, nicknames only, no chat.
  Never put a Supabase secret / service_role key (or any other secret) in the code.
