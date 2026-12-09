"use client";

import { useEffect, useState } from "react";
import { DEFAULT_DEMO_RECORD, useDemoRecordValue, type DemoDays, type DemoRecord, type RecordCheck } from "./demoRecord";
import { demoRecordService } from "./demoRecordService";
import { SYNTHETIC_DEMO } from "./demoMode";

/** The selected demo record, the list of replayable days, and whether the selection can be replayed. */
export function useDemoRecord() {
  const [selected, setRecord] = useDemoRecordValue();
  const [days, setDays] = useState<DemoDays | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    demoRecordService
      .getDays()
      .then((catalog) => alive && setDays(catalog))
      .catch(() => alive && setLoadFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  // A stale selection from a different mode must never be displayed or requested in the synthetic demo.
  const valid = days?.[selected.participant]?.includes(selected.date);
  const record = SYNTHETIC_DEMO && !valid ? DEFAULT_DEMO_RECORD : selected;

  useEffect(() => {
    if (days && record !== selected && days[record.participant]?.includes(record.date)) setRecord(record);
  }, [days, record, selected, setRecord]);

  let check: RecordCheck = "checking";
  if (loadFailed) check = "unavailable";
  else if (days) check = days[record.participant]?.includes(record.date) ? "available" : "unavailable";

  return {
    record,
    days,
    check,
    choose: (next: DemoRecord) => setRecord(next),
  };
}
