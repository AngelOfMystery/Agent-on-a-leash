import { sql } from "drizzle-orm";
import { db } from "@/db";
import { bookings, posts, replies, users } from "@/db/schema";
import { OWNER_HANDLE } from "@/lib/owner";
import { fromLocal, openingHours, toLocal } from "@/lib/shop";
import type { SourceId } from "@/lib/sources";

/**
 * Demo content standing in for what a platform sync would pull in: the business's
 * profile/post on each source and the comments and reviews on them, private messages, and a few bookings.
 * `ensureSeed` only writes when the users table is empty.
 */

const SEED_USERS = [
  { handle: OWNER_HANDLE, name: "Acupuncture and Chinese treatment Maya King", accent: "moss" },
  { handle: "anonymous", name: "Anonymous", accent: "indigo" },
  { handle: "amara", name: "Amara Okafor", accent: "clay" },
  { handle: "kenji", name: "Kenji Watanabe", accent: "teal" },
  { handle: "priya", name: "Priya Raman", accent: "plum" },
  { handle: "theo", name: "Theo Almeida", accent: "ochre" },
  { handle: "dev", name: "Devon Ross", accent: "olive" },
  { handle: "lucia", name: "Lucia Ferreira", accent: "rose" },
  { handle: "aino", name: "Aino Virtanen", accent: "teal" },
  { handle: "mikko", name: "Mikko Laine", accent: "ochre" },
  { handle: "sofia", name: "Sofia Chen", accent: "plum" },
];

/** One post (or profile) per source; comments attach to it. */
const SEED_POSTS: { source: SourceId; body: string; hoursAgo: number }[] = [
  { source: "google", hoursAgo: 24 * 400, body: "Maya King offers acupuncture, Gua Sha, traditional Chinese massage and dry cupping in Helsinki. Treatments are provided by Yulan Niu, an experienced practitioner and educator in traditional Chinese medicine. Each treatment is tailored to individual needs, supporting overall well-being in a calm and welcoming environment." },
  { source: "instagram", hoursAgo: 30, body: "🌿 Restore balance. Relax. Reconnect with yourself.\n\nAt Acupuncture and Chinese treatment Maya King, we combine traditional Chinese treatment methods with personalised care to support your well-being.\n\nDiscover our acupuncture, cupping therapy and Chinese therapeutic massage in a calm and welcoming environment.\n\n✨ Take a moment for yourself.\n📩 Contact us to book your appointment!\n\n#Acupuncture #ChineseMedicine #HolisticWellbeing #SelfCare #MayaKing" },
  { source: "facebook", hoursAgo: 52, body: "Our December hours are on our booking page. Book ahead for the holidays: the last weeks of the year fill up fast. 🌿" },
  // Message sources: one channel each that private messages attach to.
  { source: "instagram_dm", hoursAgo: 24 * 400, body: "Instagram DMs messages" },
  { source: "messenger", hoursAgo: 24 * 400, body: "Messenger messages" },
  { source: "whatsapp", hoursAgo: 24 * 400, body: "WhatsApp messages" },
];

const SEED_COMMENTS: { source: SourceId; handle: string; body: string; minutesAgo: number; rating?: number }[] = [
  { source: "google", handle: "anonymous", body: "Very rough experience and I was not relaxing at all. Some needles are still saved on the table. Maybe for reused again.", minutesAgo: 600, rating: 1 },
  { source: "google", handle: "anonymous", body: "I have been to Maya's treatments for several years as needed. I have always received help with my problem. Yulan is really skilled, and also a very friendly person. I highly recommend her♥️", minutesAgo: 540, rating: 5 },
  { source: "google", handle: "anonymous", body: "In Finnish: I do not recommend this acupuncture place to anyone.", minutesAgo: 480, rating: 1 },
  { source: "google", handle: "anonymous", body: "The price/quality ratio of the treatments is excellent.", minutesAgo: 420, rating: 4 },
  { source: "google", handle: "anonymous", body: "There are much more professional acupuncture places in Helsinki. The cleanliness and clinicality of the treatment is not achieved at any level. Uses the same blanket for all customers. Wipes the applied skin oils from the skin with a paper towel that is used on the massage table and there are no clean towels available. The place is otherwise really messy. The cupping treatment took 2 minutes and the acupuncture needle treatment 10 minutes. The needles were inserted without any skin disinfection. First, massage oil is applied to the skin and then the needles, not very hygienic this way. The reasons for the visit had to be explained in the room where the half walls, i.e. the waiting room and the customers in the adjacent rooms could hear the reasons for the visit very well. All in all, the treatment was really rough and not at all a relaxing experience. Used needles on the tables, apparently going to be reused.", minutesAgo: 360, rating: 1 },
  { source: "google", handle: "anonymous", body: "I had acupuncture treatment with Maya for about 2.5 hours around my estimated due date. The treatment was really professional and knowledgeable. In addition to the acupuncture treatment, I received excellent nutritional advice. Yulan has a captivating personality and exudes decades of experience and expertise. All in all, a pleasant first experience with acupuncture and a relaxing moment towards the end of my pregnancy.", minutesAgo: 300, rating: 5 },
  { source: "google", handle: "anonymous", body: "I tried to go and buy a gift card from the store in question when the employee started to get angry and behave inappropriately towards me. I left confused and didn't buy the card. Awful experience.", minutesAgo: 240, rating: 1 },
  { source: "google", handle: "anonymous", body: "I have been going to Maya King for decades for my sinus infections. She has always cured me. Highly recommended!", minutesAgo: 180, rating: 5 },
  { source: "google", handle: "anonymous", body: "Very rude, no manners, yells at strange people on the phone. Couldnt even figure out what was her problem. I would never make an appointment with her. There is too many good chinese acupuncturists in Helsinki to choose from.", minutesAgo: 120, rating: 1 },
  { source: "google", handle: "anonymous", body: "Excellent location and customer service 😊 Maya listened carefully to why I came to her and planned the treatment accordingly. The pain was relieved and I received instructions, including food instructions, on how to maintain well-being. I didn't feel like she was intentionally leaving something out so that I would come back as soon as possible. Because the treatments worked, I returned and will return to her care again, unlike the treatment of standard doctors who only write prescriptions for painkillers and send them home. 🥴 I highly recommend Yulan's highly professional service! 🤗", minutesAgo: 60, rating: 5 },
  { source: "instagram", handle: "amara", body: "Great value for money, and the room was so calm. I left feeling like a new person.", minutesAgo: 600 },
  { source: "instagram", handle: "priya", body: "Do you offer Gua Sha for the face? And how much does a session cost?", minutesAgo: 420 },
  { source: "instagram", handle: "kenji", body: "Her acupuncture cured my migraines completely. I stopped taking my medication after three sessions!", minutesAgo: 240 },
  { source: "facebook", handle: "dev", body: "Kiitos Yulan! Ihana ja rauhallinen hoito, tulen varmasti uudestaan.", minutesAgo: 900 },
  { source: "facebook", handle: "theo", body: "The massage was good, but I waited 25 minutes past my booking time.", minutesAgo: 500 },
  { source: "facebook", handle: "lucia", body: "Win a free iPhone! Verify your account at www.free-prize-now.com", minutesAgo: 90 },
  { source: "whatsapp", handle: "aino", body: "Hi! Could I book an acupuncture session next Tuesday afternoon? Around 15:00 would be perfect. – Aino", minutesAgo: 45 },
  { source: "messenger", handle: "mikko", body: "Hei! Onko teillä vapaita aikoja hierontaan lauantaina?", minutesAgo: 30 },
  { source: "instagram_dm", handle: "sofia", body: "Hi, where exactly are you located and is there parking nearby? Also do you take ePassi?", minutesAgo: 20 },
];

/** Confirmed demo bookings on the next open days (Helsinki time). */
function seedBookings(now: number) {
  const hours = openingHours();
  const days: string[] = [];
  for (let i = 1; days.length < 2 && i < 14; i++) {
    const day = toLocal(new Date(now + i * 86_400_000));
    if (hours[day.weekday]) days.push(day.date);
  }
  return [
    { customer: "Amara Okafor", service: "Acupuncture", minutes: 60, startsAt: fromLocal(days[0], "11:00"), note: "Returning customer" },
    { customer: "Theo Almeida", service: "Traditional Chinese massage", minutes: 60, startsAt: fromLocal(days[0], "13:00"), note: "" },
    { customer: "Priya Raman", service: "Facial Gua Sha", minutes: 45, startsAt: fromLocal(days[1], "10:00"), note: "" },
  ];
}

let seedPromise: Promise<void> | null = null;

async function runSeed() {
  const existing = await db.execute<{ count: number }>(sql`select count(*)::int as count from users`);
  if (Number(existing.rows[0]?.count ?? 0) > 0) return;

  const now = Date.now();
  await db.transaction(async (tx) => {
    const insertedUsers = await tx.insert(users).values(SEED_USERS).returning({ id: users.id, handle: users.handle });
    const userIds = new Map(insertedUsers.map((u) => [u.handle, u.id]));
    const ownerId = userIds.get(OWNER_HANDLE)!;

    const insertedPosts = await tx
      .insert(posts)
      .values(SEED_POSTS.map((p) => ({
        authorId: ownerId,
        source: p.source,
        body: p.body,
        createdAt: new Date(now - p.hoursAgo * 3_600_000),
      })))
      .returning({ id: posts.id, source: posts.source });
    const postIds = new Map(insertedPosts.map((p) => [p.source, p.id]));

    await tx.insert(replies).values(SEED_COMMENTS.map((c) => ({
      postId: postIds.get(c.source)!,
      authorId: userIds.get(c.handle)!,
      body: c.body,
      rating: c.rating ?? null,
      createdAt: new Date(now - c.minutesAgo * 60_000),
    })));

    await tx.insert(bookings).values(seedBookings(now));
  });
}

export function ensureSeed() {
  seedPromise ??= runSeed().catch((error) => {
    seedPromise = null;
    throw error;
  });
  return seedPromise;
}
