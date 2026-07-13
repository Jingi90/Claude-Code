import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.channel.count();
  if (existing > 0) {
    console.log("Seed übersprungen: Es existieren bereits Kanäle.");
    return;
  }

  const channel = await prisma.channel.create({
    data: {
      name: "Pokémon Pulls DE",
      platform: "YOUTUBE",
      niche: "Pokémon TCG",
      promptStyle:
        "Locker und enthusiastisch, auf Deutsch, Du-Form. Kurze Sätze, kein leeres Clickbait.",
      postingTimes: ["10:00", "16:00", "19:00"],
      maxUploadsPerDay: 3,
      videosPerDay: 1,
    },
  });

  await prisma.releaseEvent.createMany({
    data: [
      {
        name: "Beispiel: Nächstes Pokémon-Set",
        game: "Pokémon TCG",
        type: "set_release",
        date: new Date(Date.now() + 14 * 24 * 3600 * 1000),
        source: "manual",
      },
    ],
    skipDuplicates: true,
  });

  await prisma.idea.create({
    data: {
      title: "5 Anfängerfehler beim Pokémon-Karten-Sammeln, die dich Geld kosten",
      angle: "Anfängerfehler-Format, Evergreen-Test für die Pipeline",
      source: "MANUAL",
      score: 8,
      pinned: true,
    },
  });

  console.log(`Seed fertig. Demo-Kanal: ${channel.name} (${channel.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
