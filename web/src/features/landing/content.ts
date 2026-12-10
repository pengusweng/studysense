import type { CheckInAnswer, LogRow, Outcome, Reading } from "./types";
export { PROFILES } from "@/lib/profiles";

/** Illustrative values from synthetic example 901 in the demo fixture. */
export const DEMO_DAY = {
  source: "Synthetic example",
  date: "Tue 24 Nov 2026",
  dateTime: "2026-11-24",
  rows: [
    { label: "Sleep score", value: "82 / 100" },
    { label: "Deep sleep", value: "75 min" },
    { label: "Steps", value: "8,500" },
    { label: "Heart-rate variability (RMSSD)", value: "48.0 ms" },
  ] satisfies LogRow[],
};

export const READINGS: { id: Reading; label: string }[] = [
  { id: "stress", label: "stress?" },
  { id: "focus", label: "deep focus?" },
  { id: "walk", label: "a walk across campus?" },
];

export const CHECK_IN_OPTIONS: { id: CheckInAnswer; label: string }[] = [
  { id: "focused", label: "Focused. Leave me be." },
  { id: "swamped", label: "Swamped. A hand would help." },
  { id: "skip", label: "Skip this" },
];

export const IDLE_OUTCOME: Outcome = {
  hand: "",
  response: "Answer, skip, or ignore it. Every one of those is a valid outcome.",
  ruledOut: [],
};

export const OUTCOMES: Record<CheckInAnswer, Outcome> = {
  focused: {
    hand: "focused, actually",
    response: "StudySense stays quiet for the rest of the session. Nothing pops up.",
    ruledOut: ["stress", "walk"],
  },
  swamped: {
    hand: "yes, swamped",
    response: "Want to break the next task into smaller steps, or take a short break first?",
    note: "You can accept, dismiss, or correct the suggestion.",
    ruledOut: ["focus", "walk"],
  },
  skip: {
    hand: "",
    response: "Skipped. No warning, no penalty. The session carries on.",
    ruledOut: [],
  },
};

export const LOOP_STEPS: { title: string; body: string }[] = [
  { title: "Replay a day", body: "One recorded SSAQS day stands in for the watch." },
  { title: "Estimate, tentatively", body: "A model suggests one of four daily profiles." },
  { title: "Ask, if it helps", body: "At a natural pause, one optional question." },
  { title: "Respond, or don’t", body: "Rules choose a response, or none." },
  { title: "Let the student have the last word", body: "Accept, dismiss, or correct it." },
];

export const DATA_FACTS: LogRow[] = [
  { label: "Dataset", value: "SSAQS" },
  { label: "Participants", value: "35 university students" },
  { label: "Period", value: "Feb – Jul 2025" },
  { label: "Wearable", value: "Fitbit Inspire 3" },
  { label: "Signals", value: "steps, activity, HRV, SpO₂, sleep, daily stress score" },
  { label: "Self-reports", value: "daily stress and anxiety, 0–100" },
  { label: "Participant-days", value: "3,618" },
  { label: "With sensors and labels", value: "2,291" },
];

export const BOUNDARIES: string[] = [
  "Diagnose you, or call a profile a feeling",
  "Interrupt because one number moved",
  "Write its replies with a language model",
  "Claim it has learned from you",
];
