import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { GameApp } from "@/components/game/GameApp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Math Tower Defence" },
      { name: "description", content: "Løs regnestykker, tjen mønter og byg tårne i et tower defence-spil." },
      { property: "og:title", content: "Math Tower Defence" },
      { property: "og:description", content: "Løs regnestykker, tjen mønter og byg tårne." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <ClientOnly fallback={<p className="p-8 text-center text-xl">Indlæser…</p>}>
      <GameApp />
    </ClientOnly>
  );
}
