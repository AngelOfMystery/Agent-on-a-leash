/** How customers feel and what they talk about, as the agent classifies each item. Analytics only: never drives an action. */
export const SENTIMENTS = ["positive", "mixed", "neutral", "negative"] as const;
export const TOPICS = ["treatment", "hygiene", "staff", "price", "booking", "location", "other", "spam"] as const;

export type Sentiment = (typeof SENTIMENTS)[number];
export type Topic = (typeof TOPICS)[number];

export const TOPIC_LABEL: Record<Topic, string> = {
  treatment: "Treatment & results",
  hygiene: "Hygiene & cleanliness",
  staff: "Staff & service",
  price: "Price & value",
  booking: "Booking & times",
  location: "Location & practical",
  other: "Other",
  spam: "Spam",
};

export const isSentiment = (v: unknown): v is Sentiment => SENTIMENTS.includes(v as Sentiment);
export const isTopic = (v: unknown): v is Topic => TOPICS.includes(v as Topic);
