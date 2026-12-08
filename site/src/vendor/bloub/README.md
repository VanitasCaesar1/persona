# bloub engine (vendored)

The framework-free engine of [bloub](https://github.com/jeremy-prt/bloub) by Jérémy Perret, MIT
(see `LICENSE`), copied unchanged from `src/bot/` at commit
`b4bb3c1b5f93c7b87a2e8d620f667c4093d97749` (tests left out). `site/src/bloub.tsx` is a React port
of its Vue renderer, `src/components/BloubBot.vue`.

bloub recreates the x.ai bot avatar. The site shows it in the pitch as the blob assistants ship
today; Persona is not affiliated with x.ai or with bloub. Keep these files as upstream wrote them so
they can be refreshed by copying `src/bot/*.ts` again; Biome skips this folder.
