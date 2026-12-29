import { useState } from "react";

import type { DocumentId, FormField } from "@/ipc/generated/contract";

type Choice = { id: number; pending: boolean };
type Choices = ReadonlyMap<number, Choice>;

export type RadioDrafts = ReturnType<typeof useRadioDrafts>;

/** One choice per group, even when its buttons are on different pages (#960). */
export function useRadioDrafts(session?: number, doc?: DocumentId) {
  const [choices, setChoices] = useState<Choices>(() => new Map());
  // A page request can start long after the document changed. Only choices
  // already saved at that change can be in the fields the page will return.
  const [base, setBase] = useState({ session, doc, choices });
  if (session !== base.session) {
    const empty: Choices = new Map();
    setChoices(empty);
    setBase({ session, doc, choices: empty });
  } else if (doc !== base.doc) {
    setBase({ session, doc, choices });
  }

  const choose = (field: FormField, commit: Promise<void>) => {
    const choice = { id: field.id, pending: true };
    setChoices((current) => new Map(current).set(field.group, choice));
    const finish = (saved: boolean) => {
      setChoices((current) => {
        // Even another click on the same button can have superseded this one.
        if (current.get(field.group) !== choice) return current;
        const next = new Map(current);
        if (saved) next.set(field.group, { ...choice, pending: false });
        else next.delete(field.group);
        return next;
      });
    };
    void commit.then(() => finish(true), () => finish(false));
  };

  const draft = (field: FormField, snapshot: Choices) => {
    if (field.kind !== "radio") return;
    const choice = choices.get(field.group);
    if (choice && (choice.pending || choice !== snapshot.get(field.group))) return choice.id;
  };

  return { snapshot: base.choices, choose, draft };
}
