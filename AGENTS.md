<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Game simulation lives in `src/game/` and must not import React or touch the DOM (except `render.ts`, `loop.ts`, `audio.ts`), so it can be stepped in tests.
- All tunable numbers go in `src/game/balance.ts`; levels are data in `src/game/levels.ts`. Why: easy tuning.
- Bosses are ordinary enemy types listed in `BOSS_TYPES` (`src/game/types.ts`); ask `isBoss(type)`, never compare with a type name. Why: boss rules (slow resist, name bar, announcement) must cover every boss.
- After changing coin income or wave data, rerun a bot simulation over all levels and keep the test "a player who never solves a problem loses every level" passing. Why: coins must come from the maths.
- Tests live in `src/test/`, never under `src/routes/`.
- Playback speed scales elapsed time in `loop.ts`, not the fixed simulation timestep; increase the frame step budget with speed so ×5 is not capped. Why: preserve combat and economy rules at every speed.
- Filter maths types through the same grade/setting helper for generation and type listings. Why: exclusions must apply to normal and bonus questions alike.
- Apply campaign HP growth when a wave starts, not to existing enemies; keep endless scaling separate. Why: no mid-combat health jumps or double scaling.
