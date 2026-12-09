"use client";

import { useEffect, useRef, useState } from "react";
import { TextButton } from "@/components/atoms/TextButton";
import { formatParticipant, formatRecordDate, type DemoRecord } from "@/lib/demoRecord";
import { SYNTHETIC_DEMO, SYNTHETIC_SOURCE } from "@/lib/demoMode";
import { DemoTag } from "../atoms/DemoTag";
import { RecordPicker } from "../molecules/RecordPicker";
import type { DemoDays, NotePanel, RecordCheck } from "../../types";
import styles from "./DemoSourceNote.module.css";

type Props = {
  record: DemoRecord;
  check: RecordCheck;
  days: DemoDays | null;
  onChoose: (record: DemoRecord) => void;
};

/**
 * Where the data comes from, set as a footnote under the session's one action so it is disclosed before
 * anything starts without competing with it. Its two controls unfold their panels in place, never a modal.
 */
export function DemoSourceNote({ record, check, days, onChoose }: Props) {
  const [panel, setPanel] = useState<NotePanel>(null);
  const aboutRef = useRef<HTMLButtonElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  const aboutPanel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (panel === "about") aboutPanel.current?.focus();
  }, [panel]);

  function close(from: NotePanel) {
    setPanel(null);
    (from === "change" ? changeRef : aboutRef).current?.focus();
  }

  return (
    <aside className={styles.note} aria-label="Demo data source">
      <p className={styles.source} role="status">
        <span>{SYNTHETIC_DEMO ? "Synthetic Demo" : "Demo mode"}</span>
        {check === "checking" ? (
          <span>Loading demo record…</span>
        ) : check === "available" ? (
          <>
            <span>{SYNTHETIC_DEMO ? formatParticipant(record.participant) : `SSAQS ${formatParticipant(record.participant)}`}</span>
            <span>{formatRecordDate(record.date)}</span>
            <span>{SYNTHETIC_DEMO ? "simulated, privacy-safe" : "replayed, not live"}</span>
          </>
        ) : (
          <span className={styles.warn}>Demo record unavailable</span>
        )}
      </p>
      <p className={styles.controls}>
        <TextButton
          ref={aboutRef}
          aria-expanded={panel === "about"}
          aria-controls="demo-about"
          onClick={() => setPanel(panel === "about" ? null : "about")}
        >
          What does this mean?
        </TextButton>
        <span className={styles.change}>
          <TextButton
            ref={changeRef}
            aria-expanded={panel === "change"}
            aria-controls="demo-change"
            onClick={() => setPanel(panel === "change" ? null : "change")}
          >
            Change demo record
          </TextButton>
          <DemoTag />
        </span>
      </p>

      {panel === "about" && (
        <div
          ref={aboutPanel}
          id="demo-about"
          tabIndex={-1}
          className={styles.panel}
          role="region"
          aria-labelledby="demo-about-title"
          onKeyDown={(e) => e.key === "Escape" && close("about")}
        >
          <h2 id="demo-about-title" className={styles.panelTitle}>
            About demo mode
          </h2>
          <div className={styles.about}>
            {SYNTHETIC_DEMO ? (
              <>
                <p>{SYNTHETIC_SOURCE}</p>
                <p>The examples use simulated activity, heart rate variability and sleep features. The fitted research model produces tentative estimates from those inputs.</p>
              </>
            ) : (
              <>
                <p>
                  No watch is paired, and nothing is measured from you. Each session replays one recorded day from the
                  SSAQS dataset, which holds Fitbit readings and questionnaires from university students who took part in a
                  published study.
                </p>
                <p>
                  The readings belong to that participant, not to you. Anything StudySense suggests from them is tentative,
                  and you can correct or ignore it.
                </p>
              </>
            )}
            <p className={styles.pencil}>Your choices last for this visit only.</p>
          </div>
          <TextButton onClick={() => close("about")}>Close</TextButton>
        </div>
      )}

      {panel === "change" && (
        <div
          id="demo-change"
          className={styles.panel}
          role="region"
          aria-labelledby="demo-change-title"
          onKeyDown={(e) => e.key === "Escape" && close("change")}
        >
          <h2 id="demo-change-title" className={styles.panelTitle}>
            Change demo record
          </h2>
          <RecordPicker
            days={days}
            check={check}
            current={record}
            onChoose={(next) => {
              onChoose(next);
              close("change");
            }}
            onCancel={() => close("change")}
          />
        </div>
      )}
    </aside>
  );
}
